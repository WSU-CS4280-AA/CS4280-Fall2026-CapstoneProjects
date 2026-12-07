
export async function loadTexture(device, url, mipmapPipeline, sampler) {
// load the image file and decode into pixel data
    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(`Failed to load texture: ${url}`);
    }

    const blob = await response.blob();
    const image = await createImageBitmap(blob);

    const mipLevelCount = Math.floor(Math.log2(Math.max(image.width, image.height)) + 1);

// allocate the GPU texture 
    const texture = device.createTexture({
    size: [image.width, image.height, 1],
    format: "rgba8unorm-srgb",
    mipLevelCount: mipLevelCount,
    usage:
        GPUTextureUsage.TEXTURE_BINDING |
        GPUTextureUsage.COPY_DST |
        GPUTextureUsage.RENDER_ATTACHMENT,


    
});

// copy the image to the GPU
device.queue.copyExternalImageToTexture(
    { source: image },
    { texture: texture },
    [image.width, image.height]
);

image.close();

generateMipmaps(device, texture, mipLevelCount, mipmapPipeline, sampler);

return texture;

}


export function createTextureSampler(device) {
    return device.createSampler({
        magFilter: "linear",
        minFilter: "linear",
        mipmapFilter: "linear",
        addressModeU: "repeat",
        addressModeV: "repeat"
       
    });
}

export function createWhiteTexture(device) {
    const texture = device.createTexture({
        size: [1, 1, 1],
        format: "rgba8unorm-srgb",
        usage: GPUTextureUsage.TEXTURE_BINDING |
               GPUTextureUsage.COPY_DST
    });

    device.queue.writeTexture(
        { texture },
        new Uint8Array([255, 255, 255, 255]),
        { bytesPerRow: 4 },
        [1, 1, 1]
    );

    return texture;
}


export function createMipmapPipeline(device) {
    const shaderModule = device.createShaderModule({
        code: /* wgsl */ `

        struct VertexOut {
            @builtin(position) pos: vec4<f32>,
            @location(0) uv: vec2<f32>,
        };

        @vertex
        fn vs_main(
            @builtin(vertex_index) index: u32
        ) -> VertexOut {

            var positions = array<vec2<f32>, 3>(
                vec2<f32>(-1.0, -1.0),
                vec2<f32>( 3.0, -1.0),
                vec2<f32>(-1.0,  3.0)
            );

            let p = positions[index];

            var out: VertexOut;
            out.pos = vec4<f32>(p, 0.0, 1.0);

            out.uv = vec2<f32>(
                (p.x + 1.0) / 2.0,
                (1.0 - p.y) / 2.0
            );

            return out;
        }

        @group(0) @binding(0) var sourceTexture: texture_2d<f32>;
        @group(0) @binding(1) var sourceSampler: sampler;

        @fragment
        fn fs_main(in: VertexOut) -> @location(0) vec4<f32> {
            return textureSampleLevel(
                sourceTexture,
                sourceSampler,
                in.uv,
                0.0
            );
        }
        `
    });

    const mipmapPipeline = device.createRenderPipeline({
        layout: "auto",

        vertex: {
            module: shaderModule,
            entryPoint: "vs_main",
        },

        fragment: {
            module: shaderModule,
            entryPoint: "fs_main",
            targets: [{
                format: "rgba8unorm-srgb"
            }],
        },

        primitive: {
            topology: "triangle-list",
        },
    });

    return mipmapPipeline;
}




export function generateMipmaps(device, texture, mipLevelCount, mipmapPipeline, sampler) {

    // Create command encoder ONCE
    const encoder = device.createCommandEncoder();

    // Get bind group layout ONCE
    const bindGroupLayout = mipmapPipeline.getBindGroupLayout(0);

    // Start at level 1 because level 0 is our original image
    for (let level = 1; level < mipLevelCount; level++) {

        // Source: previous mipmap level
        const sourceView = texture.createView({
            baseMipLevel: level - 1,
            mipLevelCount: 1,
        });

        // Destination: current mipmap level
        const destinationView = texture.createView({
            baseMipLevel: level,
            mipLevelCount: 1,
        });

        // Connect the source texture and sampler to the shader
        const bindGroup = device.createBindGroup({
            layout: bindGroupLayout,
            entries: [
                {
                    binding: 0,
                    resource: sourceView,
                },
                {
                    binding: 1,
                    resource: sampler,
                },
            ],
        });

        // Create a new render pass for this mipmap level
        const renderPass = encoder.beginRenderPass({
            colorAttachments: [{
                view: destinationView,
                loadOp: "clear",
                storeOp: "store",
            }],
        });

        // Execute the rendering instructions
        renderPass.setPipeline(mipmapPipeline);
        renderPass.setBindGroup(0, bindGroup);

        // Draw our fullscreen triangle (3 vertices)
        renderPass.draw(3);

        // Finish this mipmap level
        renderPass.end();
    }

    // Submit all mipmap generation commands
    device.queue.submit([encoder.finish()]);
}

