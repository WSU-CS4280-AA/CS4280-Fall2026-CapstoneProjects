import { initializeWebGPU, animate, Mesh } from "./visual_control.js"
import { bufferFromObject, rotatingBufferFromObject, bufferFromObjectWithBuffer, meshFromTranslatedBuffer } from "./visual_import.js";
import { createLightBuffers } from "./lights.js";
import GUI from "lil-gui";

import { CameraController, Collision, hitScan, state as cameraState } from "./camera.js";

import * as mat4 from "@/lib/math/mat4.js";
import * as vec3 from "@/lib/math/vec3.js";
import shaderCode from './shaders.wgsl?raw';
import * as transform from "../../lib/math/transforms.js";
import * as objstuff from '../../lib/obj-mtl.js';
import TeethTopObjURL from '../../assets/obj/Teeth/jaws_low_res_top.obj?raw';
import TeethTopMtlURL from '../../assets/obj/Teeth/jaws_low_res_top.mtl?raw';
import TeethBottomObjURL from '../../assets/obj/Teeth/jaws_low_res_Bottom.obj?raw';
import TeethBottomMtlURL from '../../assets/obj/Teeth/jaws_low_res_Bottom.mtl?raw';
import TeethTextureColor from '../../assets/obj/Teeth/Teeth_Base_color.png';
import TeethTextureNormals from '../../assets/obj/Teeth/Teeth_Normal_DirectX.png';
import TorchObjURL from '../../assets/obj/torch/torch.obj?raw';
import TorchMtlURL from '../../assets/obj/torch/torch.mtl?raw';
import TorchTextureColor from '../../assets/obj/torch/torch_initialShadingGroup_BaseColor.png';
import TorchTextureNormals from '../../assets/obj/torch/torch_initialShadingGroup_Normal.png';
import CobbleWallTextureColor from '../../assets/textures/Cobble_wall/Cobble_wall_Base_color.png';
import CobbleWallTextureNormals from '../../assets/textures/Cobble_wall/Cobble_wall_Normal_OpenGL.png';
import PrisonWallAndDoorObjURL from '../../assets/obj/Prison_gate/Prison_gate_with_door.obj?raw';
import PrisonWallAndDoorMtlURL from '../../assets/obj/Prison_gate/Prison_gate_with_door.mtl?raw';
import PrisonWDTextureColor from '../../assets/obj/Prison_gate/initialShadingGroup_Base_color.png';
import PrisonWDTextureNormals from '../../assets/obj/Prison_gate/initialShadingGroup_Normal_DirectX.png';
import PrisonWallObjURL from '../../assets/obj/Prison_gate/Prison_gate_no_door.obj?raw';
import PrisonDoorObjURL from '../../assets/obj/Prison_gate/Prison_gate_door.obj?raw';
import SleepingBenchObjURL from '../../assets/obj/Sleeping_bench/Sleeping_bench.obj?raw';
import SleepingBenchMtlURL from '../../assets/obj/Sleeping_bench/Sleeping_bench.mtl?raw';
import SleepingBenchTextureColor from '../../assets/obj/Sleeping_bench/Sleeping_bench_Base_color.png';
import SleepingBenchTextureNormals from '../../assets/obj/Sleeping_bench/Sleeping_bench_Normal_DirectX.png';
import FloorTextureColor from '../../assets/textures/Floor/Floor_Base_color.png';
import FloorTextureNormals from '../../assets/textures/Floor/Floor_Normal_DirectX.png';
import SkeletonTextureColor from '../../assets/obj/Skelleton_parts/Skeleton_Base_color.png';
import SkeletonTextureNormals from '../../assets/obj/Skelleton_parts/Skeleton_Normal_DirectX.png';
import SkullTopObjURL from '../../assets/obj/Skelleton_parts/skull_top.obj?raw';
import SkullTopMtlURL from '../../assets/obj/Skelleton_parts/skull_top.mtl?raw';
import SkullBottomObjURL from '../../assets/obj/Skelleton_parts/skull_bottom.obj?raw';
import SkullBottomMtlURL from '../../assets/obj/Skelleton_parts/skull_bottom.mtl?raw';
import RibsObjURL from '../../assets/obj/Skelleton_parts/Skeleton_ribs_and_spine.obj?raw';
import RibsMtlURL from '../../assets/obj/Skelleton_parts/Skeleton_ribs_and_spine.mtl?raw';
import PelvisObjURL from '../../assets/obj/Skelleton_parts/skeleton_Pelvice.obj?raw';
import PelvisMtlURL from '../../assets/obj/Skelleton_parts/skull_Pelvice.mtl?raw';
import FemurObjURL from '../../assets/obj/Skelleton_parts/Skeleton_femur.obj?raw';
import FemurMtlURL from '../../assets/obj/Skelleton_parts/Skeleton_femur.mtl?raw';
import ArmObjURL from '../../assets/obj/Skelleton_parts/Skeleton_arm_half.obj?raw';
import ArmMtlURL from '../../assets/obj/Skelleton_parts/Skeleton_arm_half.mtl?raw';
import BoneKeyTextureColor from '../../assets/obj/Bone_key/Bone_key_Base_color.png';
import BoneKeyTextureNormals from '../../assets/obj/Bone_key/Bone_key_Normal_DirectX.png';
import BoneKeyObjURL from '../../assets/obj/Bone_key/Skeleton_Key.obj?raw';
import BoneKeyMtlURL from '../../assets/obj/Bone_key/Skeleton_Key.mtl?raw';
import ExitDoorTextureColor from '../../assets/obj/Exit_door/initialShadingGroup_Base_color.png';
import ExitDoorTextureNormals from '../../assets/obj/Exit_door/initialShadingGroup_Normal_DirectX.png';
import ExitDoorObjURL from '../../assets/obj/Exit_door/Exit_door.obj?raw';
import ExitDoorMtlURL from '../../assets/obj/Exit_door/Exit_door.mtl?raw';
import DecorTextureColor from '../../assets/obj/Decorations/phong7SG_Base_color.png';
import DecorTextureNormals from '../../assets/obj/Decorations/phong7SG_Normal_DirectX.png';
import BarrelObjURL from '../../assets/obj/Decorations/Barrel.obj?raw';
import BarrelMtlURL from '../../assets/obj/Decorations/Barrel.mtl?raw';
import DecorationsObjURL from '../../assets/obj/Decorations/Decorations.obj?raw';
import RubbleBiggerMtlURL from '../../assets/obj/Decorations/Rubble_bigger.mtl?raw';
import RubbleBiggerObjURL from '../../assets/obj/Decorations/Rubble_bigger.obj?raw';
import RubbleSmallerMtlURL from '../../assets/obj/Decorations/Rubble_smaller.mtl?raw';
import RubbleSmallerObjURL from '../../assets/obj/Decorations/Rubble_smaller.obj?raw';
import IvySmallerMtlURL from '../../assets/obj/Decorations/Ivy_short.mtl?raw';
import IvySmallerObjURL from '../../assets/obj/Decorations/Ivy_short.obj?raw';
import IvyLongMtlURL from '../../assets/obj/Decorations/Ivy_long.mtl?raw';
import IvyLongObjURL from '../../assets/obj/Decorations/Ivy_long.obj?raw';
import DecorationsMtlURL from '../../assets/obj/Decorations/Decorations.mtl?raw';
import FireObjURL from '../../assets/obj/Decorations/small_fire.obj?raw';
import FireMtlURL from '../../assets/obj/Decorations/small_fire.mtl?raw';


const BYTES_PER_FLOAT = 4
const LIGHTS = {
    count: 10,
    startPositions: [
        // First Room
        [3.68, 0.4, 0.0],
        [-3.68, 0.4, 0.0],
        [0.0, 0.4, -2.76],
        // First Hallway
        [-1.2, 0.4, 9.0],
        // Second Hallway
        //4, 0, 8
        [4.0, 0.4, 9.2],
        [4.0, 0.4, 6.74],
        // Skeleton Room
        [12.26, 0.4, 8.0],
        [9.5, 0.4, 11.68],
        [9.5, 0.4, 4.32],
        // Behind Teeth
        [0.0, 0.4, 12.0],
    ],
    positions: null,
    ambientColor: [0.4, 0.4, 0.45],
    specularColor: [0.3, 0.3, 0],
    ka: 0.3,    // Ambient Intensity
    kd: 0.8,    // 
    ks: 0.6,
    shininess: 8,

    defaultShading: [0.99, 0.02, 0.81],
    defaultIntensity: 100,

    // ----- 
    dirty: true,

    // ----- Shadow Information -----//
    lightsPackedBuffer: null,
    floatsPerLight: 8,

    // ----- Animation ----- //
    animation: true,
    shadingColor: [
        [0.90, 0.50, 0.30],
        [0.90, 0.50, 0.30],
        [0.90, 0.50, 0.30],
        [0.90, 0.50, 0.30],
        [0.90, 0.50, 0.30],
        [0.90, 0.50, 0.30],
        [0.90, 0.50, 0.30],
        [0.90, 0.50, 0.30],
        [0.90, 0.50, 0.30],
        [0.90, 0.50, 0.30],
    ],
    startColor: [0.95, 0.70, 0.30],
    startIntensity: [
        1.5,
        1.5,
        1.5,
        1.5,
        1.5,
        1.5,
        1.5,
        1.5,
        1.5,
        1.5,
    ],
    lightIntensity: null,
    framerate: 5,
    shadingIdx: 0,
    shadingMod: 10,
    intensityIdx: 0,
    intensityMod: 8,
    animationCounter: 0,

    dirXChange: 0.0001,
    dirYChange: 0.0001,
    dirZChange: 0.0001,
    maxXChange: 0.01,
    maxYChange: 0.01,
    maxZChange: 0.01,

    colRChange: 0.02,
    colGChange: 0.005,
    colBChange: 0.001,
    maxRChange: 0.1,
    maxGChange: 0.1,
    maxBChange: 0.05,

    intensityChange: 0.1,
    maxIntensityChange: .5,
}
// Use count to protect against arrays with different lengths
LIGHTS.positions = [...LIGHTS.startPositions];
LIGHTS.lightIntensity = [...LIGHTS.startIntensity];
LIGHTS.count = Math.min(LIGHTS.startPositions.length, Math.min(LIGHTS.shadingColor.length, LIGHTS.startIntensity.length));

const SHADOWS = {
    dimensions: 512,
    layers_2d: [],
    size: null,
    layerSize: null,


    shadowTexture: null,
    shadowSampler: null,
    shadowView: null,
    shadowPackedBuffer: null,
    shadowUnifBuffer: null,

    shadowPassBindGroupLayout: null,
    shadowPassBindGroup: null,
    shadowBindGroupLayout: null,
    shadowBindGroup: null,

    shadowPipeline: null,
    shadowObjPipeline: null,

    lightVB: null,
    faceVB: null,

    facesPerLight: 6,
    floatsPerFace: 16,
}
SHADOWS.size = SHADOWS.facesPerLight*SHADOWS.floatsPerFace*BYTES_PER_FLOAT*LIGHTS.positions.length;
SHADOWS.layerSize = SHADOWS.floatsPerFace*BYTES_PER_FLOAT;

const state = {
    // Hall
    fovDeg: 60,
    //fovDeg: 25, // Keep for now for visibility 

    // Textures
    repeat: 1,                            // These can stay probably
    mipmapsOn: true,

    // Lighting
    ambientColor: [0.4, 0.4, 0.45],
    shadingColor: [1.0, 0.7, 0.3],   // diffuse light color
    specularColor: [0.3, 0.3, 0],
    ka: 0.0,    // Ambient Intensity
    kd: 0.8,    // 
    ks: 0.6,
    shininess: 8,
    lightIntensity: 100, // E_L, only used by the radiometric model
    lightX: 0,
    lightY: 0,
    lightZ: 10,

    testing: 0,

    // Camera Values
    near: 0.1,
    far: 100.0,

    //Other
    distance: -3,                    
    target: [0,0,7],
    instanced: true,    
    
    // Animation Logic
    doorOpen: false,
    doorMoving: false,
    doorRot: 0,
    doorRotFactor: 1.0,
    teethMoving: false,
    teethTran: 0,
    teethTranFactor: 0.2,

    // Game logic
    hasKey: false,
    escaped: false,
    reach: 4.0,
    doorMoving: false,
    doorRot: 0,
};

let gui = new GUI ({title: "Controller "})
function guiSetup(){
    let camFolder = gui.addFolder("Camera");
    camFolder.add(cameraState, "flying").name("Fly (no collision)");
    let animFolder = gui.addFolder("Animation");
    animFolder.add(LIGHTS, "animation").name("Animation On"); 
    animFolder.add(state, "doorMoving").name("Move Door");  
    animFolder.add(state, "teethMoving").name("Move Teeth");
}

// Cube Geometry
const cubeVertices = new Float32Array([
    // Front Side 
    -0.5, -0.5, 0.5,
    0.5, -0.5, 0.5,
    0.5, 0.5, 0.5,

    -0.5, -0.5, 0.5,
    0.5, 0.5, 0.5,
    -0.5, 0.5, 0.5,

    // Back Side 
    0.5, -0.5, -0.5,
    -0.5, -0.5, -0.5,
    -0.5, 0.5, -0.5,

    0.5, -0.5, -0.5,
    -0.5, 0.5, -0.5,
    0.5, 0.5, -0.5,

    // Left Side 
    -0.5, -0.5, -0.5,
    -0.5, -0.5, 0.5,
    -0.5, 0.5, 0.5,

    -0.5, -0.5, -0.5,
    -0.5, 0.5, 0.5,
    -0.5, 0.5, -0.5,

    // Right Side 
    0.5, -0.5, 0.5,
    0.5, -0.5, -0.5,
    0.5, 0.5, -0.5,

    0.5, -0.5, 0.5,
    0.5, 0.5, -0.5,
    0.5, 0.5, 0.5,

    // Top Side 
    -0.5, 0.5, 0.5,
    0.5, 0.5, 0.5,
    0.5, 0.5, -0.5,

    -0.5, 0.5, 0.5,
    0.5, 0.5, -0.5,
    -0.5, 0.5, -0.5,

    // Bottom Side 
    -0.5, -0.5, -0.5,
    0.5, -0.5, -0.5,
    0.5, -0.5, 0.5,

    -0.5, -0.5, -0.5,
    0.5, -0.5, 0.5,
    -0.5, -0.5, 0.5,
]);

const FLOATS_PER_VERTEX = 6;
const modelVertices = new Float32Array(36 * 6);
const modelIndices = new Uint16Array(36);
const numTriangles = modelVertices.length / 6;
for (let i = 0; i < numTriangles; i++) {
    const baseIdx = i * 9;
    const p0 = [cubeVertices[baseIdx], cubeVertices[baseIdx + 1], cubeVertices[baseIdx + 2]];
    const p1 = [cubeVertices[baseIdx + 3], cubeVertices[baseIdx + 4], cubeVertices[baseIdx + 5]];
    const p2 = [cubeVertices[baseIdx + 6], cubeVertices[baseIdx + 7], cubeVertices[baseIdx + 8]];

    const normal = vec3.triangleNormal(p0, p2, p1);

    for (let v = 0; v < 3; v++) {
        const srcVertIdx = baseIdx + (v * 3);
        const destVertIdx = (i * 3 + v) * FLOATS_PER_VERTEX;

        // Positions
        modelVertices[destVertIdx] = cubeVertices[srcVertIdx];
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

// Included for Children (cough Torches cough)
function boundingBox(positions) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const p of positions) p.forEach((v, c) => {
    min[c] = Math.min(min[c], v);
    max[c] = Math.max(max[c], v);
  });
  return {min, max};
}

function fitToUnitBox(positions, {min, max}) {
  const center = min.map((v, c) => (v + max[c]) / 2);
  const scale = 2 / Math.max(...max.map((v, c) => v - min[c]));
  return positions.map((p) => p.map((v, c) => (v - center[c]) * scale));
}

const buildChildMesh = (object, numTriangles, textures, device, texLayer) => {
  const meshVertices = new Float32Array(numTriangles * 20 * 3);
  const meshIndices = new Uint32Array(numTriangles * 3);

  for (let i = 0; i < numTriangles; i++) {
    const tri = object.triangles[i];

    for (let v = 0; v < 3; v++) {
      const destVertIdx = (i * 3 + v) * 20;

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
      const duv1 = [object.texcoords[tri.corners[1].t][0] - object.texcoords[tri.corners[0].t][0], object.texcoords[tri.corners[1].t][1] - object.texcoords[tri.corners[0].t][1]];
      const duv2 = [object.texcoords[tri.corners[2].t][0] - object.texcoords[tri.corners[0].t][0], object.texcoords[tri.corners[2].t][1] - object.texcoords[tri.corners[0].t][1]];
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

// Scales
const roomScaleMatrix = transform.scale(8, 3, 6);
const hallScaleMatrix = transform.scale(3, 3, 5);
const torchScaleMatrix = transform.scale(0.5, 0.5, 0.5);
const fireScaleMatrix = mat4.multiply(transform.translate(0.05, 0.4, 0), transform.scale(0.15, 0.15, 0.15));

const torchFire = {local: mat4.multiply(transform.scale(2, 2, 2), fireScaleMatrix), children: [], texLayer: 0};
// Room Torches
const roomTorch1 = {local: mat4.multiply(transform.translate(-0.475, 0, 0), mat4.multiply(torchScaleMatrix, transform.scale(1/8, 1/3, 1/6))), children: [torchFire], texLayer: 1};
const roomTorch2 = {local: mat4.multiply(transform.translate(0, 0, -0.465), mat4.multiply(transform.rotateY(3 * Math.PI / 2), mat4.multiply(torchScaleMatrix, transform.scale(1/6, 1/3, 1/8)))), children: [torchFire], texLayer: 1};
const roomTorch3 = {local: mat4.multiply(transform.translate(0.475, 0, 0), mat4.multiply(transform.rotateY(Math.PI), mat4.multiply(transform.scale(1/8, 1/3, 1/6), torchScaleMatrix))), children: [torchFire], texLayer: 1}

// Hall Torches
const roomTorch4 = {local: mat4.multiply(transform.translate(-0.43, 0, -0.3), mat4.multiply(transform.scale(1/3, 1/3, 1/5), torchScaleMatrix)), children: [torchFire], texLayer: 1}

const roomTorch5 = {local: mat4.multiply(transform.translate(-0.43, 0, 0), mat4.multiply(transform.scale(1/3, 1/3, 1/5), torchScaleMatrix)), children: [torchFire], texLayer: 1}
const roomTorch6 = {local: mat4.multiply(transform.translate(0.43, 0, 0), mat4.multiply(transform.rotateY(Math.PI), mat4.multiply(transform.scale(1/3, 1/3, 1/5), torchScaleMatrix))), children: [torchFire], texLayer: 1}

// Extra room torch cause rotation
const roomTorch7 = {local: mat4.multiply(transform.translate(0, 0, 0.465), mat4.multiply(transform.rotateY(Math.PI / 2), mat4.multiply(transform.scale(1/6, 1/3, 1/8), torchScaleMatrix))), children: [torchFire], texLayer: 1};

// Skeleton Arm + Key
const startRoom = { local: roomScaleMatrix, children: [roomTorch1, roomTorch2, roomTorch3], texLayer: 2 };
const hall1a = { local: mat4.multiply(transform.translate(0, 0, 5.5), hallScaleMatrix), children: [], texLayer: 2 }
const hall1b = { local: mat4.multiply(transform.translate(0, 0, 10.5), hallScaleMatrix), children: [roomTorch4], texLayer: 2 }
const hall2 = { local: mat4.multiply(mat4.multiply(transform.translate(4, 0, 8), transform.rotateY(Math.PI / 2)), hallScaleMatrix), children: [roomTorch5, roomTorch6], texLayer: 2 }
const skeletonRoom = { local: mat4.multiply(mat4.multiply(transform.translate(9.5, 0, 8), transform.rotateY(Math.PI / 2)), roomScaleMatrix), children: [roomTorch1, roomTorch7, roomTorch3], texLayer: 2 };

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

async function getImage(url, num) {
  const blob = await (await fetch(url)).blob();
  const bitmap = await createImageBitmap(blob);
  // Showcase: the images ship pre-resized to (original size >> num), so no
  // further shrinking here. See SHOWCASE.md.
  const w = bitmap.width;
  const h = bitmap.height;

  const small = document.createElement("canvas");
  small.width = w;
  small.height = h;

  small.getContext("2d").drawImage(bitmap, 0, 0, w, h);
  return small;
}

const UNIFORM_SIZE = 308;
async function init() {
    try {
        // ----- Initial Setup ----- //
        guiSetup();
        const { canvas, device, context, format } = await initializeWebGPU('dungeonCanvas');


        // ----- Functions ----- //
        function createShadows(){
            [SHADOWS.lightVB, SHADOWS.faceVB] = createLightBuffers(LIGHTS, state.near, state.far);
            const encoder = device.createCommandEncoder();
            device.queue.writeBuffer(SHADOWS.shadowPackedBuffer, 0, SHADOWS.faceVB);
            device.queue.writeBuffer(LIGHTS.lightsPackedBuffer, 0, SHADOWS.lightVB);
            for(let light=0; light < LIGHTS.positions.length; light++){
                for(let face=0; face<SHADOWS.facesPerLight; face++){
                    const layer = SHADOWS.facesPerLight * light + face;

                    encoder.copyBufferToBuffer(
                        SHADOWS.shadowPackedBuffer,
                        layer*SHADOWS.floatsPerFace*BYTES_PER_FLOAT,
                        SHADOWS.shadowUnifBuffer,
                        0, 64
                    );

                    const pass = encoder.beginRenderPass({
                        colorAttachments: [],
                        depthStencilAttachment: {
                            view: SHADOWS.layers_2d[layer],
                            depthLoadOp: 'clear',
                            depthClearValue: 1.0,
                            depthStoreOp: 'store'
                        }
                    });
                    pass.setPipeline(SHADOWS.shadowPipeline);
                    pass.setBindGroup(0, SHADOWS.shadowPassBindGroup);
                    pass.setBindGroup(1, SHADOWS.shadowBindGroup);
                    pass.setVertexBuffer(0, mesh.vertexBuffer);
                    pass.setVertexBuffer(1, instanceBuffer);
                    pass.setIndexBuffer(mesh.indexBuffer, mesh.indexFormat);
                    pass.drawIndexed(mesh.indexCount, NUM_ROOMS);

                    pass.setPipeline(SHADOWS.shadowObjPipeline);
                    pass.setBindGroup(0, SHADOWS.shadowPassBindGroup);
                    pass.setBindGroup(1, SHADOWS.shadowBindGroup)
                    pass.setVertexBuffer(0, teethTopMesh.vertexBuffer);
                    pass.setIndexBuffer(teethTopMesh.indexBuffer, teethTopMesh.indexFormat);
                    pass.drawIndexed(teethTopMesh.indexCount);

                    pass.setVertexBuffer(0, teethBottomMesh.vertexBuffer);
                    pass.setIndexBuffer(teethBottomMesh.indexBuffer, teethBottomMesh.indexFormat);
                    pass.drawIndexed(teethBottomMesh.indexCount);

                    torchMeshList.forEach((mesh) => {
                    pass.setVertexBuffer(0, mesh.vertexBuffer);
                    pass.setIndexBuffer(mesh.indexBuffer, mesh.indexFormat);
                    pass.drawIndexed(mesh.indexCount);
                    })

                    pass.setVertexBuffer(0, prisonWallStandingMesh.vertexBuffer);
                    pass.setIndexBuffer(prisonWallStandingMesh.indexBuffer, prisonWallStandingMesh.indexFormat);
                    pass.drawIndexed(prisonWallStandingMesh.indexCount);

                    pass.setVertexBuffer(0, prisonDoorFallenMesh.vertexBuffer);
                    pass.setIndexBuffer(prisonDoorFallenMesh.indexBuffer, prisonDoorFallenMesh.indexFormat);
                    pass.drawIndexed(prisonDoorFallenMesh.indexCount);

                    // Prison Cell Frame
                    pass.setVertexBuffer(0, prisonWallDoorOpenMesh.vertexBuffer);
                    pass.setIndexBuffer(prisonWallDoorOpenMesh.indexBuffer, prisonWallDoorOpenMesh.indexFormat);
                    pass.drawIndexed(prisonWallDoorOpenMesh.indexCount);
                    // Moving Prison Door
                    pass.setVertexBuffer(0, prisonDoorOpenMesh.vertexBuffer);
                    pass.setIndexBuffer(prisonDoorOpenMesh.indexBuffer, prisonDoorOpenMesh.indexFormat);
                    pass.drawIndexed(prisonDoorOpenMesh.indexCount);

                    pass.setVertexBuffer(0, bench1Mesh.vertexBuffer);
                    pass.setIndexBuffer(bench1Mesh.indexBuffer, bench1Mesh.indexFormat);
                    pass.drawIndexed(bench1Mesh.indexCount);

                    pass.setVertexBuffer(0, bench2Mesh.vertexBuffer);
                    pass.setIndexBuffer(bench2Mesh.indexBuffer, bench2Mesh.indexFormat);
                    pass.drawIndexed(bench2Mesh.indexCount);

                    pass.setVertexBuffer(0, bench3Mesh.vertexBuffer);
                    pass.setIndexBuffer(bench3Mesh.indexBuffer, bench3Mesh.indexFormat);
                    pass.drawIndexed(bench3Mesh.indexCount);

                    pass.setVertexBuffer(0, bench4Mesh.vertexBuffer);
                    pass.setIndexBuffer(bench4Mesh.indexBuffer, bench4Mesh.indexFormat);
                    pass.drawIndexed(bench4Mesh.indexCount);


                    pass.setVertexBuffer(0, skullTopMesh.vertexBuffer);
                    pass.setIndexBuffer(skullTopMesh.indexBuffer, skullTopMesh.indexFormat);
                    pass.drawIndexed(skullTopMesh.indexCount);

                    pass.setVertexBuffer(0, skullBottomMesh.vertexBuffer);
                    pass.setIndexBuffer(skullBottomMesh.indexBuffer, skullBottomMesh.indexFormat);
                    pass.drawIndexed(skullBottomMesh.indexCount);

                    pass.setVertexBuffer(0, ribsMesh.vertexBuffer);
                    pass.setIndexBuffer(ribsMesh.indexBuffer, ribsMesh.indexFormat);
                    pass.drawIndexed(ribsMesh.indexCount);

                    pass.setVertexBuffer(0, pelvisMesh.vertexBuffer);
                    pass.setIndexBuffer(pelvisMesh.indexBuffer, pelvisMesh.indexFormat);
                    pass.drawIndexed(pelvisMesh.indexCount);

                    pass.setVertexBuffer(0, femurMesh.vertexBuffer);
                    pass.setIndexBuffer(femurMesh.indexBuffer, femurMesh.indexFormat);
                    pass.drawIndexed(femurMesh.indexCount);

                    pass.setVertexBuffer(0, armMesh.vertexBuffer);
                    pass.setIndexBuffer(armMesh.indexBuffer, armMesh.indexFormat);
                    pass.drawIndexed(armMesh.indexCount);

                    pass.setVertexBuffer(0, skullTopMesh2.vertexBuffer);
                    pass.setIndexBuffer(skullTopMesh2.indexBuffer, skullTopMesh2.indexFormat);
                    pass.drawIndexed(skullTopMesh2.indexCount);

                    pass.setVertexBuffer(0, skullBottomMesh2.vertexBuffer);
                    pass.setIndexBuffer(skullBottomMesh2.indexBuffer, skullBottomMesh2.indexFormat);
                    pass.drawIndexed(skullBottomMesh2.indexCount);

                    pass.setVertexBuffer(0, ribsMesh2.vertexBuffer);
                    pass.setIndexBuffer(ribsMesh2.indexBuffer, ribsMesh2.indexFormat);
                    pass.drawIndexed(ribsMesh2.indexCount);

                    pass.setVertexBuffer(0, pelvisMesh2.vertexBuffer);
                    pass.setIndexBuffer(pelvisMesh2.indexBuffer, pelvisMesh2.indexFormat);
                    pass.drawIndexed(pelvisMesh2.indexCount);

                    pass.setVertexBuffer(0, femurMesh2.vertexBuffer);
                    pass.setIndexBuffer(femurMesh2.indexBuffer, femurMesh2.indexFormat);
                    pass.drawIndexed(femurMesh2.indexCount);

                    pass.setVertexBuffer(0, armMesh2.vertexBuffer);
                    pass.setIndexBuffer(armMesh2.indexBuffer, armMesh2.indexFormat);
                    pass.drawIndexed(armMesh2.indexCount);

                    pass.setVertexBuffer(0, keyMesh.vertexBuffer);
                    pass.setIndexBuffer(keyMesh.indexBuffer, keyMesh.indexFormat);
                    pass.drawIndexed(keyMesh.indexCount);
                    if (!state.hasKey) {
                        pass.setVertexBuffer(0, keyMesh.vertexBuffer);
                        pass.setIndexBuffer(keyMesh.indexBuffer, keyMesh.indexFormat);
                        pass.drawIndexed(keyMesh.indexCount);
                    }

                    pass.setVertexBuffer(0, exitDoorMesh.vertexBuffer);
                    pass.setIndexBuffer(exitDoorMesh.indexBuffer, exitDoorMesh.indexFormat);
                    pass.drawIndexed(exitDoorMesh.indexCount);

                    pass.setVertexBuffer(0, barrel1Mesh.vertexBuffer);
                    pass.setIndexBuffer(barrel1Mesh.indexBuffer, barrel1Mesh.indexFormat);
                    pass.drawIndexed(barrel1Mesh.indexCount);

                    pass.setVertexBuffer(0, barrel2Mesh.vertexBuffer);
                    pass.setIndexBuffer(barrel2Mesh.indexBuffer, barrel2Mesh.indexFormat);
                    pass.drawIndexed(barrel2Mesh.indexCount);

                    pass.setVertexBuffer(0, barrel3Mesh.vertexBuffer);
                    pass.setIndexBuffer(barrel3Mesh.indexBuffer, barrel3Mesh.indexFormat);
                    pass.drawIndexed(barrel3Mesh.indexCount);

                    pass.setVertexBuffer(0, barrel4Mesh.vertexBuffer);
                    pass.setIndexBuffer(barrel4Mesh.indexBuffer, barrel4Mesh.indexFormat);
                    pass.drawIndexed(barrel4Mesh.indexCount);

                    pass.setVertexBuffer(0, barrel5Mesh.vertexBuffer);
                    pass.setIndexBuffer(barrel5Mesh.indexBuffer, barrel5Mesh.indexFormat);
                    pass.drawIndexed(barrel5Mesh.indexCount);

                    pass.setVertexBuffer(0, RubbleBiggerMesh1.vertexBuffer);
                    pass.setIndexBuffer(RubbleBiggerMesh1.indexBuffer, RubbleBiggerMesh1.indexFormat);
                    pass.drawIndexed(RubbleBiggerMesh1.indexCount);

                    pass.setVertexBuffer(0, RubbleBiggerMesh2.vertexBuffer);
                    pass.setIndexBuffer(RubbleBiggerMesh2.indexBuffer, RubbleBiggerMesh2.indexFormat);
                    pass.drawIndexed(RubbleBiggerMesh2.indexCount);

                    pass.setVertexBuffer(0, RubbleBiggerMesh3.vertexBuffer);
                    pass.setIndexBuffer(RubbleBiggerMesh3.indexBuffer, RubbleBiggerMesh3.indexFormat);
                    pass.drawIndexed(RubbleBiggerMesh3.indexCount);

                    pass.setVertexBuffer(0, RubbleSmallerMesh1.vertexBuffer);
                    pass.setIndexBuffer(RubbleSmallerMesh1.indexBuffer, RubbleSmallerMesh1.indexFormat);
                    pass.drawIndexed(RubbleSmallerMesh1.indexCount);

                    pass.setVertexBuffer(0, RubbleSmallerMesh2.vertexBuffer);
                    pass.setIndexBuffer(RubbleSmallerMesh2.indexBuffer, RubbleSmallerMesh2.indexFormat);
                    pass.drawIndexed(RubbleSmallerMesh2.indexCount);

                    pass.setVertexBuffer(0, IvyLongMesh1.vertexBuffer);
                    pass.setIndexBuffer(IvyLongMesh1.indexBuffer, IvyLongMesh1.indexFormat);
                    pass.drawIndexed(IvyLongMesh1.indexCount);

                    pass.setVertexBuffer(0, IvyLongMesh2.vertexBuffer);
                    pass.setIndexBuffer(IvyLongMesh2.indexBuffer, IvyLongMesh2.indexFormat);
                    pass.drawIndexed(IvyLongMesh2.indexCount);

                    pass.setVertexBuffer(0, IvyLongMesh3.vertexBuffer);
                    pass.setIndexBuffer(IvyLongMesh3.indexBuffer, IvyLongMesh3.indexFormat);
                    pass.drawIndexed(IvyLongMesh3.indexCount);

                    pass.setVertexBuffer(0, IvyLongMesh4.vertexBuffer);
                    pass.setIndexBuffer(IvyLongMesh4.indexBuffer, IvyLongMesh4.indexFormat);
                    pass.drawIndexed(IvyLongMesh4.indexCount);

                    pass.setVertexBuffer(0, IvyLongMesh5.vertexBuffer);
                    pass.setIndexBuffer(IvyLongMesh5.indexBuffer, IvyLongMesh5.indexFormat);
                    pass.drawIndexed(IvyLongMesh5.indexCount);

                    pass.end();
                }
            }
            device.queue.submit([encoder.finish()]);
        }

        // ----- Lambda Functions ----- //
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

        // Camera control
        const camera = new CameraController(canvas, { position: [0, 0.1, 0], yaw: Math.PI });

        // Object boundaries for collision
        const doorBlock = { min: [-0.75, -1.5, 2.8], max: [0.75, 1.5, 3.2] };
        const teeth = { min: [-1.5, -1.5, 10.0], max: [1.5, 1.5, 11.5] };

        const obstacles = [
            teeth,
            { min: [-1.5, -1.5, 2.8], max: [-0.75, 1.5, 3.2]},      // Room 1 door right side
            doorBlock,                                              // Room 1 openable door
            { min: [0.5, -1.5, 2.8], max: [1.5, 1.5, 3.2]},        // Room 1 door left side
            { min: [-4.4, -1.5, -3], max: [-2.9, -0.5, -1] },       // bench 1
            { min: [10.2, -1.5, 10.85], max: [12.2, -0.5, 12.35] }, // bench 2 (rotated)
            { min: [6.25, -1.5, 6.5], max: [6.75, 1.5, 7.5] },      // skelly room door left
            { min: [6.25, -1.5, 8.75], max: [6.75, 1.5, 9.5] },    // skelly room door right
        ];

        camera.collision = new Collision([startRoom, hall1a, hall1b, hall2, skeletonRoom].map(n => n.local), 0.3, obstacles);

        // Start Button listener
        const overlay = document.getElementById("overlay");
        document.getElementById("beginButton").addEventListener("click", () => camera.enable());
        camera.onEnabledChange = (on) => { overlay.style.display = (on || state.escaped) ? "none" : "flex"; };

        // HUD message
        const keyStatusEl = document.getElementById("keyStatus");
        const updateHud = () => {
            keyStatusEl.style.display = (state.hasKey && !state.escaped) ? "block" : "none";
        };

        const mesh = new Mesh(device, { vertices: modelVertices, indices: modelIndices });

        // ----- Bitmaps ----- //
        const teethTextureBitmap = await getImage(TeethTextureColor, 2);
        const teethNormalsBitmap = await getImage(TeethTextureNormals, 2);
        const torchTextureBitmap = await getImage(TorchTextureColor, 2);
        const torchNormalsBitmap = await getImage(TorchTextureNormals, 2);
        const cobbleWallTextureBitmap = await getImage(CobbleWallTextureColor, 2);
        const cobbleWallNormalsBitmap = await getImage(CobbleWallTextureNormals, 2);
        const prisonTextureBitmap = await getImage(PrisonWDTextureColor, 2);
        const prisonNormalsBitmap = await getImage(PrisonWDTextureNormals, 2);
        const benchTextureBitmap = await getImage(SleepingBenchTextureColor, 2);
        const benchNormalsBitmap = await getImage(SleepingBenchTextureNormals, 2);
        const floorTextureBitmap = await getImage(FloorTextureColor, 2);
        const floorNormalsBitmap = await getImage(FloorTextureNormals, 2);
        const skeletonTextureBitmap = await getImage(SkeletonTextureColor, 2);
        const skeletonNormalsBitmap = await getImage(SkeletonTextureNormals, 2);
        const boneKeyTextureBitmap = await getImage(BoneKeyTextureColor, 1);
        const boneKeyNormalsBitmap = await getImage(BoneKeyTextureNormals, 1);
        const exitDoorTextureBitmap = await getImage(ExitDoorTextureColor, 2);
        const exitDoorNormalsBitmap = await getImage(ExitDoorTextureNormals, 2);
        const decorTextureBitmap = await getImage(DecorTextureColor, 1);
        const decorNormalsBitmap = await getImage(DecorTextureNormals, 1);

        const instanceBuffer = device.createBuffer({
            size: FLOATS_PER_MATRIX * NUM_ROOMS * 4,
            usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST
        });

        const sceneGraph = [...buildSceneGraph()];

        const roomList = [];
        for (let i = 0; i < sceneGraph.length; i += 20) {
            if (sceneGraph[i + 16] === 2) {
                roomList.push(...sceneGraph.slice(i, i + 20));
            }
        }
        const roomData = new Float32Array(roomList);
        device.queue.writeBuffer(instanceBuffer, 0, roomData);

        const torchData = [];
        for (let i = 0; i < sceneGraph.length; i += 20) {
            if (sceneGraph[i + 16] === 1) {
                torchData.push(...sceneGraph.slice(i, i + 20));
            }
        }

        const fireData = [];
        for (let i = 0; i < sceneGraph.length; i += 20) {
            if (sceneGraph[i + 16] === 0) {
                fireData.push(...sceneGraph.slice(i, i + 20));
            }
        }

        // Creates the teeth buffer
        let [teethTopMesh, teethTopVB, teethTopIB] = bufferFromObjectWithBuffer(
            device, TeethTopObjURL, TeethTopMtlURL,
            3, 5, 3,
            0, 0.8, 11, 
            0, Math.PI, 0, 0
        );

        let [teethBottomMesh, teethBottomVB, teethBottomIB] = bufferFromObjectWithBuffer(
            device, TeethBottomObjURL, TeethBottomMtlURL,
            3, 5, 3,
            0, -0.8, 11, 
            0, Math.PI, 0, 0
        );

        let torchObj = objstuff.parseOBJ(TorchObjURL);
        let torchMtl = objstuff.parseMTL(TorchMtlURL);
        let torchBox = boundingBox(torchObj.positions);
        torchObj.positions = fitToUnitBox(torchObj.positions, torchBox);
        const torchOriginalPositions = [...torchObj.positions];

        let fireObj = objstuff.parseOBJ(FireObjURL);
        let fireMtl = objstuff.parseMTL(FireMtlURL);
        let fireBox = boundingBox(fireObj.positions);
        fireObj.positions = fitToUnitBox(fireObj.positions, fireBox);
        const fireOriginalPositions = [...fireObj.positions];

        const torchMeshList = [];
        const fireMeshList = [];

        for (let i = 0; i < 9; i++) {
            const matrix = torchData.slice(i * 20, i * 20 + 16);
            torchOriginalPositions.forEach((point, j) => {
                const movedPos = mat4.multiplyVec4(matrix, [...point, 1]);
                torchObj.positions[j] = [movedPos[0], movedPos[1], movedPos[2]];
            });
            torchMeshList.push(buildChildMesh(torchObj, torchObj.triangles.length, torchMtl, device, 1));
        }
        torchObj.positions = torchOriginalPositions;

        for (let i = 0; i < 9; i++) {
            const matrix = fireData.slice(i * 20, i * 20 + 16);
            fireOriginalPositions.forEach((point, j) => {
                const movedPos = mat4.multiplyVec4(matrix, [...point, 1]);
                fireObj.positions[j] = [movedPos[0], movedPos[1], movedPos[2]];
            });
            fireMeshList.push(buildChildMesh(fireObj, fireObj.triangles.length, fireMtl, device, 11));
        }
        fireObj.positions = fireOriginalPositions;

        // ----- Importing Objects ----- //
        const prisonWDMesh = bufferFromObject(
            device, PrisonWallAndDoorObjURL, PrisonWallAndDoorMtlURL,
            3, 4.8, 1,
            0, 0, 3, 
            0, 0, 0, 3
        );

        const prisonWallDoorOpenMesh = bufferFromObject(
            device, PrisonWallObjURL, PrisonWallAndDoorMtlURL,
            3, 4.8, 1,
            0, 0, 3, 
            0, 0, 0, 3
        );

        let prisonDoorOpenMesh = bufferFromObject(
            device, PrisonDoorObjURL, PrisonWallAndDoorMtlURL,
            1.64, 2.35, 1,
            -.10, -0.325, 3, 
            0, Math.PI, 0, 3
        );

        const prisonWallStandingMesh = bufferFromObject(
            device, PrisonWallObjURL, PrisonWallAndDoorMtlURL,
            3, 4.8, 1,
            6.5, 0, 8, 
            0, Math.PI / 2, 0, 3
        );

        const prisonDoorFallenMesh = bufferFromObject(
            device, PrisonDoorObjURL, PrisonWallAndDoorMtlURL,
            1.8, 2.3, 1,
            8, -1.4, 9, 
            Math.PI / 2, Math.PI / 4, 0, 3
        );

        const bench1Mesh = bufferFromObject(
            device, SleepingBenchObjURL, SleepingBenchMtlURL,
            2, 2, 2.5,
            -3.65, -0.5, -1.5, 
            0, 0, 0, 4
        );

        const bench2Mesh = bufferFromObject(
            device, SleepingBenchObjURL, SleepingBenchMtlURL,
            2, 2, 2.5,
            11.2, -0.5, 11.6, 
            0, Math.PI / 2, 0, 4
        );

        const bench3Mesh = bufferFromObject(
            device, SleepingBenchObjURL, SleepingBenchMtlURL,
            2, 2, 2.5,
            11.2, -0.5, 4.5, 
            0, -Math.PI / 2, 0, 4
        );

        const bench4Mesh = bufferFromObject(
            device, SleepingBenchObjURL, SleepingBenchMtlURL,
            2, 2, 2.5,
            3.5, -0.5, -1.5, 
            0, -Math.PI, 0, 4
        );

        const skullTopMesh = bufferFromObject(
            device, SkullTopObjURL, SkullTopMtlURL,
            0.2, 0.2, 0.2,
            10, -1.35, 7,
            -Math.PI / 6, 3 * Math.PI / 2, 0, 6
        );

        const skullBottomMesh = bufferFromObject(
            device, SkullBottomObjURL, SkullBottomMtlURL,
            0.15, 0.15, 0.15,
            9.9, -1.4, 7,
            0, 3 * Math.PI / 2, 0, 6
        );

        const ribsMesh = bufferFromObject(
            device, RibsObjURL, RibsMtlURL,
            0.9, 0.9, 0.9,
            9.4, -1.35, 6.9,
            -Math.PI / 2, -5 * Math.PI / 8, 0, 6
        );

        const pelvisMesh = bufferFromObject(
            device, PelvisObjURL, PelvisMtlURL,
            0.3, 0.3, 0.3, 
            9.1, -1.4, 7.1, 
            -Math.PI / 2, -3 * Math.PI / 8, 0, 6
        );

        const femurMesh = bufferFromObject(
            device, FemurObjURL, FemurMtlURL,
            0.5, 0.5, 0.5,
            8.7, -1.4, 7.1, 
            -Math.PI / 2, -9 * Math.PI / 16, 0, 6
        );

        const armMesh = bufferFromObject(
            device, ArmObjURL, ArmMtlURL,
            0.5, 0.5, 0.5,
            9.5, -1.4, 6.5, 
            -Math.PI / 2, -Math.PI / 2, 0, 6
        );

        const skullTopMesh2 = bufferFromObject(
            device, SkullTopObjURL, SkullTopMtlURL,
            0.3, 0.3, 0.3,
            11, -1.35, 11,
            -Math.PI / 6, 3 * Math.PI / 2, 0, 6
        );

        const skullBottomMesh2 = bufferFromObject(
            device, SkullBottomObjURL, SkullBottomMtlURL,
            0.2, 0.2, 0.2,
            11, -1.4, 10.9,
            0, 3 * Math.PI / 2, 0, 6
        );

        const ribsMesh2 = bufferFromObject(
            device, RibsObjURL, RibsMtlURL,
            1.1, 1.1, 1.1,
            10.3, -1.35, 9.9,
            -Math.PI / 2, -5 * Math.PI / 8, 0, 6
        );

        const pelvisMesh2 = bufferFromObject(
            device, PelvisObjURL, PelvisMtlURL,
            0.4, 0.4, 0.4, 
            9.5, -1.4, 11.1, 
            -Math.PI / 2, -3 * Math.PI / 8, 0, 6
        );

        const femurMesh2 = bufferFromObject(
            device, FemurObjURL, FemurMtlURL,
            0.6, 0.6, 0.6,
            10.3, -1.4, 11.1, 
            -Math.PI / 2, -9 * Math.PI / 16, 0, 6
        );

        const armMesh2 = bufferFromObject(
            device, ArmObjURL, ArmMtlURL,
            0.5, 0.5, 0.5,
            11, -1.4, 11.5, 
            -Math.PI / 2, -Math.PI / 2, 0, 6
        );

        const skullTopMesh3 = bufferFromObject(
            device, SkullTopObjURL, SkullTopMtlURL,
            0.3, 0.3, 0.3,
            1, -1.3, 10,
            -Math.PI / 6, 3 * Math.PI / 2, 0, 6
        );

        const skullBottomMesh3 = bufferFromObject(
            device, SkullBottomObjURL, SkullBottomMtlURL,
            0.2, 0.2, 0.2,
            1, -1.4, 11,
            0, 3 * Math.PI / 2, 0, 6
        );

        const ribsMesh3 = bufferFromObject(
            device, RibsObjURL, RibsMtlURL,
            1.1, 1.1, 1.1,
            1, -1, 10,
            1.-Math.PI / 2, -1.7-5 * Math.PI / 8, 0, 6
        );

        const pelvisMesh3 = bufferFromObject(
            device, PelvisObjURL, PelvisMtlURL,
            0.4, 0.4, 0.4, 
             1, -1.4, 9.8,
            -Math.PI / 2, 2.8-3 * Math.PI / 8, 0, 6
        );

        const keyMesh = bufferFromObject(
            device, BoneKeyObjURL, BoneKeyMtlURL,
            .9, .9, .9, 
            11, -0.75, 11.5, 
            Math.PI / 2, -Math.PI / 4, 0, 7
        );

        const exitDoorMesh = bufferFromObject(
            device, ExitDoorObjURL, ExitDoorMtlURL,
            3, 3.4, 1,
            0, 0, 13, 
            0, Math.PI, 0, 8
        );

        const barrel1Mesh = bufferFromObject(
            device, BarrelObjURL, BarrelMtlURL,
            1, 1, 1,
            3.2, -0.9, 2.2, 
            0, 0, 0, 9
        );

        const barrel2Mesh = bufferFromObject(
            device, BarrelObjURL, BarrelMtlURL,
            1, 1, 1,
            1, -1.1, 7, 
            -.3, 0, 1.57, 9
        );

        const barrel3Mesh = bufferFromObject(
            device, BarrelObjURL, BarrelMtlURL,
            1, 1, 1,
            2, -0.9, 7, 
            0, 0, 0, 9
        );

        const barrel4Mesh = bufferFromObject(
            device, BarrelObjURL, BarrelMtlURL,
            1, 1, 1,
            7, -1.1, 10.5, 
            0, 0, 1.57, 9
        );

        const barrel5Mesh = bufferFromObject(
            device, BarrelObjURL, BarrelMtlURL,
            1, 1, 1,
            8, -0.9, 11, 
            0, 0, 0, 9
        );

        const RubbleBiggerMesh1 = bufferFromObject(
            device, RubbleBiggerObjURL, RubbleBiggerMtlURL,
            1, 1, 1,
            8, -1.4, 5, 
            0, 0, 0, 9
        );

        const RubbleBiggerMesh2 = bufferFromObject(
            device, RubbleBiggerObjURL, RubbleBiggerMtlURL,
            1, 1, 1,
            2, -1.4, 1, 
            0, 0, 0, 9
        );

        const RubbleBiggerMesh3 = bufferFromObject(
            device, RubbleBiggerObjURL, RubbleBiggerMtlURL,
            1, 1, 1,
            1, -1.4, 5, 
            0, Math.PI, 0, 9
        );

        
        const RubbleSmallerMesh1 = bufferFromObject(
            device,  RubbleBiggerObjURL, RubbleSmallerMtlURL,
            .5, .5, .5,
            2, -1.4, 0, 
            0, Math.PI, 0, 9
        );

        const RubbleSmallerMesh2 = bufferFromObject(
            device,  RubbleBiggerObjURL, RubbleSmallerMtlURL,
            .5, .5, .5,
            .1, -1.4, 5, 
            0, 0, 0, 9
        );

        const IvyLongMesh1 = bufferFromObject(
            device, IvyLongObjURL, IvyLongMtlURL,
            2, 2, 2,
            -2.15, -0.5, 2.9,
            0, 0, 0, 9
        );

        const IvyLongMesh2 = bufferFromObject(
            device, IvyLongObjURL, IvyLongMtlURL,
            3, 3, 3,
            -2., -0.5, 2.9,
            -.1, 0, -.5, 9
        );

        const IvyLongMesh3 = bufferFromObject(
            device, IvyLongObjURL, IvyLongMtlURL,
            3.5, 3.5, 3.5,
            2, -0.7, 2.9,
            0, 0, .76, 9
        );

        const IvyLongMesh4 = bufferFromObject(
            device, IvyLongObjURL, IvyLongMtlURL,
            3, 3, 3,
            -1.4, -0.3, 5,
            1.57, 1.57, 1.57, 9
        );

        const IvyLongMesh5 = bufferFromObject(
            device, IvyLongObjURL, IvyLongMtlURL,
            3, 3, 3,
            11.5, 1.3, 11.5,
            .3, .3, 1.7, 9
        );

        

        
        // Interactable elements
        const elementPad = (b, p) => ({ min: b.min.map(v => v - p), max: b.max.map(v => v + p) });

        const keyBox = { min: [10.5, -1.0, 11.0], max: [11.5, -0.4, 12.0] };
        const exitDoor = { min: [-1.5, -1.5, 12.4], max: [1.5, 1.7, 13.5] };
        const winZone = { min: [-1.5, -1.5, 12.0], max: [1.5, 1.7, 13.5] };

        function isPointInBox(pos, box) {
            return (
                pos[0] >= box.min[0] && pos[0] <= box.max[0] &&
                pos[1] >= box.min[1] && pos[1] <= box.max[1] &&
                pos[2] >= box.min[2] && pos[2] <= box.max[2]
            );
        }

        const intElements = [
            {
                box: elementPad(keyBox, 0.15),
                enabled: true,
                use() {
                    state.hasKey = true;
                    this.enabled = false;
                    LIGHTS.dirty = true;
                    updateHud();
                },
            },
            {
                box: exitDoor,
                enabled: true,
                use() {
                    if (!state.hasKey || state.teethMoving) return;
                    this.enabled = false;
                    state.teethMoving = true;
                    //state.escaped = true;
                    //camera.disable();
                    //document.getElementById("endScreen").style.display = "flex";
                },
            },
            {
                box: doorBlock,
                enabled: true,
                use() {
                    if (state.doorMoving || state.doorOpen) return;
                    state.doorMoving = true;
                }
            }
        ];

        canvas.addEventListener("click", () => {
            if (!camera.enabled || state.escaped) return;
            const direction = camera.getDirection();
            let best = null;
            let bestT = state.reach;
            for (const check of intElements) {
                if (!check.enabled) continue;
                const t = hitScan(camera.position, direction, check.box);
                if (t < bestT) { best = check; bestT = t; }
            }
            best?.use();
        })
        
        // ----- Textures ----- //
        const dungeonList = [teethTextureBitmap, torchTextureBitmap, cobbleWallTextureBitmap, prisonTextureBitmap, benchTextureBitmap, floorTextureBitmap, skeletonTextureBitmap, boneKeyTextureBitmap, exitDoorTextureBitmap, decorTextureBitmap];
        const dungeonNormalsList = [teethNormalsBitmap, torchNormalsBitmap, cobbleWallNormalsBitmap, prisonNormalsBitmap, benchNormalsBitmap, floorNormalsBitmap, skeletonNormalsBitmap, boneKeyNormalsBitmap, exitDoorNormalsBitmap, decorNormalsBitmap];

        const dungeonTextures = device.createTexture({
            size: [teethTextureBitmap.width, teethTextureBitmap.height, 10], 
            format: 'rgba8unorm',
            mipLevelCount: 11,
            usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
        });
        const dungeonNormals = device.createTexture({
            size: [teethNormalsBitmap.width, teethNormalsBitmap.height, 10], 
            format: 'rgba8unorm',
            usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
        });

        const dungeonMips = dungeonList.map((src) => generateMips(src, 10));
        dungeonMips.forEach((levels, layer) => levels.forEach((canvas, mipLevel) => {
            device.queue.copyExternalImageToTexture(
                { source: canvas },
                { texture: dungeonTextures, mipLevel, origin: [0, 0, layer] },
                [canvas.width, canvas.height]);
        }));
        dungeonNormalsList.forEach((map, layer) => {
            device.queue.copyExternalImageToTexture(
                { source: map },
                { texture: dungeonNormals, origin: [0, 0, layer] },
                [map.width, map.height]
            )
        });
        const dungeonTexturesView = dungeonTextures.createView({ dimension: "2d-array" });
        const dungeonNormalsView = dungeonNormals.createView({ dimension: "2d-array" });

        SHADOWS.shadowTexture = device.createTexture({
            size: [SHADOWS.dimensions, SHADOWS.dimensions, SHADOWS.facesPerLight*LIGHTS.positions.length],
            format: 'depth32float',
            usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING
        });

        // ----- BUILDING THE GPU PIPELINE ----- //

        // ----- Views ----- //
        
        // For creating Shadows in dungeon rooms and hallways
        SHADOWS.shadowView = SHADOWS.shadowTexture.createView({ dimension: "2d-array" });
        for(let i=0; i<(SHADOWS.facesPerLight*LIGHTS.positions.length); i++){
            SHADOWS.layers_2d.push(SHADOWS.shadowTexture.createView({ dimension: "2d", baseArrayLayer: i, arrayLayerCount: 1}));
        }

        // ----- Samplers ----- //
        const arraySampler = device.createSampler({
            magFilter: "linear", minFilter: "linear", mipmapFilter: "linear",
            addressModeU: "repeat", addressModeV: "repeat", lodMaxClamp: 32
        });
        SHADOWS.shadowSampler = device.createSampler({
            compare: 'less',
            magFilter: 'linear',
            minFilter: 'linear'
        })

        // ----- Buffers ----- //
        const uniformBuffer = device.createBuffer({
            size: UNIFORM_SIZE,
            usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
        });
        
        SHADOWS.shadowPackedBuffer = device.createBuffer({
            size: SHADOWS.size, // This is currently 384 for a single light 
            usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST
        })

        SHADOWS.shadowUnifBuffer = device.createBuffer({
            size: SHADOWS.layerSize, // This is floats_per_layer*bytes_per_float = 64
            usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
        })

        LIGHTS.lightsPackedBuffer = device.createBuffer({
            size: LIGHTS.positions.length*LIGHTS.floatsPerLight*BYTES_PER_FLOAT,
            usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
        })
        
        // ----- Shader ----- //
        const shaderModule = device.createShaderModule({ code: shaderCode });

        // ----- Bind Group Layouts ----- //
        const dungeonBindGroupLayout = device.createBindGroupLayout({
            entries: [
                {
                    binding: 0,
                    visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
                    buffer: { type: 'uniform' }
                },
                {
                    binding: 1,
                    visibility: GPUShaderStage.FRAGMENT,
                    sampler: {}
                },
                {
                    binding: 2,
                    visibility: GPUShaderStage.FRAGMENT,
                    texture: { viewDimension: "2d-array" }
                },
                {
                    binding: 3,
                    visibility: GPUShaderStage.FRAGMENT,
                    texture: { viewDimension: "2d-array" }
                },
                {
                    binding: 4,
                    visibility: GPUShaderStage.FRAGMENT,
                    buffer: {type: 'read-only-storage'}
                },
                {
                    binding: 5,
                    visibility: GPUShaderStage.FRAGMENT,
                    texture: {sampleType: 'depth', viewDimension: '2d-array' }
                },
                {
                    binding: 6,
                    visibility: GPUShaderStage.FRAGMENT,
                    sampler: {type: 'comparison'}
                },
                {
                    binding: 7,
                    visibility: GPUShaderStage.FRAGMENT,
                    buffer: {type: 'read-only-storage'}
                },
            ]
        });
        SHADOWS.shadowPassBindGroupLayout = device.createBindGroupLayout({
            entries:[
                {
                    binding: 0,
                    visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
                    buffer: { type: 'uniform' }
                }
            ]
        })
        SHADOWS.shadowBindGroupLayout = device.createBindGroupLayout({
            entries:[
                {
                    binding: 0,
                    visibility: GPUShaderStage.VERTEX,
                    buffer: { type: 'uniform' }
                }
            ]
        })

        // ------ Bind Groups ----- //
        const dungeonBindGroup = device.createBindGroup({
            layout: dungeonBindGroupLayout,
            entries: [{ binding: 0, resource: { buffer: uniformBuffer } },
            { binding: 1, resource: arraySampler },
            { binding: 2, resource: dungeonTexturesView },
            { binding: 3, resource: dungeonNormalsView },
            { binding: 4, resource: { buffer: SHADOWS.shadowPackedBuffer } },
            { binding: 5, resource: SHADOWS.shadowView },
            { binding: 6, resource: SHADOWS.shadowSampler },
            { binding: 7, resource: { buffer: LIGHTS.lightsPackedBuffer }},
            ]
        });
        SHADOWS.shadowPassBindGroup = device.createBindGroup({
            layout: SHADOWS.shadowPassBindGroupLayout,
            entries:[
                { binding: 0, resource: { buffer: uniformBuffer } },
            ]
        })
        SHADOWS.shadowBindGroup = device.createBindGroup({
            layout: SHADOWS.shadowBindGroupLayout,
            entries:[
                { binding: 0, resource: { buffer: SHADOWS.shadowUnifBuffer } },
            ]
        })

        // ----- Pipelines ------ //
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
            primitive: { topology: 'triangle-list', cullMode: 'none' },
            depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' }
        });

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
                        { shaderLocation: 2, offset: 20, format: "float32x3" },   // normals
                        { shaderLocation: 3, offset: 32, format: "float32x4" },   // Tangent + texLayer
                        { shaderLocation: 4, offset: 48, format: 'float32x4' },  // bitangent
                        { shaderLocation: 5, offset: 60, format: "float32x4" }   // Lighting
                    ]
                }]
            },
            fragment: {
                module: shaderModule,
                entryPoint: 'fs_obj',
                targets: [{ format }]
            },
            primitive: { topology: 'triangle-list', cullMode: 'back' },
            depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' }
        });

        // ----- Light Textures ----- //
        SHADOWS.shadowPipeline = device.createRenderPipeline({
            layout: device.createPipelineLayout({
                bindGroupLayouts: [SHADOWS.shadowPassBindGroupLayout, SHADOWS.shadowBindGroupLayout]
            }),
            vertex: {
                module: shaderModule,
                entryPoint: 'vs_shadows',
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
                entryPoint: 'fs_shadows',
                targets: []
            },
            primitive: { topology: 'triangle-list', cullMode: 'none' },
            depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less' }
        })

        SHADOWS.shadowObjPipeline = device.createRenderPipeline({
            layout: device.createPipelineLayout({
                bindGroupLayouts: [SHADOWS.shadowPassBindGroupLayout, SHADOWS.shadowBindGroupLayout]
            }),
            vertex: {
                module: shaderModule,
                entryPoint: 'vs_objShadows',
                buffers: [{
                    arrayStride: 20 * 4,
                    attributes: [
                        { shaderLocation: 0, offset: 0, format: 'float32x3' },  // position
                        { shaderLocation: 1, offset: 12, format: 'float32x2' }, // uv
                        { shaderLocation: 2, offset: 20, format: "float32x3" },   // normals
                        { shaderLocation: 3, offset: 32, format: "float32x4" },   // Tangent + texLayer
                        { shaderLocation: 4, offset: 48, format: 'float32x4' },  // bitangent
                        { shaderLocation: 5, offset: 60, format: "float32x4" }   // Lighting
                    ]
                }]
            },
            primitive: { topology: 'triangle-list', cullMode: 'front' },
            depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less' }
        });

        // One ArrayBuffer, two views: most fields are f32, but the two
        // flags are u32 and must be written with their integer bit pattern.
        const uniformData = new ArrayBuffer(UNIFORM_SIZE);
        const f32 = new Float32Array(uniformData);
        const u32 = new Uint32Array(uniformData);

        let tester = 0;
        animate({
            canvas,
            device,
            context,
            fpsElementId: 'fps-label',
            onFrame: ({ renderPass, dt, aspect, time }) => {
                // Door open check
                doorBlock.enabled = !state.doorOpen;

                const model = mat4.identity();
                const fovRad = (state.fovDeg * Math.PI) / 180;
                const projection = transform.perspective(fovRad, aspect, state.near, state.far);

                camera.update(dt);

                if (!state.escaped && isPointInBox(camera.position, winZone)) {
                    state.escaped = true;
                    updateHud();
                    camera.disable();
                    document.getElementById("endScreen").style.display = "flex";
                }

                const eye = camera.position;
                const view = camera.getViewMatrix();

                const mvp = mat4.multiply(mat4.multiply(projection, view), model);
                // Normals transform by the inverse-transpose of the model
                // matrix. For this pure rotation it equals the model matrix,
                // but computing it properly keeps non-uniform scale correct.
                const normalMatrix = mat4.transpose(mat4.invert(model));
                // The view is translate(0, 0, -distance), so the eye sits at
                // (0, 0, distance) in world space.
                const eyePos = eye;

                if(state.testing){
                    state.testing = 0;
                    let near = mat4.multiplyVec4(projection, [0, 0, -0.1, 1]);
                    let far = mat4.multiplyVec4(projection, [0, 0, -100, 1])
                    near = vec3.scale(near.slice(0,3), (1/near[3]));
                    far = vec3.scale(far.slice(0,3), (1/far[3]));
                }


                f32.set(mvp, 0);
                f32.set(model, 16);
                f32.set(normalMatrix, 32);
                f32.set([LIGHTS.positions[0][0], LIGHTS.positions[0][1], LIGHTS.positions[0][2], state.shininess], 48);
                f32.set(eyePos, 52);
                u32[55] = 0; // Previously held the shading model
                f32.set([...LIGHTS.ambientColor, LIGHTS.ka], 56);
                f32.set([...LIGHTS.shadingColor[LIGHTS.shadingIdx] ?? LIGHTS.defaultShading, LIGHTS.kd], 60);
                f32.set([...LIGHTS.specularColor, LIGHTS.ks], 64);
                f32.set([0, 0, 0], 68);
                u32[71] = 0;
                f32[72] = LIGHTS.lightIntensity[LIGHTS.intensityIdx] ?? LIGHTS.defaultIntensity;
                // f32[72] = 10;
                f32[73] = state.repeat;

                device.queue.writeBuffer(uniformBuffer, 0, uniformData);

                // ----- Light Animation ----- //
                if(!(LIGHTS.animationCounter) && LIGHTS.animation){
                    LIGHTS.shadingIdx = (LIGHTS.shadingIdx + 1)%LIGHTS.shadingMod;
                    LIGHTS.intensityIdx = (LIGHTS.intensityIdx + 1)%LIGHTS.intensityMod;
                    for(let i=0; i<LIGHTS.count; i++){
                        // Generate a random number between [-1,1]
                        let rand = Math.floor(Math.random()*3)-1;
                        const newX = LIGHTS.positions[i][0] + rand*LIGHTS.dirXChange;
                        LIGHTS.positions[i][0] = Math.min(LIGHTS.startPositions[i][0]+LIGHTS.maxXChange, Math.max(LIGHTS.startPositions[i][0]-LIGHTS.maxXChange, newX));
                        rand = Math.floor(Math.random()*3)-1;
                        const newY = LIGHTS.positions[i][1] + rand*LIGHTS.dirYChange;
                        LIGHTS.positions[i][1] = Math.min(LIGHTS.startPositions[i][1]+LIGHTS.maxYChange, Math.max(LIGHTS.startPositions[i][1]-LIGHTS.maxYChange, newY));
                        rand = Math.floor(Math.random()*3)-1;
                        const newZ = LIGHTS.positions[i][2] + rand*LIGHTS.dirZChange;
                        LIGHTS.positions[i][2] = Math.min(LIGHTS.startPositions[i][2]+LIGHTS.maxZChange, Math.max(LIGHTS.startPositions[i][2]-LIGHTS.maxZChange, newZ));

                        rand = Math.floor(Math.random()*3)-1;
                        const newR = LIGHTS.shadingColor[i][0] + rand*LIGHTS.colRChange;
                        LIGHTS.shadingColor[i][0] = Math.min(LIGHTS.startColor[0]+LIGHTS.maxRChange, Math.max(LIGHTS.startColor[0]-LIGHTS.maxRChange, newR));
                        rand = Math.floor(Math.random()*3)-1;
                        const newG = LIGHTS.shadingColor[i][1] + rand*LIGHTS.colGChange;
                        LIGHTS.shadingColor[i][1] = Math.min(LIGHTS.startColor[1]+LIGHTS.maxGChange, Math.max(LIGHTS.startColor[1]-LIGHTS.maxGChange, newG));
                        rand = Math.floor(Math.random()*3)-1;
                        const newB = LIGHTS.shadingColor[i][2] + rand*LIGHTS.colBChange;
                        LIGHTS.shadingColor[i][2] = Math.min(LIGHTS.startColor[2]+LIGHTS.maxBChange, Math.max(LIGHTS.startColor[2]-LIGHTS.maxBChange, newB));

                        rand = Math.floor(Math.random()*3)-1;
                        const newIntensity = LIGHTS.lightIntensity[i] + rand*LIGHTS.intensityChange;
                        LIGHTS.lightIntensity[i] = Math.min(LIGHTS.startIntensity[i]+LIGHTS.maxIntensityChange, Math.max(LIGHTS.startIntensity[i]-LIGHTS.maxIntensityChange, newIntensity));
                    }
                    LIGHTS.dirty = true;
                }
                LIGHTS.animationCounter = (LIGHTS.animationCounter+1)%LIGHTS.framerate;
                if(LIGHTS.dirty){
                    LIGHTS.dirty = false;
                    createShadows();
                }

                renderPass.setPipeline(pipeline);
                renderPass.setBindGroup(0, dungeonBindGroup);
                renderPass.setVertexBuffer(0, mesh.vertexBuffer);
                renderPass.setVertexBuffer(1, instanceBuffer);
                renderPass.setIndexBuffer(mesh.indexBuffer, mesh.indexFormat);
                renderPass.drawIndexed(mesh.indexCount, NUM_ROOMS);

                renderPass.setPipeline(objPipeline);

                // Moving Teeth Logic
                if(state.teethMoving){
                    teethTopMesh.destroy();
                    teethTopMesh = meshFromTranslatedBuffer(
                        device, teethTopVB, teethTopIB,
                        [0, dt*state.teethTranFactor, 0]
                    )

                    teethBottomMesh.destroy();
                    teethBottomMesh = meshFromTranslatedBuffer(
                        device, teethBottomVB, teethBottomIB,
                        [0, -dt*state.teethTranFactor, 0]
                    );

                    state.teethTran += dt*state.teethTranFactor;
                    if(state.teethTran > 1.8){
                        state.teethMoving = false;
                        teeth.enabled = false;
                    }
                }

                renderPass.setVertexBuffer(0, teethTopMesh.vertexBuffer);
                renderPass.setIndexBuffer(teethTopMesh.indexBuffer, teethTopMesh.indexFormat);
                renderPass.drawIndexed(teethTopMesh.indexCount);

                renderPass.setVertexBuffer(0, teethBottomMesh.vertexBuffer);
                renderPass.setIndexBuffer(teethBottomMesh.indexBuffer, teethBottomMesh.indexFormat);
                renderPass.drawIndexed(teethBottomMesh.indexCount);

                torchMeshList.forEach((mesh) => {
                renderPass.setVertexBuffer(0, mesh.vertexBuffer);
                renderPass.setIndexBuffer(mesh.indexBuffer, mesh.indexFormat);
                renderPass.drawIndexed(mesh.indexCount);
                })

                fireMeshList.forEach((mesh) => {
                renderPass.setVertexBuffer(0, mesh.vertexBuffer);
                renderPass.setIndexBuffer(mesh.indexBuffer, mesh.indexFormat);
                renderPass.drawIndexed(mesh.indexCount);
                })

                renderPass.setVertexBuffer(0, prisonWallStandingMesh.vertexBuffer);
                renderPass.setIndexBuffer(prisonWallStandingMesh.indexBuffer, prisonWallStandingMesh.indexFormat);
                renderPass.drawIndexed(prisonWallStandingMesh.indexCount);

                renderPass.setVertexBuffer(0, prisonDoorFallenMesh.vertexBuffer);
                renderPass.setIndexBuffer(prisonDoorFallenMesh.indexBuffer, prisonDoorFallenMesh.indexFormat);
                renderPass.drawIndexed(prisonDoorFallenMesh.indexCount);

                // Moving Door Logic
                if (state.doorMoving) {
                    prisonDoorOpenMesh.destroy();
                    prisonDoorOpenMesh = rotatingBufferFromObject(
                        device, PrisonDoorObjURL, PrisonWallAndDoorMtlURL,
                        1.64, 2.35, 1,
                        -.10, -0.325, 3, 
                        0, Math.PI, 0,
                        3,
                        state.doorRot, [-0.33, 0 , -3]
                    );
                    state.doorRot += state.doorRotFactor*dt*(state.doorOpen ? -1 : 1);
                    if(state.doorRot >= Math.PI/2 || state.doorRot <= 0){
                        state.doorOpen = !state.doorOpen;
                        state.doorRot = state.doorOpen ? Math.PI/2 : 0;
                        state.doorMoving = false;
                    }
                }
                renderPass.setVertexBuffer(0, prisonWallDoorOpenMesh.vertexBuffer);
                renderPass.setIndexBuffer(prisonWallDoorOpenMesh.indexBuffer, prisonWallDoorOpenMesh.indexFormat);
                renderPass.drawIndexed(prisonWallDoorOpenMesh.indexCount);

                renderPass.setVertexBuffer(0, prisonDoorOpenMesh.vertexBuffer);
                renderPass.setIndexBuffer(prisonDoorOpenMesh.indexBuffer, prisonDoorOpenMesh.indexFormat);
                renderPass.drawIndexed(prisonDoorOpenMesh.indexCount);

                renderPass.setVertexBuffer(0, bench1Mesh.vertexBuffer);
                renderPass.setIndexBuffer(bench1Mesh.indexBuffer, bench1Mesh.indexFormat);
                renderPass.drawIndexed(bench1Mesh.indexCount);

                renderPass.setVertexBuffer(0, bench2Mesh.vertexBuffer);
                renderPass.setIndexBuffer(bench2Mesh.indexBuffer, bench2Mesh.indexFormat);
                renderPass.drawIndexed(bench2Mesh.indexCount);

                renderPass.setVertexBuffer(0, bench3Mesh.vertexBuffer);
                renderPass.setIndexBuffer(bench3Mesh.indexBuffer, bench3Mesh.indexFormat);
                renderPass.drawIndexed(bench3Mesh.indexCount);

                renderPass.setVertexBuffer(0, bench4Mesh.vertexBuffer);
                renderPass.setIndexBuffer(bench4Mesh.indexBuffer, bench4Mesh.indexFormat);
                renderPass.drawIndexed(bench4Mesh.indexCount);

                renderPass.setVertexBuffer(0, skullTopMesh.vertexBuffer);
                renderPass.setIndexBuffer(skullTopMesh.indexBuffer, skullTopMesh.indexFormat);
                renderPass.drawIndexed(skullTopMesh.indexCount);

                renderPass.setVertexBuffer(0, skullBottomMesh.vertexBuffer);
                renderPass.setIndexBuffer(skullBottomMesh.indexBuffer, skullBottomMesh.indexFormat);
                renderPass.drawIndexed(skullBottomMesh.indexCount);

                renderPass.setVertexBuffer(0, ribsMesh.vertexBuffer);
                renderPass.setIndexBuffer(ribsMesh.indexBuffer, ribsMesh.indexFormat);
                renderPass.drawIndexed(ribsMesh.indexCount);

                renderPass.setVertexBuffer(0, pelvisMesh.vertexBuffer);
                renderPass.setIndexBuffer(pelvisMesh.indexBuffer, pelvisMesh.indexFormat);
                renderPass.drawIndexed(pelvisMesh.indexCount);

                renderPass.setVertexBuffer(0, femurMesh.vertexBuffer);
                renderPass.setIndexBuffer(femurMesh.indexBuffer, femurMesh.indexFormat);
                renderPass.drawIndexed(femurMesh.indexCount);

                renderPass.setVertexBuffer(0, armMesh.vertexBuffer);
                renderPass.setIndexBuffer(armMesh.indexBuffer, armMesh.indexFormat);
                renderPass.drawIndexed(armMesh.indexCount);

                renderPass.setVertexBuffer(0, skullTopMesh2.vertexBuffer);
                renderPass.setIndexBuffer(skullTopMesh2.indexBuffer, skullTopMesh2.indexFormat);
                renderPass.drawIndexed(skullTopMesh2.indexCount);

                renderPass.setVertexBuffer(0, skullBottomMesh2.vertexBuffer);
                renderPass.setIndexBuffer(skullBottomMesh2.indexBuffer, skullBottomMesh2.indexFormat);
                renderPass.drawIndexed(skullBottomMesh2.indexCount);

                renderPass.setVertexBuffer(0, ribsMesh2.vertexBuffer);
                renderPass.setIndexBuffer(ribsMesh2.indexBuffer, ribsMesh2.indexFormat);
                renderPass.drawIndexed(ribsMesh2.indexCount);

                renderPass.setVertexBuffer(0, pelvisMesh2.vertexBuffer);
                renderPass.setIndexBuffer(pelvisMesh2.indexBuffer, pelvisMesh2.indexFormat);
                renderPass.drawIndexed(pelvisMesh2.indexCount);

                renderPass.setVertexBuffer(0, femurMesh2.vertexBuffer);
                renderPass.setIndexBuffer(femurMesh2.indexBuffer, femurMesh2.indexFormat);
                renderPass.drawIndexed(femurMesh2.indexCount);

                renderPass.setVertexBuffer(0, armMesh2.vertexBuffer);
                renderPass.setIndexBuffer(armMesh2.indexBuffer, armMesh2.indexFormat);
                renderPass.drawIndexed(armMesh2.indexCount);

                renderPass.setVertexBuffer(0, skullTopMesh3.vertexBuffer);
                renderPass.setIndexBuffer(skullTopMesh3.indexBuffer, skullTopMesh3.indexFormat);
                renderPass.drawIndexed(skullTopMesh3.indexCount);

                renderPass.setVertexBuffer(0, skullBottomMesh3.vertexBuffer);
                renderPass.setIndexBuffer(skullBottomMesh3.indexBuffer, skullBottomMesh3.indexFormat);
                renderPass.drawIndexed(skullBottomMesh3.indexCount);

                renderPass.setVertexBuffer(0, pelvisMesh3.vertexBuffer);
                renderPass.setIndexBuffer(pelvisMesh3.indexBuffer, pelvisMesh3.indexFormat);
                renderPass.drawIndexed(pelvisMesh3.indexCount);

                renderPass.setVertexBuffer(0, ribsMesh3.vertexBuffer);
                renderPass.setIndexBuffer(ribsMesh3.indexBuffer, ribsMesh3.indexFormat);
                renderPass.drawIndexed(ribsMesh3.indexCount);

                if (!state.hasKey) {
                    renderPass.setVertexBuffer(0, keyMesh.vertexBuffer);
                    renderPass.setIndexBuffer(keyMesh.indexBuffer, keyMesh.indexFormat);
                    renderPass.drawIndexed(keyMesh.indexCount);
                }

                renderPass.setVertexBuffer(0, exitDoorMesh.vertexBuffer);
                renderPass.setIndexBuffer(exitDoorMesh.indexBuffer, exitDoorMesh.indexFormat);
                renderPass.drawIndexed(exitDoorMesh.indexCount);

                renderPass.setVertexBuffer(0, barrel1Mesh.vertexBuffer);
                renderPass.setIndexBuffer(barrel1Mesh.indexBuffer, barrel1Mesh.indexFormat);
                renderPass.drawIndexed(barrel1Mesh.indexCount);

                renderPass.setVertexBuffer(0, barrel2Mesh.vertexBuffer);
                renderPass.setIndexBuffer(barrel2Mesh.indexBuffer, barrel2Mesh.indexFormat);
                renderPass.drawIndexed(barrel2Mesh.indexCount);

                renderPass.setVertexBuffer(0, barrel3Mesh.vertexBuffer);
                renderPass.setIndexBuffer(barrel3Mesh.indexBuffer, barrel3Mesh.indexFormat);
                renderPass.drawIndexed(barrel3Mesh.indexCount);

                renderPass.setVertexBuffer(0, barrel4Mesh.vertexBuffer);
                renderPass.setIndexBuffer(barrel4Mesh.indexBuffer, barrel4Mesh.indexFormat);
                renderPass.drawIndexed(barrel4Mesh.indexCount);

                renderPass.setVertexBuffer(0, barrel5Mesh.vertexBuffer);
                renderPass.setIndexBuffer(barrel5Mesh.indexBuffer, barrel5Mesh.indexFormat);
                renderPass.drawIndexed(barrel5Mesh.indexCount);

                renderPass.setVertexBuffer(0, RubbleBiggerMesh1.vertexBuffer);
                renderPass.setIndexBuffer(RubbleBiggerMesh1.indexBuffer, RubbleBiggerMesh1.indexFormat);
                renderPass.drawIndexed(RubbleBiggerMesh1.indexCount);

                renderPass.setVertexBuffer(0, RubbleBiggerMesh2.vertexBuffer);
                renderPass.setIndexBuffer(RubbleBiggerMesh2.indexBuffer, RubbleBiggerMesh2.indexFormat);
                renderPass.drawIndexed(RubbleBiggerMesh2.indexCount);

                renderPass.setVertexBuffer(0, RubbleBiggerMesh3.vertexBuffer);
                renderPass.setIndexBuffer(RubbleBiggerMesh3.indexBuffer, RubbleBiggerMesh3.indexFormat);
                renderPass.drawIndexed(RubbleBiggerMesh3.indexCount);

                renderPass.setVertexBuffer(0, RubbleSmallerMesh1.vertexBuffer);
                renderPass.setIndexBuffer(RubbleSmallerMesh1.indexBuffer, RubbleSmallerMesh1.indexFormat);
                renderPass.drawIndexed(RubbleSmallerMesh1.indexCount);

                renderPass.setVertexBuffer(0, RubbleSmallerMesh2.vertexBuffer);
                renderPass.setIndexBuffer(RubbleSmallerMesh2.indexBuffer, RubbleSmallerMesh2.indexFormat);
                renderPass.drawIndexed(RubbleSmallerMesh2.indexCount);

                renderPass.setVertexBuffer(0, IvyLongMesh1.vertexBuffer);
                renderPass.setIndexBuffer(IvyLongMesh1.indexBuffer, IvyLongMesh1.indexFormat);
                renderPass.drawIndexed(IvyLongMesh1.indexCount);

                renderPass.setVertexBuffer(0, IvyLongMesh2.vertexBuffer);
                renderPass.setIndexBuffer(IvyLongMesh2.indexBuffer, IvyLongMesh2.indexFormat);
                renderPass.drawIndexed(IvyLongMesh2.indexCount);

                renderPass.setVertexBuffer(0, IvyLongMesh3.vertexBuffer);
                renderPass.setIndexBuffer(IvyLongMesh3.indexBuffer, IvyLongMesh3.indexFormat);
                renderPass.drawIndexed(IvyLongMesh3.indexCount);

                renderPass.setVertexBuffer(0, IvyLongMesh4.vertexBuffer);
                renderPass.setIndexBuffer(IvyLongMesh4.indexBuffer, IvyLongMesh4.indexFormat);
                renderPass.drawIndexed(IvyLongMesh4.indexCount);

                renderPass.setVertexBuffer(0, IvyLongMesh5.vertexBuffer);
                renderPass.setIndexBuffer(IvyLongMesh5.indexBuffer, IvyLongMesh5.indexFormat);
                renderPass.drawIndexed(IvyLongMesh5.indexCount);
            }
        });
    } catch (err) {
        console.error("WebGPU Initialization Error:", err);
    }
}

window.addEventListener('DOMContentLoaded', init);