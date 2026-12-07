import GUI from "lil-gui";
import {
    initializeWebGPU,
    animate,
    OrbitController
} from "../../lib/webgpu.js";
import * as mat4 from "../../lib/math/mat4.js";
import {
    rotateY,
    perspective,
    lookAt
} from "../../lib/math/transforms.js";
import { createScene, createMaterialBuffer } from "./scene.js";
import shaderCode from "./shaders.wgsl?raw";
import * as Aid from "./aid.js";
import * as Texture from "./texture.js";

// --------------------------------------------------
// GPU resources for scene objects
// --------------------------------------------------
function createDrawableResources(device, bindGroupLayout, root, sampler, planetTextures, eyeBuffer, materialBuffer) {
    const drawables = [];

    const textureView = planetTextures.createView({
        dimension: "2d-array"
    });
  
    function visit(node) {
        if (node.mesh) {
            const uniformBuffer = device.createBuffer({
                label: "uniforms-" + node.name,
                size: 160,
                usage: GPUBufferUsage.UNIFORM |
                       GPUBufferUsage.COPY_DST
            });

            const bindGroup = device.createBindGroup({
              layout: bindGroupLayout,
              entries: [
                {
                    binding: 0,
                    resource: { buffer: uniformBuffer }
                },
                {
                    binding: 1,
                    resource: { buffer: eyeBuffer }
                },
                {
                  binding: 2,
                  resource: sampler,
                },
                {
                  binding: 3,
                  resource: textureView
                },
                {
                  binding: 4,
                  resource: { buffer: materialBuffer }
                }
              ]
            });

            drawables.push({
                node,
                uniformBuffer,
                bindGroup
            });
        }

        for (const child of node.children) {
            visit(child);
        }
    }

    visit(root);

    return drawables;
}

// --------------------------------------------------
// Main
// --------------------------------------------------

const gui = new GUI();

async function main() {
    try {
        const { canvas, device, context, format } = await initializeWebGPU("myCanvas");

        const { planetTextures } = await Texture.createTextures(device);

        const sampler = device.createSampler({
            addressModeU: "repeat",
            magFilter: "linear",
            minFilter: "linear",
            mipmapFilter: "linear",
            maxAnisotropy: 16,
        });


        let controller = new OrbitController(canvas, { distance: 3.5, rotX: 0.35, rotY: 0.45 });

        const shader = device.createShaderModule({
            code: shaderCode
        });

        const bindGroupLayout = device.createBindGroupLayout({
            entries: [
                // 0: MVP Matrix and Model Matrix and Color
                // 1: Eye position for shading
                {binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: {type: "uniform"}},
                {binding: 1, visibility: GPUShaderStage.FRAGMENT, buffer: {type: "uniform"}},
                {binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: {type: "filtering"}},
                {binding: 3, visibility: GPUShaderStage.FRAGMENT, texture: {sampleType: "float", viewDimension: "2d-array"}},
                {binding: 4, visibility: GPUShaderStage.FRAGMENT, buffer: {type: "read-only-storage"}}
            ]
        })
        
        const eyeBuffer = device.createBuffer({
            label: "eye-position",
            size: 16,
            usage: GPUBufferUsage.UNIFORM |
                   GPUBufferUsage.COPY_DST
        });

        const materialBuffer = createMaterialBuffer(device);

        const pipelineLayout = device.createPipelineLayout({bindGroupLayouts: [bindGroupLayout]})

        const pipeline = device.createRenderPipeline({
            layout: pipelineLayout,

            vertex: {
                module: shader,
                entryPoint: "vs",
                buffers: [{
                    arrayStride: 36,
                    attributes: [
                        {
                            shaderLocation: 0,
                            offset: 0,
                            format: "float32x3"
                        },
                        {
                            shaderLocation: 1,
                            offset: 12,
                            format: "float32x3"
                        },
                        {
                            shaderLocation: 2,
                            offset: 24,
                            format: "float32x2"
                        },
                        {
                            shaderLocation: 3,
                            offset: 32,
                            format: "float32"
                        }
                    ]
                }
            ]},

            fragment: {
                module: shader,
                entryPoint: "fs",
                targets: [{ format }]
            },

            primitive: {
                topology: "triangle-list"
            },

            depthStencil: {
                format: "depth24plus",
                depthWriteEnabled: true,
                depthCompare: "less"
            }
        });

        const heightTexture = Texture.buildHeightMap(device);
        const heightMap = await Texture.readHeightMap(device, heightTexture, 1024, 512);

        // Create scene hierarchy.
        const {
            root,
            planetRotation,
            planet,
            planetOrbit,
            moonOrbits,
            orbiterOrbits
        } = createScene(device, heightMap);

        // Create uniforms and bind groups for each object.
        const drawables = createDrawableResources(
            device,
            bindGroupLayout,
            root,
            sampler,
            planetTextures,
            eyeBuffer,
            materialBuffer
        );

        // I'm just going to leave this for a bit just in case you need to test something
        /*
        // Camera floating in space.
        const eye = [0, 8, 24];
        const target = [0, 0, 0];
        const up = [0, 1, 0];
        const view = lookAt(eye, target, up);
        */

        // Animation settings.
        let time = 0;
        const settings = {
            timeSpeed: 1
        };

        gui.add(settings, "timeSpeed", 0, 5, 0.1);

        // Render loop.
        animate({
            canvas,
            device,
            context,

            onFrame: ({ renderPass, dt, aspect }) => {
                // Advance time once per frame.
                time += dt * settings.timeSpeed;

                // Rotate each orbital pivot.
                planetOrbit.localMatrix = rotateY(time * 0.2);
                planetRotation.localMatrix = rotateY(time * 0.03);
                for (const { orbit, speed, phase, tilt } of moonOrbits) {
                    orbit.localMatrix = mat4.multiply(
                        tilt,
                        rotateY(time * speed + phase)
                    );
                }
                for (const { orbit, speed, phase, tilt } of orbiterOrbits) {
                    orbit.localMatrix = mat4.multiply(
                        tilt,
                        rotateY(time * speed + phase)
                    );
                }

                // Calculate world transformations.
                root.updateWorldMatrix();

                // Calculate camera matrices.
                const projection = perspective(
                    Math.PI / 4,
                    aspect,
                    0.001,
                    120
                );

                // Creates the view matrix.
                const pMatrix = planet.worldMatrix;
                let view = Aid.getView([0, 0, 0], controller, dt, heightMap);
                const inverseMatrix = mat4.invert(pMatrix);
                const viewMatrix = mat4.multiply(lookAt(view.eye, view.target, view.up), inverseMatrix);
                const viewProjection = mat4.multiply(projection, viewMatrix);

                const eyeWorld = mat4.transformPoint(pMatrix, view.eye);
                device.queue.writeBuffer(
                    eyeBuffer,
                    0,
                    new Float32Array(eyeWorld.slice(0, 3))
                );

                renderPass.setPipeline(pipeline);

                

                // Draw every object.
                for (const drawable of drawables) {
                    const { node, uniformBuffer, bindGroup } = drawable;

                    const model = node.worldMatrix;
                    const mvp = mat4.multiply(viewProjection, model);

                    // 16 floats for MVP, 16 for model, 4 for color.
                    const uniforms = new Float32Array(40);
                    const u32 = new Uint32Array(uniforms.buffer);

                    /**
                     * UNIFORMS MATRIX LAYOUT
                     * 4x4 matrix<f32> : MVP Matrix
                     * 4x4 matrix<f32> : Model Matrix
                     * f32 : color
                     */
                    uniforms.set(mvp, 0);
                    uniforms.set(model, 16);
                    uniforms.set(node.material, 32);
                    u32[36] = node.textureIndex ?? 0xffffffff;
                  
                    device.queue.writeBuffer(
                      uniformBuffer,
                      0,
                      uniforms
                    );

                    renderPass.setBindGroup(0, bindGroup);
                    node.mesh.draw(renderPass);
                }
            }
        });

    } catch (err) {
        console.error("WebGPU Initialization Error:", err);
    }
}

main();
