const textureWidth = 4096;
const textureHeight = 2048;

export async function readHeightMap(device, texture, width, height) {
  const unpaddedBytesPerRow = width * 4;

  const align = 256;
  const paddedBytesPerRow = Math.ceil(unpaddedBytesPerRow / align) * align;
  const bufferSize = paddedBytesPerRow * height;

  const stagingBuffer = device.createBuffer({
    size: bufferSize,
    usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
  });

  const commandEncoder = device.createCommandEncoder();
  commandEncoder.copyTextureToBuffer(
    { texture },
    { buffer: stagingBuffer, bytesPerRow: paddedBytesPerRow },
    { width, height, depthOrArrayLayers: 1 }
  );
  device.queue.submit([commandEncoder.finish()]);

  await stagingBuffer.mapAsync(GPUMapMode.READ);
  const mappedRange = stagingBuffer.getMappedRange();
  const paddedFloats = new Float32Array(mappedRange);

  const floatsPerPaddedRow = paddedBytesPerRow / 4;
  const heights = new Float32Array(width * height);

  for (let row = 0; row < height; row++) {
    const srcOffset = row * floatsPerPaddedRow;
    const dstOffset = row * width;
    heights.set(
      paddedFloats.subarray(srcOffset, srcOffset + width),
      dstOffset
    );
  }

  stagingBuffer.unmap();
  stagingBuffer.destroy();

  return heights;
}


const noiseCode = `
fn fade(t: f32) -> f32 {
  return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
}

fn hash3( ix: i32, iy: i32, iz: i32, seed: u32) -> f32 {
  var h: u32 =
    u32(ix) * 374761393u +
    u32(iy) * 668265263u +
    u32(iz) * 2147483647u +
    seed * 1274126177u;

  h = (h ^ (h >> 13u)) * 1274126177u;
  h = h ^ (h >> 16u);

  return f32(h) / 4294967296.0;
}

fn cornerValue( ix: i32, iy: i32, iz: i32, dx: f32, dy: f32, dz: f32, seed: u32) -> f32 {

  let hx = hash3(ix, iy, iz, seed) * 2.0 - 1.0;
  let hy = hash3(ix, iy, iz, seed + 101u) * 2.0 - 1.0;
  let hz = hash3(ix, iy, iz, seed + 202u) * 2.0 - 1.0;

  let gradient = vec3f(hx, hy, hz);
  let len = length(gradient);

  if (len == 0.0) { return 0.0; }

  let g = gradient / len;
  return dot( g, vec3f(dx, dy, dz) );
}

fn perlin3D( x: f32, y: f32, z: f32, seed: u32 ) -> f32 {

  let x0 = i32(floor(x));
  let y0 = i32(floor(y));
  let z0 = i32(floor(z));

  let fx = x - floor(x);
  let fy = y - floor(y);
  let fz = z - floor(z);

  let u = fade(fx);
  let v = fade(fy);
  let w = fade(fz);

  let x00 = mix(
    cornerValue(x0, y0, z0, fx, fy, fz, seed),
    cornerValue(x0 + 1, y0, z0, fx - 1.0, fy, fz, seed),
    u
  );

  let x10 = mix(
    cornerValue(x0, y0 + 1, z0, fx, fy - 1.0, fz, seed),
    cornerValue(x0 + 1, y0 + 1, z0, fx - 1.0, fy - 1.0, fz, seed),
    u
  );

  let x01 = mix(
    cornerValue(x0, y0, z0 + 1, fx, fy, fz - 1.0, seed),
    cornerValue(x0 + 1, y0, z0 + 1, fx - 1.0, fy, fz - 1.0, seed),
    u
  );

  let x11 = mix(
    cornerValue(x0, y0 + 1, z0 + 1, fx, fy - 1.0, fz - 1.0, seed),
    cornerValue(x0 + 1, y0 + 1, z0 + 1, fx - 1.0, fy - 1.0, fz - 1.0, seed),
    u
  );

  let y0Interp = mix(x00, x10, v);
  let y1Interp = mix(x01, x11, v);

  return mix(y0Interp, y1Interp, w);
}



const planetRadius = 0.1;

fn radius(nx: f32, ny: f32, nz: f32) -> f32 {
  let s1 = 2.0;
  let inter = perlin3D(nx * s1, ny * s1, nz * s1, 42u);
  let s2 = 5.0;
  let inter2 = perlin3D(nx * s2, ny * s2, nz * s2, 42u);

  let inter3 = perlin3D(nx * s2, ny * s2, nz * s2, 10u);
  let R = (10 + (inter) * 3 + inter2 * 0.01 + inter3 * inter3 * 4.0) * planetRadius;

  return R;
}
`

let heightMapCode = `
@group(0) @binding(0)
var heightTex : texture_storage_2d<r32float, write>;

@compute @workgroup_size(8, 8)
fn main(
  @builtin(global_invocation_id) id : vec3<u32>
) {

  let size = textureDimensions(heightTex);

  if (id.x >= size.x || id.y >= size.y) { return; }

  let width = f32(size.x);
  let height = f32(size.y);

  let theta = (f32(id.y) / height) * 3.14159265359;
  let phi = (f32(id.x) / width) * 6.28318530718;

  let x = sin(theta) * cos(phi);
  let y = cos(theta);
  let z = sin(theta) * sin(phi);



  let h = radius(x, y, z);

  textureStore( heightTex, vec2i(id.xy), vec4f(h) );
}
`

const mainPlanetCode = `

const MINI : f32 = 0.83611976;
const MAXI : f32 = 1.2089175;

const BLENDING_RANGE : f32 = 0.08;

const COLOR0 : vec3f = vec3f( 255.0 / 255.0, 251.0 / 255.0, 198.0 / 255.0 );
const COLOR1 : vec3f = vec3f(255.0 / 255.0, 199.0 / 255.0, 137.0 / 255.0 );
const COLOR2 : vec3f = vec3f( 184.0 / 255.0, 149.0 / 255.0, 119.0 / 255.0 );

const CUTOFF0 : f32 = 0.33;
const CUTOFF1 : f32 = 0.66;


const cutoffs = array<f32, 2> (0.33,0.66);

const colors = array<vec3f, 3>(
  vec3f(255.0 / 255.0, 251.0 / 255.0, 198.0 / 255.0),
  vec3f(255.0 / 255.0, 199.0 / 255.0, 137.0 / 255.0),
  vec3f(184.0 / 255.0, 149.0 / 255.0, 119.0 / 255.0)
);





fn getColor(r: f32) -> vec3f {

  for (var i = 0; i < 3; i ++) {
    if (i == 2) { return colors[2]; }
    if (r < cutoffs[i]) {
      let dist = cutoffs[i] - r;

      if (dist < BLENDING_RANGE) {
        return mix(colors[i+1], colors[i], dist / BLENDING_RANGE);
      }
      return colors[i];
    }
  }

  return colors[2];
}





@group(0) @binding(0)
var outputTex : texture_storage_2d<rgba8unorm, write>;

@compute @workgroup_size(8, 8)
fn main(
  @builtin(global_invocation_id) id : vec3<u32>
) {

  let size = textureDimensions(outputTex);

  if (id.x >= size.x || id.y >= size.y) { return; }

  let width = f32(size.x);
  let height = f32(size.y);

  let theta = (f32(id.y) / height) * 3.14159265359;
  let phi = (f32(id.x) / width) * 6.28318530718;

  let x = sin(theta) * cos(phi);
  let y = cos(theta);
  let z = sin(theta) * sin(phi);

  var r = 0.5 + (radius(x, y, z) - (MINI + MAXI) * 0.5) / (MAXI - MINI);

  //r += perlin3D( x * 10.0, y * 10.0, z * 10.0, 42u ) * 0.5;

  var inc = perlin3D( x * 10.0, y * 10.0, z * 10.0, 42u ) * 60.0;
  inc += perlin3D( x * 30.0, y * 30.0, z * 30.0, 42u ) * 40.0;
  inc += perlin3D( x * 100.0, y * 100.0, z * 100.0, 42u ) * 20.0;
  inc = 1.0 + inc * 0.002;
  
  let baseColor = getColor(r);

  let finalColor = clamp( baseColor * inc, vec3f(0.0), vec3f(1.0) );

  radius(0,1,0);      // north pole
  radius(0,-1,0);     // south pole
  radius(1,0,0);
  radius(-1,0,0);

  textureStore( outputTex, vec2i(id.xy), vec4f(finalColor, 1.0) );
  //let h = radius(x, y, z);

  //let normalized =
  //    (h - MINI) /
  //    (MAXI - MINI);

  //textureStore(
  //    outputTex,
  //    vec2i(id.xy),
  //    vec4f(normalized, normalized, normalized, 1.0)
  //);
}
`



export function buildHeightMap(device) {
  const heightTexture = device.createTexture({
    size: [1024, 512],
    format: "r32float",
    usage:
      GPUTextureUsage.STORAGE_BINDING |
      GPUTextureUsage.TEXTURE_BINDING |
      GPUTextureUsage.COPY_SRC,
  });

  const shaderCode = noiseCode + heightMapCode;

  const commandEncoder = device.createCommandEncoder();
  const pass = commandEncoder.beginComputePass();

  const shaderModule = device.createShaderModule({ code: shaderCode });
  const computePipeline = device.createComputePipeline({
    layout: "auto",
    compute: {
      module: shaderModule,
      entryPoint: "main",
    },
  });
  const textureView = heightTexture.createView();
  pass.setPipeline(computePipeline);
  const bindGroup = device.createBindGroup({
    layout: computePipeline.getBindGroupLayout(0),
    entries: [
      {
        binding: 0,
        resource: textureView,
      },
    ],
  });
  pass.setBindGroup(0, bindGroup);

  pass.dispatchWorkgroups(
    Math.ceil(1024 / 8),
    Math.ceil(512 / 8)
  );

  pass.end();

  device.queue.submit([
    commandEncoder.finish()
  ]);

  return heightTexture;
}


function createCanvas(device, texture, textureWidth, textureHeight) {
  const canvas = document.createElement("canvas");

  canvas.width = textureWidth;
  canvas.height = textureHeight;

  const context = canvas.getContext("webgpu");

  const format = navigator.gpu.getPreferredCanvasFormat();

  context.configure({
    device,
    format,
  });

  const renderShaderCode = `
    struct VSOut {
      @builtin(position) position : vec4f,
      @location(0) uv : vec2f,
    };

    @vertex
    fn vs(
      @builtin(vertex_index) vertexIndex : u32
    ) -> VSOut {

      var positions = array<vec2f, 6>(
        vec2f(-1.0, -1.0),
        vec2f( 1.0, -1.0),
        vec2f(-1.0,  1.0),

        vec2f(-1.0,  1.0),
        vec2f( 1.0, -1.0),
        vec2f( 1.0,  1.0)
      );

      var out : VSOut;

      let p = positions[vertexIndex];

      out.position = vec4f(p, 0.0, 1.0);
      out.uv = p * 0.5 + 0.5;

      return out;
    }

    @group(0) @binding(0)
    var tex : texture_2d<f32>;

    @group(0) @binding(1)
    var samp : sampler;

    @fragment
    fn fs(
      @location(0) uv : vec2f
    ) -> @location(0) vec4f {

      return textureSample(tex, samp, uv);
    }
  `;

  const shaderModule = device.createShaderModule({
    code: renderShaderCode,
  });

  const renderPipeline = device.createRenderPipeline({
    layout: "auto",

    vertex: {
      module: shaderModule,
      entryPoint: "vs",
    },

    fragment: {
      module: shaderModule,
      entryPoint: "fs",
      targets: [{
        format,
      }],
    },

    primitive: {
      topology: "triangle-list",
    },
  });

  const sampler = device.createSampler({
    magFilter: "linear",
    minFilter: "linear",
    mipmapFilter: "linear",
  });

  const bindGroup = device.createBindGroup({
    layout: renderPipeline.getBindGroupLayout(0),
    entries: [
      {
        binding: 0,
        resource: texture.createView(),
      },
      {
        binding: 1,
        resource: sampler,
      },
    ],
  });

  const encoder = device.createCommandEncoder();

  const pass = encoder.beginRenderPass({
    colorAttachments: [
      {
        view: context.getCurrentTexture().createView(),
        clearValue: {
          r: 0,
          g: 0,
          b: 0,
          a: 1,
        },
        loadOp: "clear",
        storeOp: "store",
      },
    ],
  });

  pass.setPipeline(renderPipeline);
  pass.setBindGroup(0, bindGroup);

  pass.draw(6);

  pass.end();

  device.queue.submit([
    encoder.finish()
  ]);

  return canvas;
}




function createMainPlanetTexture(device) {
  const texture = device.createTexture({
    size: [textureWidth, textureHeight],
    format: "rgba8unorm",
    usage:
      GPUTextureUsage.STORAGE_BINDING |
      GPUTextureUsage.TEXTURE_BINDING
  });


  const shaderCode = noiseCode + mainPlanetCode;

  const commandEncoder = device.createCommandEncoder();
  const pass = commandEncoder.beginComputePass();

  const shaderModule = device.createShaderModule({ code: shaderCode });
  const computePipeline = device.createComputePipeline({
    layout: "auto",
    compute: {
      module: shaderModule,
      entryPoint: "main",
    },
  });
  const textureView = texture.createView();
  pass.setPipeline(computePipeline);
  const bindGroup = device.createBindGroup({
    layout: computePipeline.getBindGroupLayout(0),
    entries: [
      {
        binding: 0,
        resource: textureView,
      },
    ],
  });
  pass.setBindGroup(0, bindGroup);

  pass.dispatchWorkgroups(
    Math.ceil(textureWidth / 8),
    Math.ceil(textureHeight / 8)
  );

  pass.end();

  device.queue.submit([
    commandEncoder.finish()
  ]);




  
  return createCanvas(device, texture, textureWidth, textureHeight);
}

export async function createTextures(device) {
  const planetSurface = document.createElement("canvas");
  planetSurface.width = textureWidth;
  planetSurface.height = textureHeight;

  const context = planetSurface.getContext("2d");
  if (!context) {
    throw new Error("Could not create the planet texture canvas context.");
  }

  context.fillStyle = "rgb(110, 108, 104)";
  context.fillRect(0, 0, textureWidth, textureHeight);

  function surfacePoint(theta, longitude) {
    longitude = ((longitude % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    return {
      x: (longitude / (Math.PI * 2)) * textureWidth,
      y: (theta / Math.PI) * textureHeight,
      theta,
      longitude,
      horizontalScale: Math.min(
        5,
        1 / Math.max(Math.sin(theta), 0.2)
      ),
    };
  }

  function randomSurfacePoint() {
    const theta = Math.acos(1 - 2 * Math.random());
    const longitude = Math.random() * Math.PI * 2;
    return surfacePoint(theta, longitude);
  }

  const craterClusters = Array.from({ length: 32 }, randomSurfacePoint);
  const placedCraters = [];
  function randomCraterPoint() {
    if (Math.random() >= 0.6) {
      return randomSurfacePoint();
    }

    const center = craterClusters[Math.floor(Math.random() * craterClusters.length)];
    const spread = 0.025 + Math.random() * 0.075;
    let theta = center.theta + (Math.random() * 2 - 1) * spread;
    let longitude = center.longitude +
      (Math.random() * 2 - 1) * spread / Math.max(Math.sin(center.theta), 0.25);

    if (theta < 0) {
      theta = -theta;
      longitude += Math.PI;
    } else if (theta > Math.PI) {
      theta = 2 * Math.PI - theta;
      longitude += Math.PI;
    }

    return surfacePoint(theta, longitude);
  }

  function drawCrater(centerX, centerY, radius, horizontalScale) {
    for (let wrapX = -textureWidth; wrapX <= textureWidth; wrapX += textureWidth) {
      const x = centerX + wrapX;
      context.save();
      context.translate(x, centerY);
      context.scale(horizontalScale, 1);
      const gradient = context.createRadialGradient(
        -radius * 0.3,
        -radius * 0.35,
        radius * 0.05,
        0,
        0,
        radius
      );
      gradient.addColorStop(0, "rgb(52, 54, 59)");
      gradient.addColorStop(0.65, "rgb(74, 76, 80)");
      gradient.addColorStop(0.82, "rgb(110, 108, 104)");
      gradient.addColorStop(0.92, "rgb(188, 188, 185)");
      gradient.addColorStop(1, "rgb(52, 54, 59)");

      context.beginPath();
      context.arc(0, 0, radius, 0, Math.PI * 2);
      context.fillStyle = gradient;
      context.fill();

      context.beginPath();
      context.arc(
        0,
        0,
        radius * 0.94,
        Math.PI * 1.1,
        Math.PI * 1.9
      );
      context.strokeStyle = "rgba(198, 198, 193, 0.8)";
      context.lineWidth = Math.max(0.75, radius * 0.06);
      context.stroke();

      context.beginPath();
      context.arc(
        0,
        0,
        radius * 0.96,
        Math.PI * 0.1,
        Math.PI * 0.9
      );
      context.strokeStyle = "rgba(52, 54, 59, 0.8)";
      context.lineWidth = Math.max(0.75, radius * 0.07);
      context.stroke();
      context.restore();
    }
  }

  function placeCrater(radius) {
    const angularRadius = radius * Math.PI / textureHeight;
    for (let attempt = 0; attempt < 80; attempt++) {
      const point = randomCraterPoint();
      const overlapsTooMuch = placedCraters.some((placed) => {
        const sinTheta = Math.sin((point.theta - placed.theta) / 2);
        const sinLongitude = Math.sin((point.longitude - placed.longitude) / 2);
        const haversine =
          sinTheta * sinTheta +
          Math.sin(point.theta) *
            Math.sin(placed.theta) *
            sinLongitude *
            sinLongitude;
        const distance = 2 * Math.asin(Math.min(1, Math.sqrt(haversine)));
        const minimumDistance = 0.82 * (angularRadius + placed.angularRadius);
        return distance < minimumDistance;
      });

      if (!overlapsTooMuch) {
        placedCraters.push({
          theta: point.theta,
          longitude: point.longitude,
          angularRadius,
        });
        return point;
      }
    }

    return null;
  }

  for (let i = 0; i < 20; i++) {
    const radius = 100 + Math.random() * 175;
    const point = placeCrater(radius);
    if (point) {
      drawCrater(point.x, point.y, radius, point.horizontalScale);
    }
  }

  for (let i = 0; i < 40; i++) {
    const radius = 50 + Math.random() * 85;
    const point = placeCrater(radius);
    if (point) {
      drawCrater(point.x, point.y, radius, point.horizontalScale);
    }
  }

  for (let i = 0; i < 120; i++) {
    const radius = 30 + Math.random() * 55;
    const point = placeCrater(radius);
    if (point) {
      drawCrater(point.x, point.y, radius, point.horizontalScale);
    }
  }

  const textures = [planetSurface, createMainPlanetTexture(device)];
  const mipLevelCount = Math.floor(Math.log2(textureWidth)) + 1;
  const planetTextures = device.createTexture({
    size: [textureWidth, textureHeight, textures.length],
    format: "rgba8unorm",
    mipLevelCount,
    usage: GPUTextureUsage.TEXTURE_BINDING
      | GPUTextureUsage.COPY_DST
      | GPUTextureUsage.RENDER_ATTACHMENT,
  });

  for (let layer = 0; layer < textures.length; layer++) {
    const baseTexture = textures[layer];
    device.queue.copyExternalImageToTexture(
      { source: baseTexture },
      { texture: planetTextures, origin: [0, 0, layer] },
      [baseTexture.width, baseTexture.height]
    );

    let source = baseTexture;
    for (let level = 1; level < mipLevelCount; level++) {
      const width = Math.max(1, source.width >> 1);
      const height = Math.max(1, source.height >> 1);
      const mip = document.createElement("canvas");
      mip.width = width;
      mip.height = height;

      const mipContext = mip.getContext("2d");
      if (!mipContext) {
        throw new Error("Could not create a planet texture mipmap context.");
      }
      mipContext.drawImage(source, 0, 0, width, height);

      device.queue.copyExternalImageToTexture(
        { source: mip },
        { texture: planetTextures, mipLevel: level, origin: [0, 0, layer] },
        [width, height]
      );

      source = mip;
    }
  }

  return { planetTextures };
}
