// created similar to activities and assignments 
// point light tracking included in this 
// lighting and textures will need to be integrated 

struct FrameUniforms {
  viewProj: mat4x4<f32>,
  lightPos: vec4<f32>,
};

struct ModelUniforms {
  model: mat4x4<f32>,
  normalMat: mat4x4<f32>,
  color: vec4<f32>, // color.a > 0.5 means sample diffuseTexture
  tiling: vec4<f32>,
};

@group(0) @binding(0) var<uniform> frame: FrameUniforms;
@group(1) @binding(0) var<uniform> obj: ModelUniforms;

@group(2) @binding(0) var diffuseTexture: texture_2d<f32>;
@group(2) @binding(1) var textureSampler: sampler;

struct VertexOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) worldPos: vec3<f32>,
  @location(1) worldNormal: vec3<f32>,
  @location(2) uv: vec2<f32>,
};

@vertex
fn vs_main(
  @location(0) pos: vec3<f32>,
  @location(1) normal: vec3<f32>,
  @location(2) uv: vec2<f32>
) -> VertexOut {
  let wp = obj.model * vec4<f32>(pos, 1.0);
  var out: VertexOut;
  out.pos = frame.viewProj * wp;
  out.worldPos = wp.xyz;
  out.worldNormal = normalize((obj.normalMat * vec4<f32>(normal, 0.0)).xyz);
  out.uv = uv;
  return out;
}

@fragment
fn fs_main(in: VertexOut) -> @location(0) vec4<f32> {

    // Surface normal and light direction
    let N = normalize(in.worldNormal);
    let L = normalize(frame.lightPos.xyz - in.worldPos);

    // Lighting
    let diff = max(dot(N, L), 0.18);
    let keyLight = max(dot(N, normalize(vec3<f32>(0.4, 0.8, 0.5))), 0.0) * 0.45;

    // Texture sampling and tiling
    let texColor = textureSample(
        diffuseTexture,
        textureSampler,
        in.uv * obj.tiling.xy,
    );

    // Combine texture and material color
    let baseColor = texColor.rgb * obj.color.rgb;

    // Apply lighting

    let litColor = baseColor * (diff + keyLight);
    let emission = baseColor * obj.tiling.z;

    let finalColor = litColor + emission;

    return vec4<f32>(finalColor, 1.0);
}