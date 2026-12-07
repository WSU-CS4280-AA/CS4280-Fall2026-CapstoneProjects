import * as mat4 from "@/lib/math/mat4.js";
import * as vec3 from "@/lib/math/vec3.js";
import shaderCode from './kj-shaders.wgsl?raw';
import * as transform from "../../lib/math/transforms.js";
import * as objstuff from "../../lib/obj-mtl.js";
import TeethObjURL from '../../assets/obj/Teeth/teeth.obj?raw';
import TeethMtlURL from '../../assets/obj/Teeth/teeth.mtl?raw';
import TeethTextureColor from '../../assets/obj/Teeth/Teeth_Base_color.png';
import TeethTextureNormals from '../../assets/obj/Teeth/Teeth_Normal_DirectX.png';
import TorchObjURL from '../../assets/obj/torch/torch.obj?raw';
import TorchMtlURL from '../../assets/obj/torch/torch.mtl?raw';
import TorchTextureColor from '../../assets/obj/torch/torch_initialShadingGroup_BaseColor.png';
import TorchTextureNormals from '../../assets/obj/torch/torch_initialShadingGroup_Normal.png';
import CobbleWallURL from '../../assets/textures/Cobble_wall/Cobble_wall_Base_color.png';
import CobbleWallNormals from '../../assets/textures/Cobble_wall/Cobble_wall_Normal_OpenGL.png';
import PrisonWallAndDoorObjURL from '../../assets/obj/Prison_gate/Prison_gate_with_door.obj?raw';
import PrisonWallAndDoorMtlURL from '../../assets/obj/Prison_gate/Prison_gate_with_door.mtl?raw';
import PrisonWDTextureColor from '../../assets/obj/Prison_gate/initialShadingGroup_Base_color.png';
import PrisonWDTextureNormals from '../../assets/obj/Prison_gate/initialShadingGroup_Normal_DirectX.png';
import PrisonWallObjURL from '../../assets/obj/Prison_gate/Prison_gate_no_door.obj?raw';
import PrisonWallMtlURL from '../../assets/obj/Prison_gate/Prison_gate_no_door.mtl?raw';
import PrisonDoorObjURL from '../../assets/obj/Prison_gate/Prison_gate_door.obj?raw';
import PrisonDoorMtlURL from '../../assets/obj/Prison_gate/Prison_gate_door.mtl?raw';

async function initializeWebGPU(canvasId) {
  // 1. Validate canvas presence
  const canvas = document.getElementById(canvasId);
  if (!canvas) {
    throw new Error(`Canvas element with ID "${canvasId}" was not found.`);
  }

  if (!navigator.gpu) {
    throw new Error("WebGPU is not supported in this browser.");
  }

  let adapter = await navigator.gpu.requestAdapter();
  if (!adapter) {
    adapter = await navigator.gpu.requestAdapter({ forceFallbackAdapter: true });
  }

  if (!adapter) {
    throw new Error(
      "No compatible GPU adapter found. Check if hardware acceleration is enabled."
    );
  }

  const device = await adapter.requestDevice();

  const context = canvas.getContext("webgpu");
  if (!context) {
    throw new Error("Failed to get WebGPU context from canvas.");
  }

  const format = navigator.gpu.getPreferredCanvasFormat();

  // Canvas pixel dimensions are sized by createAttachmentManager, which
  // also owns resizing — sizing it here too would duplicate that logic
  // and risk skipping the attachment manager's first-run allocation.
  context.configure({
    device,
    format,
    alphaMode: "premultiplied"
  });

  return { canvas, device, context, format };
}

/**
 * Buffer Helper: Creates and populates a GPUBuffer from typed array data.
 * @param {GPUDevice} device 
 * @param {BufferSource} data 
 * @param {GPUBufferUsageFlags} usage 
 * @returns {GPUBuffer}
 */
function createBuffer(device, data, usage) {
  // WebGPU requires buffer sizes to be a multiple of 4 bytes.
  const alignedSize = Math.ceil(data.byteLength / 4) * 4;
  const buffer = device.createBuffer({
    size: alignedSize,
    usage: usage | GPUBufferUsage.COPY_DST,
  });
  device.queue.writeBuffer(buffer, 0, data);
  return buffer;
}

/**
 * Mesh Class: Wraps vertex and index buffers, index typing, and draw invocation.
 */
class Mesh {
  /**
   * @param {GPUDevice} device 
   * @param {Object} options
   * @param {Float32Array} options.vertices - Interleaved or single attribute vertex data
   * @param {Uint16Array | Uint32Array} options.indices - Index data array
   */
  constructor(device, { vertices, indices }) {
    this.device = device;
    this.indexCount = indices.length;
    this.indexFormat = indices instanceof Uint32Array ? 'uint32' : 'uint16';

    this.vertexBuffer = createBuffer(device, vertices, GPUBufferUsage.VERTEX);
    this.indexBuffer = createBuffer(device, indices, GPUBufferUsage.INDEX);
  }

  /**
   * Binds buffers and issues the indexed draw command to the pass encoder.
   * @param {GPURenderPassEncoder} pass 
   * @param {number} [slot=0] 
   */
  draw(pass, slot = 0) {
    pass.setVertexBuffer(slot, this.vertexBuffer);
    pass.setIndexBuffer(this.indexBuffer, this.indexFormat);
    pass.drawIndexed(this.indexCount);
  }

  /**
   * Destroys underlying GPU resources.
   */
  destroy() {
    this.vertexBuffer.destroy();
    this.indexBuffer.destroy();
  }
}

/**
 * 3. Render Attachment Manager: Handles High-DPI canvas scaling and depth textures.
 */
function createAttachmentManager(canvas, device) {
  let depthTexture = null;

  function update() {
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, Math.floor(rect.width * window.devicePixelRatio));
    const height = Math.max(1, Math.floor(rect.height * window.devicePixelRatio));

    // Also recreate when depthTexture is still null: if the canvas
    // already happened to have these exact pixel dimensions on the first
    // call, the size-changed check alone would never allocate it.
    if (!depthTexture || canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      if (depthTexture) depthTexture.destroy();
      depthTexture = device.createTexture({
        size: [width, height],
        format: 'depth24plus',
        usage: GPUTextureUsage.RENDER_ATTACHMENT,
      });
    }
  }

  update();
  window.addEventListener('resize', update);

  return {
    getDepthView: () => depthTexture.createView(),
    getAspect: () => canvas.width / canvas.height,
  };
}

/**
 * Orbit Controller: Intercepts mouse/touch pointer events to manage view orientation.
 */

// Keeping it for now just so that I can spin the dungeon map around and get a look at it
class OrbitController {
  constructor(canvas, initialState = {}) {
    this.canvas = canvas;
    this.distance = initialState.distance ?? 10;
    this.rotX = initialState.rotX ?? 0;
    this.rotY = initialState.rotY ?? 0;
    this.isDragging = false;
    this.lastX = 0;
    this.lastY = 0;

    this._init();
  }

  _init() {
    this.canvas.addEventListener('pointerdown', (e) => {
      this.isDragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.canvas.setPointerCapture(e.pointerId);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.isDragging) return;
      this.rotX += (e.clientX - this.lastX) * 0.01;
      this.rotY += (e.clientY - this.lastY) * 0.01;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    });

    const stopDrag = (e) => {
      this.isDragging = false;
      try {
        this.canvas.releasePointerCapture(e.pointerId);
      } catch { }
    };

    this.canvas.addEventListener('pointerup', stopDrag);
    this.canvas.addEventListener('pointercancel', stopDrag);
  }
}

/**
 * Executes a continuous animation loop, managing canvas sizing, 
 * render passes, frame timing, and submission.
 */
function animate({
  canvas,
  device,
  context,
  clearColor = { r: 0.05, g: 0.05, b: 0.05, a: 1.0 },
  onFrame,
}) {
  const attachments = createAttachmentManager(canvas, device);

  let lastTime = performance.now();

  function loop(now) {
    const dt = (now - lastTime) * 0.001;
    lastTime = now;

    const commandEncoder = device.createCommandEncoder();
    const renderPass = commandEncoder.beginRenderPass({
      colorAttachments: [{
        view: context.getCurrentTexture().createView(),
        clearValue: clearColor,
        loadOp: 'clear',
        storeOp: 'store',
      }],
      depthStencilAttachment: {
        view: attachments.getDepthView(),
        depthClearValue: 1.0,
        depthLoadOp: 'clear',
        depthStoreOp: 'store',
      },
    });

    onFrame({
      renderPass,
      dt,
      aspect: attachments.getAspect(),
      time: now * 0.001,
    });

    renderPass.end();
    device.queue.submit([commandEncoder.finish()]);

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
}

const SHADING_MODELS = { "Phong": 0, "Blinn-Phong": 1, "Radiometric Blinn-Phong": 2 };
const TEXTURES = {"Wood": 0, "Tile": 1, "Brushed Metal": 2};

const state = {
    // Hall
    fovDeg: 25, // Keep for now for visibility

    // Material
    legTexture: TEXTURES["Brushed Metal"],// TBR

    // Textures
    repeat: 1,                            // These can stay probably
    mipmapsOn: true,

    // Lighting
    shadingModel: SHADING_MODELS["Blinn-Phong"],  // TBR, but keeping for now for my visibility
    ambientColor: [0.4, 0.4, 0.45],
    shadingColor: [0.3, 0.3, 0.3],   // diffuse light color
    specularColor: [0, 0, 0],
    ka: 1.0,
    kd: 0.8,
    ks: 0.6,
    shininess: 4,
    lightIntensity: Math.PI, // E_L, only used by the radiometric model
    lightX: 0,
    lightY: 2,
    lightZ: 6,

    //Other
    distance: 50,                    // Keeping for now
    instanced: true,                  // TBR
    };

    let controller;
    let updateInstances = () => { };

    // Cube Geometry
    const cubeVertices = new Float32Array([
      // Front Side 
      -0.5, -0.5,  0.5,
      0.5, -0.5,  0.5,
      0.5,  0.5,  0.5,

      -0.5, -0.5,  0.5,
       0.5,  0.5,  0.5,
      -0.5,  0.5,  0.5,

      // Back Side 
      0.5, -0.5, -0.5, 
      -0.5, -0.5, -0.5,  
      -0.5,  0.5, -0.5, 

       0.5, -0.5, -0.5, 
      -0.5,  0.5, -0.5,
       0.5,  0.5, -0.5, 

      // Left Side 
      -0.5, -0.5, -0.5,
      -0.5, -0.5,  0.5,
      -0.5,  0.5,  0.5,

      -0.5, -0.5, -0.5,
      -0.5,  0.5,  0.5,
      -0.5,  0.5, -0.5, 

      // Right Side 
      0.5, -0.5,  0.5, 
      0.5, -0.5, -0.5, 
      0.5,  0.5, -0.5, 

      0.5, -0.5,  0.5,  
      0.5,  0.5, -0.5,  
      0.5,  0.5,  0.5, 

      // Top Side 
      -0.5,  0.5,  0.5, 
      0.5,  0.5,  0.5,  
      0.5,  0.5, -0.5, 

      -0.5,  0.5,  0.5,  
      0.5,  0.5, -0.5,  
      -0.5,  0.5, -0.5, 

      // Bottom Side 
      -0.5, -0.5, -0.5, 
      0.5, -0.5, -0.5,  
      0.5, -0.5,  0.5, 

      -0.5, -0.5, -0.5, 
      0.5, -0.5,  0.5, 
      -0.5, -0.5,  0.5, 
]);

const FLOATS_PER_VERTEX = 6;
const modelVertices = new Float32Array(36 * 6);
const modelIndices = new Uint16Array(36);  
const numTriangles = modelVertices.length / 6;
for (let i = 0; i < numTriangles; i++) {
  const baseIdx = i * 9;
  const p0 = [cubeVertices[baseIdx], cubeVertices[baseIdx+1], cubeVertices[baseIdx+2]];
  const p1 = [cubeVertices[baseIdx+3], cubeVertices[baseIdx+4], cubeVertices[baseIdx+5]];
  const p2 = [cubeVertices[baseIdx+6], cubeVertices[baseIdx+7], cubeVertices[baseIdx+8]];

  const normal = vec3.triangleNormal(p0, p2, p1);

  for (let v = 0; v < 3; v++) {
    const srcVertIdx = baseIdx + (v * 3);
    const destVertIdx = (i * 3 + v) * FLOATS_PER_VERTEX; 

    // Positions
    modelVertices[destVertIdx]     = cubeVertices[srcVertIdx];
    modelVertices[destVertIdx + 1] = cubeVertices[srcVertIdx + 1];
    modelVertices[destVertIdx + 2] = cubeVertices[srcVertIdx + 2];
    
    // Normals
    modelVertices[destVertIdx + 3] = normal[0];
    modelVertices[destVertIdx + 4] = normal[1];
    modelVertices[destVertIdx + 5] = normal[2];

    // Indices map to individual vertex positions
    modelIndices[i * 3 + v] = i * 3 + v;
  }
}

let teethObj = objstuff.parseOBJ(TeethObjURL);
let teethMtl = objstuff.parseMTL(TeethMtlURL);
let torchObj = objstuff.parseOBJ(TorchObjURL);
let torchMtl = objstuff.parseMTL(TorchMtlURL);
let prisonWDObj = objstuff.parseOBJ(PrisonWallAndDoorObjURL);
let prisonWDMtl = objstuff.parseMTL(PrisonWallAndDoorMtlURL);
let prisonWallObj = objstuff.parseOBJ(PrisonWallObjURL);
let prisonWallMtl = objstuff.parseMTL(PrisonWallMtlURL);
let prisonDoorObj = objstuff.parseOBJ(PrisonDoorObjURL);
let prisonDoorMtl = objstuff.parseMTL(PrisonDoorMtlURL);

async function getImage(url) {
  const blob = await (await fetch(url)).blob();
  const bitmap = await createImageBitmap(blob);
  return bitmap;
}

function fitToUnitBox(positions, {min, max}) {
  const center = min.map((v, c) => (v + max[c]) / 2);
  const scale = 2 / Math.max(...max.map((v, c) => v - min[c]));
  return positions.map((p) => p.map((v, c) => (v - center[c]) * scale));
}

const teethBox = boundingBox(teethObj.positions);
const torchBox = boundingBox(torchObj.positions);
const prisonWDBox = boundingBox(prisonWDObj.positions);
const prisonWallBox = boundingBox(prisonWallObj.positions);
const prisonDoorBox = boundingBox(prisonDoorObj.positions);

// Solo moving bits

teethObj.positions = fitToUnitBox(teethObj.positions, teethBox);
// Moving the teeth into position
teethObj.positions.map((point, i) => {
  const scaled = mat4.multiplyVec4(transform.scale(1.5, 2.9, 1.5), [...point, 1]);
  const rotated = mat4.multiplyVec4(transform.rotateY(Math.PI), scaled);
  const translated = mat4.multiplyVec4(transform.translate(0, 0, 11), rotated);
  teethObj.positions[i] = [translated[0], translated[1], translated[2]];
})

torchObj.positions = fitToUnitBox(torchObj.positions, torchBox);
const torchOriginalPositions = [...torchObj.positions];

prisonWDObj.positions = fitToUnitBox(prisonWDObj.positions, prisonWDBox);
prisonWDObj.positions.map((point, i) => {
  const scaled = mat4.multiplyVec4(transform.scale(1.5, 2.4, 1), [...point, 1]);
  const translated = mat4.multiplyVec4(transform.translate(0, 0, 3), scaled);
  prisonWDObj.positions[i] = [translated[0], translated[1], translated[2]];
});

const DUNGEON_FLOATS_PER_VERTEX = 20;  
const buildMesh = (object, numTriangles, textures, device, texLayer) => {
  const meshVertices = new Float32Array(numTriangles * DUNGEON_FLOATS_PER_VERTEX * 3);
  const meshIndices = new Uint32Array(numTriangles * 3);

  for (let i = 0; i < numTriangles; i++) {
    const tri = object.triangles[i];

    for (let v = 0; v < 3; v++) {
      const destVertIdx = (i * 3 + v) * DUNGEON_FLOATS_PER_VERTEX;

      // Positions
      meshVertices[destVertIdx]     = object.positions[tri.corners[v].p][0];
      meshVertices[destVertIdx + 1] = object.positions[tri.corners[v].p][1];
      meshVertices[destVertIdx + 2] = object.positions[tri.corners[v].p][2];

      // UVs
      meshVertices[destVertIdx + 3] = object.texcoords[tri.corners[v].t][0];
      meshVertices[destVertIdx + 4] = object.texcoords[tri.corners[v].t][1];

      const normal = vec3.triangleNormal(object.positions[tri.corners[0].p], object.positions[tri.corners[1].p], object.positions[tri.corners[2].p]);

      // Normals
      meshVertices[destVertIdx + 5] = normal[0];
      meshVertices[destVertIdx + 6] = normal[1];
      meshVertices[destVertIdx + 7] = normal[2];

      // Calculating Tangent/Bitangents for Bump Map
      const edge1 = vec3.sub(object.positions[tri.corners[1].p], object.positions[tri.corners[0].p]);
      const edge2 = vec3.sub(object.positions[tri.corners[2].p], object.positions[tri.corners[0].p]);
      const duv1 = vec3.sub(object.texcoords[tri.corners[1].t], object.texcoords[tri.corners[0].t]);
      const duv2 = vec3.sub(object.texcoords[tri.corners[2].t], object.texcoords[tri.corners[0].t]);
      const f = 1 / (duv1[0] * duv2[1] - duv2[0] * duv1[1]);

      // TexLayer (plus buffer)
      meshVertices[destVertIdx + 8]  = texLayer; // To be fixed in a second
      meshVertices[destVertIdx + 9]  = f * (duv2[1] * edge1[0] - duv1[1] * edge2[0]); // Tangent
      meshVertices[destVertIdx + 10] = f * (duv2[1] * edge1[1] - duv1[1] * edge2[1]); 
      meshVertices[destVertIdx + 11] = f * (duv2[1] * edge1[2] - duv1[1] * edge2[2]);
      meshVertices[destVertIdx + 12] = f * (-duv2[0] * edge1[0] + duv1[0] * edge2[0]); // Bitangent
      meshVertices[destVertIdx + 13] = f * (-duv2[0] * edge1[1] + duv1[0] * edge2[1]);
      meshVertices[destVertIdx + 14] = f * (-duv2[0] * edge1[2] + duv1[0] * edge2[2]);
      meshVertices[destVertIdx + 15] = 0; // Buffer
      meshVertices[destVertIdx + 16] = textures[object.triangles[i].material].Ns; // Ns // Also will fix later
      meshVertices[destVertIdx + 17] = textures[object.triangles[i].material].Ks[0]; // Ks
      meshVertices[destVertIdx + 18] = textures[object.triangles[i].material].Ks[1];
      meshVertices[destVertIdx + 19] = textures[object.triangles[i].material].Ks[2];
        
      // Indices map to individual vertex positions
      meshIndices[i * 3 + v] = i * 3 + v;
    }
  }
  const objMesh = new Mesh(device, {vertices: meshVertices, indices: meshIndices});
  return objMesh;
}

  // Table  --  TBR
  const roomScaleMatrix = transform.scale(8, 3, 6);
  const hallScaleMatrix = transform.scale(3, 3, 5);
  const torchScaleMatrix = transform.scale(0.5, 0.5, 0.5);

  const roomTorch1 = {local: mat4.multiply(transform.translate(-0.46, 0, 0), mat4.multiply(transform.scale(1/8, 1/3, 1/6), torchScaleMatrix)), children: [], texLayer: 1};
  const roomTorch2 = {local: mat4.multiply(transform.translate(0, 0, -0.46), mat4.multiply(transform.rotateY(3 * Math.PI / 2), mat4.multiply(transform.scale(1/6, 1/3, 1/8), torchScaleMatrix))), children: [], texLayer: 1};
  const roomTorch3 = {local: mat4.multiply(transform.translate(0.46, 0, 0), mat4.multiply(transform.rotateY(Math.PI), mat4.multiply(transform.scale(1/8, 1/3, 1/6), torchScaleMatrix))), children: [], texLayer: 1}

  const roomTorch4 = {local: mat4.multiply(transform.translate(-0.4, 0, 0), mat4.multiply(transform.scale(1/3, 1/3, 1/5), torchScaleMatrix)), children: [], texLayer: 1}

  const roomTorch5 = {local: mat4.multiply(transform.translate(-0.4, 0, 0.2), mat4.multiply(transform.scale(1/3, 1/3, 1/5), torchScaleMatrix)), children: [], texLayer: 1}

  const roomTorch6 = {local: mat4.multiply(transform.translate(-0.4, 0, 0), mat4.multiply(transform.scale(1/3, 1/3, 1/5), torchScaleMatrix)), children: [], texLayer: 1}
  const roomTorch7 = {local: mat4.multiply(transform.translate(0.42, 0, 0), mat4.multiply(transform.rotateY(Math.PI), mat4.multiply(transform.scale(1/3, 1/3, 1/5), torchScaleMatrix))), children: [], texLayer: 1}

  const roomTorch8 = {local: mat4.multiply(transform.translate(0, 0, 0.46), mat4.multiply(transform.rotateY(Math.PI / 2), mat4.multiply(transform.scale(1/6, 1/3, 1/8), torchScaleMatrix))), children: [], texLayer: 1};

  const startRoom = {local: mat4.multiply(mat4.identity(), roomScaleMatrix), children: [roomTorch1, roomTorch2, roomTorch3], texLayer: 2};
  const hall1a = {local: mat4.multiply(transform.translate(0, 0, 5.5), hallScaleMatrix), children: [roomTorch4], texLayer: 2};
  const hall1b = {local: mat4.multiply(transform.translate(0, 0, 10.5), hallScaleMatrix), children: [roomTorch5], texLayer: 2};
  const hall2 = {local: mat4.multiply(mat4.multiply(transform.translate(4, 0, 8), transform.rotateY(Math.PI / 2)), hallScaleMatrix), children: [roomTorch6, roomTorch7], texLayer: 2};
  const skeletonRoom = {local: mat4.multiply(mat4.multiply(transform.translate(9.5, 0, 8), transform.rotateY(Math.PI / 2)), roomScaleMatrix), children: [roomTorch1, roomTorch8, roomTorch3], texLayer: 2};

  // Originally called that thing roomHallToggle but turns out everything needs different holes
  function collect(node, roomHallToggle, parentWorld, list) {
    const world = mat4.multiply(parentWorld, node.local);
    list.push(...world);
    list.push(node.texLayer, roomHallToggle, 0, 0);
    for (const child of node.children) collect(child, -1, world, list);
  }

  // Instancing -- TO BE ALTERED
    const FLOATS_PER_MATRIX = 20;
    const NUM_ROOMS = 5;

    function buildSceneGraph() {
      const list = [];
      collect(startRoom, 1, mat4.identity(), list);
      collect(hall1a, 2, mat4.identity(), list);
      collect(hall1b, 3, mat4.identity(), list);
      collect(hall2, 4, mat4.identity(), list);
      collect(skeletonRoom, 5, mat4.identity(), list);
      return new Float32Array(list);
    }

    // Texture Building -- Obsolete, but I'm keeping them till I get proper textures

function boundingBox(positions) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const p of positions) p.forEach((v, c) => {
    min[c] = Math.min(min[c], v);
    max[c] = Math.max(max[c], v);
  });
  return {min, max};
}

  const UNIFORM_SIZE = 308;
  async function init() {
    try {
      const { canvas, device, context, format } = await initializeWebGPU('dungeonCanvas');

      controller = new OrbitController(canvas, { distance: 10, rotX: 0, rotY: 0 });
      const mesh = new Mesh(device, { vertices: modelVertices, indices: modelIndices });

      const teethTextureBitmap = await getImage(TeethTextureColor);
      const teethNormalsBitmap = await getImage(TeethTextureNormals);
      const torchTextureBitmap = await getImage(TorchTextureColor);
      const torchNormalBitmap = await getImage(TorchTextureNormals);
      const cobbleWallBitmap = await getImage(CobbleWallURL);
      const cobbleWallNormals = await getImage(CobbleWallNormals);
      const prisonTextureBitmap = await getImage(PrisonWDTextureColor);
      const prisonNormalsBitmap = await getImage(PrisonWDTextureNormals);

      const sceneGraph = [...buildSceneGraph()];

      const roomData = new Float32Array(100);
      for (let i = 0; i < roomData.length; i++) {
        if (i < 20) {
          roomData[i] = sceneGraph[i];
        }
        else if (i < 40){
          roomData[i] = sceneGraph[i + 60];
        }
        else if (i < 60){
          roomData[i] = sceneGraph[i + 80];
        }
        else if (i < 80){
          roomData[i] = sceneGraph[i + 100];
        }
        else if (i < 100){
          roomData[i] = sceneGraph[i + 140];
        }
      }

      // Meshes and copied moving bits
      const teethMesh = buildMesh(teethObj, teethObj.triangles.length, teethMtl, device, 0);

      torchOriginalPositions.map((point, i) => {
        const moved = mat4.multiplyVec4(sceneGraph.slice(20, 37), [...point, 1]);
        torchObj.positions[i] = [moved[0], moved[1], moved[2]]
      });
      const torch1Mesh = buildMesh(torchObj, torchObj.triangles.length, torchMtl, device, 1);

      torchOriginalPositions.map((point, i) => {
        const moved = mat4.multiplyVec4(sceneGraph.slice(40, 57), [...point, 1]);
        torchObj.positions[i] = [moved[0], moved[1], moved[2]]
      });
      const torch2Mesh = buildMesh(torchObj, torchObj.triangles.length, torchMtl, device, 1);

      torchOriginalPositions.map((point, i) => {
        const moved = mat4.multiplyVec4(sceneGraph.slice(60, 77), [...point, 1]);
        torchObj.positions[i] = [moved[0], moved[1], moved[2]]
      });
      const torch3Mesh = buildMesh(torchObj, torchObj.triangles.length, torchMtl, device, 1);

      torchOriginalPositions.map((point, i) => {
        const moved = mat4.multiplyVec4(sceneGraph.slice(100, 117), [...point, 1]);
        torchObj.positions[i] = [moved[0], moved[1], moved[2]]
      });
      const torch4Mesh = buildMesh(torchObj, torchObj.triangles.length, torchMtl, device, 1);

      torchOriginalPositions.map((point, i) => {
        const moved = mat4.multiplyVec4(sceneGraph.slice(140, 157), [...point, 1]);
        torchObj.positions[i] = [moved[0], moved[1], moved[2]]
      });
      const torch5Mesh = buildMesh(torchObj, torchObj.triangles.length, torchMtl, device, 1);

      torchOriginalPositions.map((point, i) => {
        const moved = mat4.multiplyVec4(sceneGraph.slice(180, 197), [...point, 1]);
        torchObj.positions[i] = [moved[0], moved[1], moved[2]]
      });
      const torch6Mesh = buildMesh(torchObj, torchObj.triangles.length, torchMtl, device, 1);

      torchOriginalPositions.map((point, i) => {
        const moved = mat4.multiplyVec4(sceneGraph.slice(200, 217), [...point, 1]);
        torchObj.positions[i] = [moved[0], moved[1], moved[2]]
      });
      const torch7Mesh = buildMesh(torchObj, torchObj.triangles.length, torchMtl, device, 1);

      torchOriginalPositions.map((point, i) => {
        const moved = mat4.multiplyVec4(sceneGraph.slice(240, 257), [...point, 1]);
        torchObj.positions[i] = [moved[0], moved[1], moved[2]]
      });
      const torch8Mesh = buildMesh(torchObj, torchObj.triangles.length, torchMtl, device, 1);

      torchOriginalPositions.map((point, i) => {
        const moved = mat4.multiplyVec4(sceneGraph.slice(260, 277), [...point, 1]);
        torchObj.positions[i] = [moved[0], moved[1], moved[2]]
      });
      const torch9Mesh = buildMesh(torchObj, torchObj.triangles.length, torchMtl, device, 1);

      torchOriginalPositions.map((point, i) => {
        const moved = mat4.multiplyVec4(sceneGraph.slice(280, 297), [...point, 1]);
        torchObj.positions[i] = [moved[0], moved[1], moved[2]]
      });
      const torch10Mesh = buildMesh(torchObj, torchObj.triangles.length, torchMtl, device, 1);
      torchObj.positions = torchOriginalPositions;

      const prisonWDMesh = buildMesh(prisonWDObj, prisonWDObj.triangles.length, prisonWDMtl, device, 3);

      prisonWallObj.positions = fitToUnitBox(prisonWallObj.positions, prisonWallBox);
      const prisonWallOriginalPositions = [...prisonWallObj.positions];
      prisonWallObj.positions.map((point, i) => {
        const scaled = mat4.multiplyVec4(transform.scale(1.5, 2.4, 1), [...point, 1]);
        const rotated = mat4.multiplyVec4(transform.rotateY(Math.PI / 2), scaled);
        const translated = mat4.multiplyVec4(transform.translate(6.5, 0, 8), rotated);
        prisonWallObj.positions[i] = [translated[0], translated[1], translated[2]];
      })
      const prisonWallSolidMesh = buildMesh(prisonWallObj, prisonWallObj.triangles.length, prisonWallMtl, device, 3);
      prisonWallObj.positions = prisonWallOriginalPositions;

      prisonDoorObj.positions = fitToUnitBox(prisonDoorObj.positions, prisonDoorBox);
      const prisonDoorOriginalPositions = [...prisonDoorObj.positions];
      prisonDoorObj.positions.map((point, i) => {
        const scaled = mat4.multiplyVec4(transform.scale(0.8, 1.2, 1), [...point, 1]);
        const rotatedX = mat4.multiplyVec4(transform.rotateX(Math.PI / 2), scaled);
        const rotatedY = mat4.multiplyVec4(transform.rotateY(Math.PI / 4), rotatedX);
        const translated = mat4.multiplyVec4(transform.translate(8, -1.4, 9), rotatedY);
        prisonDoorObj.positions[i] = [translated[0], translated[1], translated[2]];
      })
      const prisonDoorFallenMesh = buildMesh(prisonDoorObj, prisonDoorObj.triangles.length, prisonDoorMtl, device, 3);
      prisonDoorObj.positions = prisonDoorOriginalPositions;

      const instanceBuffer = device.createBuffer({
        size: FLOATS_PER_MATRIX * NUM_ROOMS * 4,
        usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST
      });
      
      device.queue.writeBuffer(instanceBuffer, 0, roomData);
      

      // Textures
      const dungeonList = [teethTextureBitmap, torchTextureBitmap, cobbleWallBitmap, prisonTextureBitmap];
      const dungeonNormalsList = [teethNormalsBitmap, torchNormalBitmap, cobbleWallNormals, prisonNormalsBitmap];

      const dungeonTextures = device.createTexture({
          size: [teethTextureBitmap.width, teethTextureBitmap.height, 4], // To be added to when more textures come
          format: 'rgba8unorm',
          mipLevelCount: 13,
          usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
        });

      const dungeonNormals = device.createTexture({
          size: [teethNormalsBitmap.width, teethNormalsBitmap.height, 4], // To be added to when more textures come
          format: 'rgba8unorm',
          usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
        });

      const generateMips = (src, level) => {
        const mipArray = [src];

        for (let i = 0; i < level; i++) {
          const w = Math.max(1, src.width >> 1);
          const h = Math.max(1, src.height >> 1);

          const mip = document.createElement("canvas");
          mip.width = w;
          mip.height = h;

          mip.getContext("2d").drawImage(src, 0, 0, w, h);

          mipArray.push(mip);
          src = mip;
        }
        return mipArray;
      }

      const dungeonMips = dungeonList.map((src) => generateMips(src, 12));
      dungeonMips.forEach((levels, layer) => levels.forEach((canvas, mipLevel) => {
        device.queue.copyExternalImageToTexture(
          {source: canvas},
          {texture: dungeonTextures, mipLevel, origin: [0, 0, layer]}, 
          [canvas.width, canvas.height]);
      }));
      dungeonNormalsList.forEach((map, layer) => {
        device.queue.copyExternalImageToTexture(
          {source: map},
          {texture: dungeonNormals, origin: [0, 0, layer]},
          [map.width, map.height]
        )
      })
      const dungeonTexturesView = dungeonTextures.createView({dimension: "2d-array"});
      const dungeonNormalsView = dungeonNormals.createView({dimension: "2d-array"});

      const arraySampler = device.createSampler({magFilter: "linear", minFilter: "linear", mipmapFilter: "linear",
        addressModeU: "repeat", addressModeV: "repeat", lodMaxClamp: 32});

      const uniformBuffer = device.createBuffer({
        size: UNIFORM_SIZE,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
      });
        // One ArrayBuffer, two views: most fields are f32, but the two
        // flags are u32 and must be written with their integer bit pattern.
      const uniformData = new ArrayBuffer(UNIFORM_SIZE);
      const f32 = new Float32Array(uniformData);
      const u32 = new Uint32Array(uniformData);

      const shaderModule = device.createShaderModule({ code: shaderCode });

      const dungeonBindGroupLayout = device.createBindGroupLayout({
        entries: [{
          binding: 0,
          visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
          buffer: { type: 'uniform' }
        }
        ,{
          binding: 1,
          visibility: GPUShaderStage.FRAGMENT,
          sampler: {}
        },
        {
          binding: 2,
          visibility: GPUShaderStage.FRAGMENT,
          texture: {viewDimension: "2d-array"}
        },
        {
          binding: 3,
          visibility: GPUShaderStage.FRAGMENT,
          texture: {viewDimension: "2d-array"}
        }]
      });

      const dungeonBindGroup = device.createBindGroup({
        layout: dungeonBindGroupLayout,
        entries: [{ binding: 0, resource: { buffer: uniformBuffer } },
          { binding: 1, resource: arraySampler },
          { binding: 2, resource: dungeonTexturesView },
          { binding: 3, resource: dungeonNormalsView}
        ]
      });

      const pipeline = device.createRenderPipeline({
        layout: device.createPipelineLayout({ bindGroupLayouts: [dungeonBindGroupLayout] }),
        vertex: {
          module: shaderModule,
          entryPoint: 'vs_main',
          buffers: [{
            arrayStride: FLOATS_PER_VERTEX * 4,
            attributes: [
              { shaderLocation: 0, offset: 0, format: 'float32x3' },  // position
              { shaderLocation: 1, offset: 12, format: 'float32x3' }, // normal
            ]
          },
          {
            arrayStride: FLOATS_PER_MATRIX * 4,
            stepMode: 'instance',
              attributes: [
                { shaderLocation: 2, offset: 0, format: 'float32x4' },  // column 0
                { shaderLocation: 3, offset: 16, format: 'float32x4' }, // column 1
                { shaderLocation: 4, offset: 32, format: 'float32x4' }, // column 2
                { shaderLocation: 5, offset: 48, format: 'float32x4' },  // column 3
                { shaderLocation: 6, offset: 64, format: 'float32x4' }  // texLayer
              ]
          }]
        },
        fragment: {
          module: shaderModule,
          entryPoint: 'fs_main',
          targets: [{ format }]
        },
        primitive: { topology: 'triangle-list', cullMode: 'none'},
        depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' }
      });

      // TO ADD: Teeth Pipeline (And maybe it'll work for other OBJ Files? Who knows.)
      const objPipeline = device.createRenderPipeline({
        layout: device.createPipelineLayout({ bindGroupLayouts: [dungeonBindGroupLayout] }),
        vertex: {
          module: shaderModule,
          entryPoint: 'vs_obj',
          buffers: [{
            arrayStride: 20 * 4,
            attributes: [
              { shaderLocation: 0, offset: 0, format: 'float32x3' },  // position
              { shaderLocation: 1, offset: 12, format: 'float32x2' }, // uv
              { shaderLocation: 2, offset: 20, format: "float32x3"},   // normals
              { shaderLocation: 3, offset: 32, format: "float32x4"},   // Tangent + texLayer
              { shaderLocation: 4, offset: 48, format: 'float32x4'},  // bitangent
              { shaderLocation: 5, offset: 60, format: "float32x4"}   // Lighting
            ]
          }]
        },
        fragment: {
          module: shaderModule,
          entryPoint: 'fs_obj',
          targets: [{ format }]
        },
        primitive: { topology: 'triangle-list', cullMode: 'back'},
        depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' }
      });

      animate({
        canvas,
        device,
        context,
        fpsElementId: 'fps-label',
        onFrame: ({ renderPass, dt, aspect, time }) => {

          const model = mat4.identity();
          const eye = [state.distance * (Math.cos(Math.min(89 * Math.PI / 180, controller.rotY))* Math.sin(controller.rotX)), state.distance * Math.sin(Math.min(89 * Math.PI / 180, controller.rotY)), state.distance * (Math.cos(Math.max(-89 * Math.PI / 180, Math.min(89 * Math.PI / 180, controller.rotY))) * Math.cos(controller.rotX))];
          const view = transform.lookAt(eye, [0,0,0], [0,1,0]);
          const fovRad = (state.fovDeg * Math.PI) / 180;
          const projection = transform.perspective(fovRad, aspect, 0.1, 100.0);
          const mvp = mat4.multiply(mat4.multiply(projection, view), model);
            // Normals transform by the inverse-transpose of the model
            // matrix. For this pure rotation it equals the model matrix,
            // but computing it properly keeps non-uniform scale correct.
          const normalMatrix = mat4.transpose(mat4.invert(model));
            // The view is translate(0, 0, -distance), so the eye sits at
            // (0, 0, distance) in world space.
          const eyePos = [0, 0, state.distance];

          f32.set(mvp, 0);
          f32.set(model, 16);
          f32.set(normalMatrix, 32);
          f32.set([state.lightX, state.lightY, state.lightZ, state.shininess], 48);
          f32.set(eyePos, 52);
          u32[55] = state.shadingModel;
          f32.set([...state.ambientColor, state.ka], 56);
          f32.set([...state.shadingColor, state.kd], 60);
          f32.set([...state.specularColor, state.ks], 64);
          f32.set([0, 0, 0], 68);
          u32[71] = 0;
          f32[72] = state.lightIntensity;
          f32[73] = state.repeat;

          device.queue.writeBuffer(uniformBuffer, 0, uniformData);

          renderPass.setPipeline(pipeline);
          renderPass.setBindGroup(0, dungeonBindGroup);
          renderPass.setVertexBuffer(0, mesh.vertexBuffer);
          renderPass.setVertexBuffer(1, instanceBuffer);
          renderPass.setIndexBuffer(mesh.indexBuffer, mesh.indexFormat);
          renderPass.drawIndexed(mesh.indexCount, NUM_ROOMS);

          // Teeth -- Instance the torches in the real thing.
          renderPass.setPipeline(objPipeline);
          renderPass.setVertexBuffer(0, teethMesh.vertexBuffer);
          renderPass.setIndexBuffer(teethMesh.indexBuffer, teethMesh.indexFormat);
          renderPass.drawIndexed(teethMesh.indexCount);

          // Torches
          renderPass.setVertexBuffer(0, torch1Mesh.vertexBuffer);
          renderPass.setIndexBuffer(torch1Mesh.indexBuffer, torch1Mesh.indexFormat);
          renderPass.drawIndexed(torch1Mesh.indexCount);
          renderPass.setVertexBuffer(0, torch2Mesh.vertexBuffer);
          renderPass.setIndexBuffer(torch2Mesh.indexBuffer, torch2Mesh.indexFormat);
          renderPass.drawIndexed(torch2Mesh.indexCount);
          renderPass.setVertexBuffer(0, torch3Mesh.vertexBuffer);
          renderPass.setIndexBuffer(torch3Mesh.indexBuffer, torch3Mesh.indexFormat);
          renderPass.drawIndexed(torch3Mesh.indexCount);
          renderPass.setVertexBuffer(0, torch4Mesh.vertexBuffer);
          renderPass.setIndexBuffer(torch4Mesh.indexBuffer, torch4Mesh.indexFormat);
          renderPass.drawIndexed(torch4Mesh.indexCount);
          renderPass.setVertexBuffer(0, torch5Mesh.vertexBuffer);
          renderPass.setIndexBuffer(torch5Mesh.indexBuffer, torch5Mesh.indexFormat);
          renderPass.drawIndexed(torch5Mesh.indexCount);
          renderPass.setVertexBuffer(0, torch6Mesh.vertexBuffer);
          renderPass.setIndexBuffer(torch6Mesh.indexBuffer, torch6Mesh.indexFormat);
          renderPass.drawIndexed(torch6Mesh.indexCount);
          renderPass.setVertexBuffer(0, torch7Mesh.vertexBuffer);
          renderPass.setIndexBuffer(torch7Mesh.indexBuffer, torch7Mesh.indexFormat);
          renderPass.drawIndexed(torch7Mesh.indexCount);
          renderPass.setVertexBuffer(0, torch8Mesh.vertexBuffer);
          renderPass.setIndexBuffer(torch8Mesh.indexBuffer, torch8Mesh.indexFormat);
          renderPass.drawIndexed(torch8Mesh.indexCount);
          renderPass.setVertexBuffer(0, torch9Mesh.vertexBuffer);
          renderPass.setIndexBuffer(torch9Mesh.indexBuffer, torch9Mesh.indexFormat);
          renderPass.drawIndexed(torch9Mesh.indexCount);
          renderPass.setVertexBuffer(0, torch10Mesh.vertexBuffer);
          renderPass.setIndexBuffer(torch10Mesh.indexBuffer, torch10Mesh.indexFormat);
          renderPass.drawIndexed(torch10Mesh.indexCount);


          // Prison Wall/Door
          renderPass.setVertexBuffer(0, prisonWDMesh.vertexBuffer);
          renderPass.setIndexBuffer(prisonWDMesh.indexBuffer, prisonWDMesh.indexFormat);
          renderPass.drawIndexed(prisonWDMesh.indexCount);
          renderPass.setVertexBuffer(0, prisonWallSolidMesh.vertexBuffer);
          renderPass.setIndexBuffer(prisonWallSolidMesh.indexBuffer, prisonWallSolidMesh.indexFormat);
          renderPass.drawIndexed(prisonWallSolidMesh.indexCount);
          renderPass.setVertexBuffer(0, prisonDoorFallenMesh.vertexBuffer);
          renderPass.setIndexBuffer(prisonDoorFallenMesh.indexBuffer, prisonDoorFallenMesh.indexFormat);
          renderPass.drawIndexed(prisonDoorFallenMesh.indexCount);
        }
      });
    } catch (err) {
      console.error("WebGPU Initialization Error:", err);
    }
  }

  window.addEventListener('DOMContentLoaded', init);