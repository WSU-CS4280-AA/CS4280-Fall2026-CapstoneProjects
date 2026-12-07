// Shared rendering: one pipeline for the whole scene.


// Geometry is a flat list of triangle corners, 12 floats each:
// position(3) normal(3) Kd(3) Ks(1) Ns(1) textureLayer(1)
// An "object" is one vertex buffer + its own model matrix, so it can move.
// Static things (room, table) can share one object; each ball / the cue gets
// its own.

import { identity, invert, transpose } from "@/lib/math/mat4.js";
import { createBuffer } from "@/lib/webgpu.js";
import shaderCode from "./shaders.wgsl?raw";

export const FLOATS_PER_VERTEX = 12;

// Texture layers understood by shaders.wgsl.
export const LAYER = {
  EMISSIVE: -2,
  FLAT: -1,
  CLOTH: 0,
  TABLE_WOOD: 1,
  FLOOR: 2,
  PLASTER: 3,
  BALL: 4, // pool ball: color, stripe and number come from the object (setBallStyle)
};

/** A per-vertex material: Kd color, specular strength, shininess, texture layer. */
export function material(kd, ks, ns, layer = LAYER.FLAT) {
  return [...kd, ks, ns, layer];
}

// Geometry helpers (push triangle corners onto `out`)

/** Quad a-b-c-d (in loop order) as two triangles, one normal for all corners. */
export function quad(out, a, b, c, d, n, mat) {
  for (const p of [a, b, c, a, c, d]) out.push(...p, ...n, ...mat);
}

/** UV sphere around the origin. */
export function sphere(out, radius, mat, lat = 16, lon = 24) {
  const point = (i, j) => {
    const theta = (i / lat) * Math.PI;
    const phi = (j / lon) * 2 * Math.PI;
    return [Math.sin(theta) * Math.sin(phi), Math.cos(theta), Math.sin(theta) * Math.cos(phi)];
  };
  const corner = (n) => out.push(n[0] * radius, n[1] * radius, n[2] * radius, ...n, ...mat);
  for (let i = 0; i < lat; i++) {
    for (let j = 0; j < lon; j++) {
      const p00 = point(i, j);
      const p10 = point(i + 1, j);
      const p01 = point(i, j + 1);
      const p11 = point(i + 1, j + 1);
      for (const n of [p00, p10, p01, p01, p10, p11]) corner(n);
    }
  }
}

// Renderer

/**
 * @param textures { table, room: GPUTextureView (2d-array), ball: GPUTextureView (2d number atlas) }
 * @param repeats  meters per texture repeat for layers 0..3
 */
export function createRenderer(device, format, { textures, repeats }) {
  const sceneData = new Float32Array(32); // mat4 + 4 vec4 = 128 bytes
  const sceneBuffer = device.createBuffer({
    size: sceneData.byteLength,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });

  const sampler = device.createSampler({
    addressModeU: "repeat",
    addressModeV: "repeat",
    magFilter: "linear",
    minFilter: "linear",
    mipmapFilter: "linear",
    maxAnisotropy: 8,
  });

  const arrayTexture = { sampleType: "float", viewDimension: "2d-array" };
  const sceneLayout = device.createBindGroupLayout({
    entries: [
      {
        binding: 0,
        visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
        buffer: { type: "uniform" },
      },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: arrayTexture },
      { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: arrayTexture },
      { binding: 3, visibility: GPUShaderStage.FRAGMENT, sampler: { type: "filtering" } },
      { binding: 4, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "float" } },
    ],
  });
  const objectLayout = device.createBindGroupLayout({
    entries: [
      {
        binding: 0,
        visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
        buffer: { type: "uniform" },
      },
    ],
  });

  const sceneBindGroup = device.createBindGroup({
    layout: sceneLayout,
    entries: [
      { binding: 0, resource: { buffer: sceneBuffer } },
      { binding: 1, resource: textures.table },
      { binding: 2, resource: textures.room },
      { binding: 3, resource: sampler },
      { binding: 4, resource: textures.ball },
    ],
  });

  const shaderModule = device.createShaderModule({ code: shaderCode });
  const pipeline = device.createRenderPipeline({
    layout: device.createPipelineLayout({ bindGroupLayouts: [sceneLayout, objectLayout] }),
    vertex: {
      module: shaderModule,
      entryPoint: "vs_main",
      buffers: [
        {
          arrayStride: FLOATS_PER_VERTEX * 4,
          attributes: [
            { shaderLocation: 0, offset: 0, format: "float32x3" }, // position
            { shaderLocation: 1, offset: 12, format: "float32x3" }, // normal
            { shaderLocation: 2, offset: 24, format: "float32x3" }, // Kd
            { shaderLocation: 3, offset: 36, format: "float32x2" }, // Ks, Ns
            { shaderLocation: 4, offset: 44, format: "float32" }, // texture layer
          ],
        },
      ],
    },
    fragment: { module: shaderModule, entryPoint: "fs_main", targets: [{ format }] },
    // Culling off (as on the table page), so winding order never hides a face.
    primitive: { topology: "triangle-list", cullMode: "none" },
    depthStencil: { format: "depth24plus", depthWriteEnabled: true, depthCompare: "less" },
  });

  return {
    /** Uploads triangle corners; returns an object with setModel(), setBallStyle() and `visible`. */
    createObject(vertices) {
      const data = new Float32Array(vertices);
      // model(16) normalMatrix(16) ballColor(4: rgb + stripe) ballInfo(4: x = number)
      const objectData = new Float32Array(40);
      objectData.set(identity(), 0);
      objectData.set(identity(), 16);
      const uniformBuffer = createBuffer(device, objectData, GPUBufferUsage.UNIFORM);

      return {
        vertexBuffer: createBuffer(device, data, GPUBufferUsage.VERTEX),
        vertexCount: data.length / FLOATS_PER_VERTEX,
        bindGroup: device.createBindGroup({
          layout: objectLayout,
          entries: [{ binding: 0, resource: { buffer: uniformBuffer } }],
        }),
        visible: true,
        // Place the object with a model matrix (see transform.js).
        setModel(model) {
          objectData.set(model, 0);
          objectData.set(transpose(invert(model)), 16);
          device.queue.writeBuffer(uniformBuffer, 0, objectData);
        },
        // Only used by LAYER.BALL vertices. number 0 = no number circle (cue ball).
        setBallStyle({ color, stripe = false, number = 0 }) {
          objectData.set([...color, stripe ? 1 : 0, number, 0, 0, 0], 32);
          device.queue.writeBuffer(uniformBuffer, 0, objectData);
        },
      };
    },

    // Once per frame, before drawAll.
    updateScene({ viewProj, eye, light }) {
      sceneData.set(viewProj, 0);
      sceneData.set([...eye, 0], 16);
      sceneData.set([...light.position, light.intensity], 20);
      sceneData.set([...light.color, light.ambient], 24);
      sceneData.set(repeats, 28);
      device.queue.writeBuffer(sceneBuffer, 0, sceneData);
    },

    drawAll(renderPass, objects) {
      renderPass.setPipeline(pipeline);
      renderPass.setBindGroup(0, sceneBindGroup);
      for (const o of objects) {
        if (!o.visible) continue;
        renderPass.setBindGroup(1, o.bindGroup);
        renderPass.setVertexBuffer(0, o.vertexBuffer);
        renderPass.draw(o.vertexCount);
      }
    },
  };
}
