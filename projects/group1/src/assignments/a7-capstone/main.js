import { initializeWebGPU, animate, createBuffer } from "../../lib/webgpu.js";
import * as mat4 from "./math/mat4.js";
import { OrbitCamera } from "./camera/OrbitCamera.js";
import { buildHextechScene } from "./scene/buildHextechScene.js";
import * as obmt from "@/lib/obj-mtl.js";
import * as mshs from "./scene/meshBuilds.js";
import GUI from "lil-gui";
import {loadTexture, createTextureSampler, createWhiteTexture, createMipmapPipeline} from "./textures.js";
import brickURL from "./textures/grayBrick.jpg?url";
import woodURL from "./textures/wood.jpg?url";
import paperURL from "./textures/paper.jpg?url";
import glassURL from "./textures/glass.jpg?url";
import floorURL from "./textures/floor.jpg?url";
import crateURL from "./textures/crate.jpg?url";
import woodenURL from "./textures/wooden.jpg?url";
import shaderCode from "./shaders.wgsl?raw";

const state = {
  instability: 0,
  bb8: false,
};

// ============================================================================
// 1. HUD TELEMETRY SYNC & LIL-GUI CONTROLS
// Connects the Crystal Instability slider to the top-left Piltover HUD meter.
// ============================================================================

const statusLabel = document.getElementById("status-label");
const instabilityPct = document.getElementById("instability-pct");
const instabilityFill = document.getElementById("instability-fill");

function syncInstabilityHUD(val) {
  const pct = Math.round((val / 10) * 100);
  if (instabilityPct) instabilityPct.textContent = `${pct}%`;

  if (instabilityFill) {
    instabilityFill.style.width = `${pct}%`;
    if (pct < 40) {
      instabilityFill.style.background = "linear-gradient(90deg, #0ac8b9, #38bdf8)";
    } else if (pct < 75) {
      instabilityFill.style.background = "linear-gradient(90deg, #a855f7, #ec4899)";
    } else {
      instabilityFill.style.background = "linear-gradient(90deg, #f97316, #ff3b5c)";
    }
  }

  if (statusLabel) {
    if (pct < 40) {
      statusLabel.textContent = "RESONANCE: STABLE";
      statusLabel.style.color = "#0ac8b9";
    } else if (pct < 75) {
      statusLabel.textContent = "WARNING: FLUCTUATING";
      statusLabel.style.color = "#c084fc";
    } else {
      statusLabel.textContent = "CRITICAL: OVERLOAD";
      statusLabel.style.color = "#ff3b5c";
    }
  }
}

// Initialize HUD at 0% to match state.instability = 0
syncInstabilityHUD(state.instability);

const gui = new GUI({ title: "Controls" });

gui
  .add(state, "instability", 0, 10, 0.1)
  .name("Crystal Instability: ")
  .onChange(syncInstabilityHUD);
gui.add(state, "bb8").name("Helper");

// ----------------build our robot easter egg------------
import bbOBJText from "@/assignments/a7-capstone/bb8.obj?raw";
import bbMTLText from "@/assignments/a7-capstone/bb8.mtl?raw";

const droidParsed = obmt.parseOBJ(bbOBJText);
const droidMTL = obmt.parseMTL(bbMTLText);

function boundingBox(positions) {
  const min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity];
  for (const p of positions)
    p.forEach((v, c) => {             // goes through positions and finds where the triangles end
      min[c] = Math.min(min[c], v);
      max[c] = Math.max(max[c], v);
    });
  return { min, max };
}

function fitToUnitBox(positions, { min, max }) {
  const center = min.map((v, c) => (v + max[c]) / 2);
  const scale = 2 / Math.max(...max.map((v, c) => v - min[c])); // largest extent becomes 2
  return positions.map((p) => p.map((v, c) => (v - center[c]) * scale));
}

const droidBox = boundingBox(droidParsed.positions);
const droidFitted = fitToUnitBox(droidParsed.positions, droidBox);

const droidVerticies = [];

for (const triangle of droidParsed.triangles) {
  for (const corner of triangle.corners) {
    const position = droidFitted[corner.p];   
    const normal = droidParsed.normals[corner.n];
    const material = droidMTL[triangle.material] ?? {
      Kd: [0.8, 0.8, 0.8],
      Ks: [0.0, 0.0, 0.0],
      Ns: 32
    }
    droidVerticies.push(...position, 1, ...normal, 0, ...material.Kd, 1, ...material.Ks, material.Ns);
  }
}

const droidVertexData = new Float32Array(droidVerticies);

// -------------- BB8's track around the table-------------
function cardinalB(tension) {
  const s = (1 - tension) / 2;
  return [
    [0, 1, 0, 0],
    [-s, 0, s, 0],
    [2 * s, s - 3, 3 - 2 * s, -s],
    [-s, 2 - s, s - 2, s],
  ];
}

const wrap = (i, n) => ((i % n) + n) % n; // closed: indices wrap around
const clamp = (i, n) => Math.min(n - 1, Math.max(0, i)); // open: repeat the end points

function gatherCardinal(P, closed) {
  const segments = [];
  const n = P.length,
    idx = closed ? wrap : clamp;    // close the indices of point array
  if (n < 2) return segments;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    segments.push([P[idx(i - 1, n)], P[idx(i, n)], P[idx(i + 1, n)], P[idx(i + 2, n)]]);
  }
  return segments;
}

function pointOnSegment(segment, B, u) {
  const U = [1, u, u * u, u * u * u]; // u, u^2, u^3
  const weights = [0, 1, 2, 3].map((j) =>
    U.reduce((sum, value, i) => sum + value * B[i][j], 0)
  );

  return [0, 1].map((axis) =>
    weights.reduce((sum, weight, i) => sum + weight * segment[i][axis], 0)
  );
}

function arcLengthTable(segments, B, samples = 100) {
  const entries = [];
  let totalLength = 0;
  let previous = null;
  segments.forEach((segment, segmentIndex) => {
    for (let j = segmentIndex === 0 ? 0 : 1; j <= samples; j++) {
      const point = pointOnSegment(segment, B, j / samples);
      if (previous) {
        totalLength += Math.hypot(point[0] - previous[0], point[1] - previous[1]); // find distance between points
      }
      entries.push({ distance: totalLength, point });
      previous = point;
    }
  });
  return { entries, totalLength };
}

function pointAtDistance(table, distance) {
  const { entries, totalLength } = table;
  if (!entries.length || totalLength === 0) return [0, 0]; // empty table
  const target = distance % totalLength;
  let lo = 0;
  let hi = entries.length - 1;

  // find the middle
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (entries[mid].distance < target) lo = mid;
    else hi = mid;
  }
  const a = entries[lo];
  const b = entries[hi];
  const fraction = (target - a.distance) / (b.distance - a.distance || 1);

  return a.point.map((value, i) => value + fraction * (b.point[i] - value));
}



const droidShadeSource = "./droidShaders.wgsl"

// ============================================================================
// 3. SCENE, CAMERA, PIPELINES & RENDER LOOP
// ============================================================================

async function main() {
  const { canvas, device, context, format } = await initializeWebGPU("canvas");
  const camera = new OrbitCamera(canvas);

  const mipmapPipeline = createMipmapPipeline(device);
  const sampler = createTextureSampler(device);

  const brickTexture = await loadTexture(device, brickURL, mipmapPipeline, sampler);
  const woodTexture = await loadTexture(device, woodURL, mipmapPipeline, sampler);
  const paperTexture = await loadTexture(device, paperURL, mipmapPipeline, sampler);
  const glassTexture = await loadTexture(device, glassURL, mipmapPipeline, sampler);
  const floorTexture = await loadTexture(device, floorURL, mipmapPipeline, sampler);
  const crateTexture = await loadTexture(device, crateURL, mipmapPipeline, sampler);
  const woodenTexture = await loadTexture(device, woodenURL, mipmapPipeline, sampler);
  const whiteTexture = createWhiteTexture(device);
  
  const textureSampler = createTextureSampler(device);

  const cubeMesh = mshs.createCube(device); // 32-byte stride (pos + norm + uv)
  const ringMesh = mshs.createRing(device, 1.0, 0.055, 40); // 24-byte stride
  const sphereMesh = mshs.createSphere(device); // 24-byte stride
  const windowMesh = mshs.createWindow(device); // 24-byte stride
  const crystalMesh = mshs.createCrystal(device); // 24-byte stride

  // Plug placeholder meshes into your 4-level SceneNode hierarchy
  const { root, nodes } = buildHextechScene({
    floor: cubeMesh,
    walls: cubeMesh,
    door: cubeMesh,
    window: windowMesh,
    sphere: sphereMesh,
    bb8: cubeMesh,
    workbench: cubeMesh,
    outerRing: ringMesh,
    innerRing: ringMesh,
    crystal: crystalMesh,
  });

  // Preserve the crystal's initial scene-graph position and scale so hover,
  // shake, and pulse animations stay centered inside the rings
  const baseCrystalPos = [...nodes.crystal.position];
  const baseCrystalScale = [...nodes.crystal.scale];


  // Pipeline 1: Textured + Colored 32-byte cube meshes (uses teammate's shaders.wgsl)
  const texturedShader = device.createShaderModule({ code: shaderCode });
  const cubePipeline = device.createRenderPipeline({

    layout: "auto",
    vertex: {
      module: texturedShader,
      entryPoint: "vs_main",

buffers: [
  {
    arrayStride: 32,
    attributes: [
      { shaderLocation: 0, offset: 0, format: "float32x3" },
      { shaderLocation: 1, offset: 12, format: "float32x3" },
      { shaderLocation: 2, offset: 24, format: "float32x2" },
    ],
  },
],

    },
    fragment: {
      module: texturedShader,
      entryPoint: "fs_main",
      targets: [{ format }],
    },
    primitive: { topology: "triangle-list", cullMode: "none" },
    depthStencil: {
      format: "depth24plus",
      depthWriteEnabled: true,
      depthCompare: "less",
    },
  });

  const textureBindGroup = device.createBindGroup({
    layout: cubePipeline.getBindGroupLayout(2),
    entries: [
      { binding: 0, resource: brickTexture.createView() },
      { binding: 1, resource: textureSampler },
    ],
  });

  const textureCrateBindGroup = device.createBindGroup({
    layout: cubePipeline.getBindGroupLayout(2),
    entries: [
      { binding: 0, resource: crateTexture.createView() },
      { binding: 1, resource: textureSampler },
    ],
  });

    const textureWoodenBindGroup = device.createBindGroup({
    layout: cubePipeline.getBindGroupLayout(2),
    entries: [
      { binding: 0, resource: woodenTexture.createView() },
      { binding: 1, resource: textureSampler },
    ],
  });

const whiteBindGroup = device.createBindGroup({
    layout: cubePipeline.getBindGroupLayout(2),
    entries: [
        {binding: 0, resource: whiteTexture.createView()},
        {binding: 1, resource: textureSampler}
    ]
});

  const textureWoodBindGroup = device.createBindGroup({
    layout: cubePipeline.getBindGroupLayout(2),
    entries: [
      { binding: 0, resource: woodTexture.createView() },
      { binding: 1, resource: textureSampler },
    ],
  });

    const texturePaperBindGroup = device.createBindGroup({
    layout: cubePipeline.getBindGroupLayout(2),
    entries: [
      { binding: 0, resource: paperTexture.createView() },
      { binding: 1, resource: textureSampler },
    ],
  });
  
      const textureGlassBindGroup = device.createBindGroup({
    layout: cubePipeline.getBindGroupLayout(2),
    entries: [
      { binding: 0, resource: glassTexture.createView() },
      { binding: 1, resource: textureSampler },
    ],
  });

      const textureFloorBindGroup = device.createBindGroup({
    layout: cubePipeline.getBindGroupLayout(2),
    entries: [
      { binding: 0, resource: floorTexture.createView() },
      { binding: 1, resource: textureSampler },
    ],
  });

  // Pipeline 3: BB-8 48-byte OBJ vertex buffer
  const droidshaderResponse = await fetch(new URL(droidShadeSource, import.meta.url));
  if (!droidshaderResponse.ok) {
    throw new Error(`Failed to load ${droidShadeSource}: ${droidshaderResponse.status}`);
  }
  const droidshaderCode = await droidshaderResponse.text();
  
  const droidShader = device.createShaderModule({ code: droidshaderCode });
  const bb8Pipeline = device.createRenderPipeline({
    layout: "auto",
    vertex: {
      module: droidShader,
      entryPoint: "vs_main",
      buffers: [
        {
          arrayStride: 64,
          attributes: [
            { shaderLocation: 0, offset: 0, format: "float32x3" },  // position
            { shaderLocation: 1, offset: 16, format: "float32x3" }, // normal
            { shaderLocation: 2, offset: 32, format: "float32x4"},  // color
            { shaderLocation: 3, offset: 48, format: "float32x4" }, // light
          ],
        },
      ],
    },
    fragment: {
      module: droidShader,
      entryPoint: "fs_main",
      targets: [{ format }],
    },
    primitive: { topology: "triangle-list", cullMode: "none" },
    depthStencil: {
      format: "depth24plus",
      depthWriteEnabled: true,
      depthCompare: "less",
    },
  });

  // Frame uniform buffer (viewProj + crystal light position = 80 bytes)
  const frameBuffer = createBuffer(device, new Float32Array(20), GPUBufferUsage.UNIFORM);
  const cubeFrameBG = device.createBindGroup({
    layout: cubePipeline.getBindGroupLayout(0),
    entries: [{ binding: 0, resource: { buffer: frameBuffer } }],
  });

  const bb8FrameBG = device.createBindGroup({
    layout: bb8Pipeline.getBindGroupLayout(0),
    entries: [{ binding: 0, resource: { buffer: frameBuffer } }],
  });

  const droidBuffer = createBuffer(device, droidVertexData, GPUBufferUsage.VERTEX);

  // Create one per-node uniform buffer + bind groups (model + normalMat + color = 144 bytes)
  const nodeUniforms = new Map();
  root.traverse((node) => {
    if (!node.mesh) return;

    const buffer = createBuffer(device, new Float32Array(40), GPUBufferUsage.UNIFORM);
    const cubeBG = device.createBindGroup({
      layout: cubePipeline.getBindGroupLayout(1),
      entries: [{ binding: 0, resource: { buffer } }],
    });
 
    const bb8BG = device.createBindGroup({
      layout: bb8Pipeline.getBindGroupLayout(1),
      entries: [{ binding: 0, resource: { buffer } }],
    });
    nodeUniforms.set(node, { buffer, cubeBG, bb8BG, data: new Float32Array(40) });
  });

  let travelDistance = 0;

  animate({
    canvas,
    device,
    context,
    fpsElementId: "fps",
    clearColor: { r: 0.04, g: 0.06, b: 0.1, a: 1.0 },
    onFrame({ renderPass, dt, aspect, time }) {
      // Normalize instability slider [0..10] -> [0..1]
      const k = state.instability / 10;
      const ringSpeed = 1.0 + k * 4.5;
      const ringWobble = 0.35 + k * 0.55;

      // Animate 4-level hierarchy: moving OuterRing automatically carries MiddleRing & InnerRing
      nodes.outerRing.rotation[0] += 0.55 * ringSpeed * dt;
      nodes.outerRing.rotation[2] = Math.sin(time * (0.7 + k * 5.0)) * ringWobble;
      nodes.middleRing.rotation[1] -= 1.5 * ringSpeed * dt;
      nodes.middleRing.rotation[2] = Math.sin(time * (0.5 + k * 6.0)) * ringWobble;
      nodes.innerRing.rotation[1] += 1.15 * ringSpeed * dt;
      nodes.innerRing.rotation[0] = Math.cos(time * (1.2 + k * 7.0)) * (k * 0.6);

      // Crystal destabilization: calm hover at 0 -> violent positional & rotational shake at 10
      const baseHoverY = baseCrystalPos[1] + Math.sin(time * 2.5) * 0.05;
      if (state.instability > 0) {
        const shakePos = k * k * 0.08;
        const shakeRot = k * 0.45;

        nodes.crystal.position[0] = baseCrystalPos[0] + (Math.random() - 0.5) * shakePos;
        nodes.crystal.position[1] = baseHoverY + (Math.random() - 0.5) * shakePos;
        nodes.crystal.position[2] = baseCrystalPos[2] + (Math.random() - 0.5) * shakePos;

        nodes.crystal.rotation[2] =
          Math.cos(time * (22 + k * 38)) * shakeRot + (Math.random() - 0.5) * shakeRot * 0.5;
        nodes.crystal.rotation[1] += (1.2 + k * 8.0) * dt;
        nodes.crystal.rotation[0] =
          Math.sin(time * (18 + k * 35)) * shakeRot + (Math.random() - 0.5) * shakeRot * 0.5;
      } else {
        nodes.crystal.position = [baseCrystalPos[0], baseHoverY, baseCrystalPos[2]];
        nodes.crystal.rotation = [0, Math.PI, 0]; // 180° Y-flip so the glowing side faces front
      }

      // Pulse crystal scale & shift color: Hextech Cyan -> Arcane Violet -> Overload Red
      const pulse = 1.0 + Math.sin(time * (3.0 + k * 24.0)) * (0.03 + k * 0.16);
      nodes.crystal.scale = [
        baseCrystalScale[0] * pulse,
        baseCrystalScale[1] * pulse,
        baseCrystalScale[2] * pulse,
      ];

      if (nodes.crystal.material) {
        nodes.crystal.material.color =
          k < 0.5
            ? [0.04 + k * 1.2, 0.85 - k * 1.1, 0.82 + k * 0.25]
            : [0.64 + (k - 0.5) * 0.72, 0.30 - (k - 0.5) * 0.4, 0.95 - (k - 0.5) * 1.5];
      }

      // BB-8 spline patrol around the workbench when toggled
      if (state.bb8) {
        const spline = {
          basis: () => cardinalB(0.05),
          gather: gatherCardinal,
        };
        const B = spline.basis();
        const P = [
          [-4.3, -3.5],
          [-6, 0],
          [-4.3, 1.5],
          [-2, 1.5],
          [0, 1],
          [2, 1.5],
          [4.3, 1.5],
          [6, 0],
          [4.3, -3.5],
          [2, -4],
          [0, -5],
          [-2, -4.5],
        ];

        const segments = spline.gather(P, true).slice(0, 64);

        const travelTable = arcLengthTable(segments, B);
        travelDistance = (travelDistance + 2 * dt) % travelTable.totalLength;
        const droidAnchor = pointAtDistance(travelTable, travelDistance);

        const pointAhead = pointAtDistance(travelTable, travelDistance + 0.01);
        const droidAngle =
          -Math.atan2(pointAhead[1] - droidAnchor[1], pointAhead[0] - droidAnchor[0]) + 1.5;

        nodes.bb8EasterEgg.position[0] = droidAnchor[0]; // X
        nodes.bb8EasterEgg.position[2] = droidAnchor[1]; // Z
        nodes.bb8EasterEgg.rotation[1] = droidAngle;
      } else {
        travelDistance = 0;
      }

      // Recursively compute worldMatrix and normalMatrix from LabRoot down
      root.updateWorldMatrix();

      const viewProj = mat4.multiply(camera.getProjectionMatrix(aspect), camera.getViewMatrix());
      const crystalPos = nodes.crystal.worldMatrix.slice(12, 15);

      const frameData = new Float32Array(20);
      frameData.set(viewProj, 0);
      frameData.set([crystalPos[0], crystalPos[1], crystalPos[2], 1.0], 16);
      device.queue.writeBuffer(frameBuffer, 0, frameData);

      root.traverse((node) => {
    if (!node.mesh) return;

    const entry = nodeUniforms.get(node);
    const rgb = node.material?.color ?? [0.8, 0.8, 0.8];

    entry.data.set(node.worldMatrix, 0);
    entry.data.set(node.normalMatrix, 16);
    entry.data.set([rgb[0], rgb[1], rgb[2], 1.0], 32);

    let tiling = [1, 1];

if (
    node === nodes.labWalls ||
    node === nodes.labWallLeft ||
    node === nodes.labWallRight ||
    node === nodes.labWallBack ||
    node === nodes.labFloor
) {
    tiling = [4, 4];
}

let emission = 0.0;

if (node === nodes.diamondWindow) {
    emission = 1.0;
}

entry.data.set([
    tiling[0],
    tiling[1],
    emission,
    0
], 36);


    device.queue.writeBuffer(entry.buffer, 0, entry.data);

    if (node === nodes.bb8EasterEgg) {
        if (state.bb8) {
            renderPass.setPipeline(bb8Pipeline);
            renderPass.setBindGroup(0, bb8FrameBG);
            renderPass.setBindGroup(1, entry.bb8BG);

            renderPass.setVertexBuffer(0, droidBuffer);
            renderPass.draw(droidVertexData.length / 16);
        }
    } else {
        renderPass.setPipeline(cubePipeline);
        renderPass.setBindGroup(0, cubeFrameBG);
        renderPass.setBindGroup(1, entry.cubeBG);

        if (
            node === nodes.labWalls ||
            node === nodes.labWallLeft ||
            node === nodes.labWallRight ||
            node === nodes.labWallBack
        ) {
            renderPass.setBindGroup(2, textureBindGroup);
        } else if (node === nodes.workbench || node === nodes.workbenchL || node === nodes.workbenchR)
        {
          renderPass.setBindGroup(2, textureWoodBindGroup);
        }
        // else if (node === nodes.paper1 ||
        //          node === nodes.paper2 || 
        //          node === nodes.paperStack  )
        // {
        //   renderPass.setBindGroup(2, texturePaperBindGroup);
        // }

        else if (node === nodes.diamondWindow)
        {
          renderPass.setBindGroup(2, textureGlassBindGroup);
        }

        else if (node === nodes.labFloor)
        {
          renderPass.setBindGroup(2, textureFloorBindGroup);
        }

        else if (node === nodes.box1 || node === nodes.box2 )
        {
          renderPass.setBindGroup(2, textureCrateBindGroup);
        }

        else if (node === nodes.dresser || node === nodes.dresLeft || node === nodes.dresRight || node === nodes.dresLeft || node === nodes.drawtop || node === nodes.drawbot
           || node === nodes.door || node === nodes.door2
        )
        {
          renderPass.setBindGroup(2, textureWoodenBindGroup);
        }
        
        else {
            renderPass.setBindGroup(2, whiteBindGroup);
        }

        node.mesh.draw(renderPass);
    }
});

    },
  });
}

main().catch(console.error);





