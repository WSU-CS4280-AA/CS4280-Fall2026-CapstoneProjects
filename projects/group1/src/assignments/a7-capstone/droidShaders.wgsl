struct FrameUniforms {
  viewProj: mat4x4<f32>, // Combined Projection * View matrix
  lightPos: vec4<f32>,   // Live world-space [x, y, z, 1] of the Hextech crystal
  
};

struct ModelUniforms {
  model: mat4x4<f32>,     // Node's accumulated worldMatrix
  normalMat: mat4x4<f32>, // Transpose(Inverse(worldMatrix)) for accurate normals
  color: vec4<f32>,       // Base RGB material color
};

@group(0) @binding(0) var<uniform> frame: FrameUniforms;
@group(1) @binding(0) var<uniform> obj: ModelUniforms;


struct VertexOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) worldPos: vec3<f32>,
  @location(1) worldNormal: vec3<f32>,
  @location(2) color: vec4<f32>,
  @location(3) light: vec4<f32>,
};

@vertex
fn vs_main(@location(0) pos: vec3<f32>, @location(1) normal: vec3<f32>, 
           @location(2) color: vec4<f32>, @location(3) light: vec4<f32>) -> VertexOut {
  let wp = obj.model * vec4<f32>(pos, 1.0);
  var out: VertexOut;
  out.pos = frame.viewProj * wp;
  out.worldPos = wp.xyz;
  out.worldNormal = normalize((obj.normalMat * vec4<f32>(normal, 0.0)).xyz);
  out.color = color;
  out.light = light;
  return out;
}

@fragment
fn fs_main(in: VertexOut) -> @location(0) vec4<f32> {
  let N = normalize(in.worldNormal);
  let L = normalize(frame.lightPos.xyz - in.worldPos);
  let V = normalize(-in.worldPos); 
  let H = normalize(L + V);
  let NdotL = max(dot(N, L), 0.0);

  let ks = in.light.rgb;
  let ns = in.light.a;

  let specFactor = pow(max(dot(N, H), 0.0), ns);

  let baseColor = in.color.rgb;
  let ambient = 0.15 * baseColor; 
  let diffuse = NdotL * baseColor; 
  let specular = ks * specFactor;
  return vec4<f32>(ambient + diffuse + specular, in.color.a);
}