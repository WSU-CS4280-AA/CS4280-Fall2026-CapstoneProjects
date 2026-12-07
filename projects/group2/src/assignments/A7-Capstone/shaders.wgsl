// One shader for the whole scene (table, room, lamp, and later the balls and
// cue), based on the table's shader. Each vertex carries its own material
// (Kd, Ks, Ns and a texture layer); each object has a model matrix.
// Lighting: Blinn-Phong with one point light and distance falloff.

struct Scene {
  viewProj   : mat4x4<f32>,
  eye        : vec4<f32>,   // xyz = eye position
  light      : vec4<f32>,   // xyz = light position, w = intensity
  lightColor : vec4<f32>,   // rgb = light color, w = ambient ka
  repeats    : vec4<f32>,   // meters per texture repeat for layers 0..3
};

struct Object {
  model        : mat4x4<f32>,  // local -> world
  normalMatrix : mat4x4<f32>,  // inverse-transpose of model, for normals
  ballColor    : vec4<f32>,    // pool balls only: rgb = ball color, w = 1 for a stripe
  ballInfo     : vec4<f32>,    // pool balls only: x = number (0 = none, the cue ball)
};

@group(0) @binding(0) var<uniform> scene : Scene;
@group(0) @binding(1) var tableTex : texture_2d_array<f32>;  // 0 = cloth, 1 = table wood
@group(0) @binding(2) var roomTex  : texture_2d_array<f32>;  // 0 = floor wood, 1 = plaster
@group(0) @binding(3) var samp : sampler;
@group(0) @binding(4) var ballTex  : texture_2d<f32>;        // 4x4 number atlas, cell n = ball n
@group(1) @binding(0) var<uniform> object : Object;

// Texture layer per vertex:
//   -2 = emissive (the lamp bulb: drawn unlit in the light color)
//   -1 = flat color (Kd only)
//    0 = cloth, 1 = table wood   (tableTex)
//    2 = floor wood, 3 = plaster (roomTex)
//    4 = pool ball (colors from the Object uniform, numbers from ballTex)

struct VertexInput {
  @location(0) position : vec3<f32>,
  @location(1) normal   : vec3<f32>,
  @location(2) kd       : vec3<f32>,   // diffuse color (tint for room layers)
  @location(3) spec     : vec2<f32>,   // x = Ks, y = Ns (shininess)
  @location(4) layer    : f32,
};

struct VertexOutput {
  @builtin(position) position : vec4<f32>,
  @location(0) worldPos : vec3<f32>,
  @location(1) normal   : vec3<f32>,
  @location(2) kd       : vec3<f32>,
  @location(3) spec     : vec2<f32>,
  @location(4) @interpolate(flat) layer : f32,
  @location(5) localNormal : vec3<f32>,   // object-space normal (pool-ball pattern)
};

// Cheap value noise in world space. It never repeats, so it hides the tiling.
fn hash21(p : vec2<f32>) -> f32 {
  var q = fract(p * vec2<f32>(123.34, 456.21));
  q += dot(q, q + 45.32);
  return fract(q.x * q.y);
}

fn vnoise(p : vec2<f32>) -> f32 {
  let i = floor(p);
  let f = fract(p);
  let s = f * f * (3.0 - 2.0 * f);
  let a = hash21(i);
  let b = hash21(i + vec2<f32>(1.0, 0.0));
  let c = hash21(i + vec2<f32>(0.0, 1.0));
  let d = hash21(i + vec2<f32>(1.0, 1.0));
  return mix(mix(a, b, s.x), mix(c, d, s.x), s.y);
}

// Pool-ball pattern from the unit object-space normal n.
// The number circle sits on top (+y) and bottom (-y) so it faces an overhead
// camera; a stripe ball's band runs through both circles, like a real ball.
fn ballAlbedo(n : vec3<f32>) -> vec3<f32> {
  let white = vec3<f32>(0.96, 0.95, 0.92);
  let color = object.ballColor.rgb;
  let stripe = object.ballColor.w > 0.5;
  let number = u32(round(object.ballInfo.x));

  // Stripe balls are white except for a band around the middle.
  let inBand = abs(n.z) < 0.5;
  var albedo = select(color, select(white, color, inBand), stripe);

  // Number circle: position on the cap, mirrored on the bottom so it reads right.
  const CIRCLE = 0.42;   // radius, in unit-sphere units
  let d = vec2<f32>(n.x * sign(n.y), n.z) / CIRCLE;   // -1..1 inside the circle
  let inCircle = number > 0u && length(d) < 1.0;

  // Sample the atlas cell for this number (always sample: uniform control flow).
  let cellUV = clamp(d * 0.5 + 0.5, vec2<f32>(0.02), vec2<f32>(0.98));
  let cell = vec2<f32>(f32(number % 4u), f32(number / 4u));
  let ink = textureSampleLevel(ballTex, samp, (cell + cellUV) / 4.0, 0.0).r;

  albedo = select(albedo, white * ink, inCircle);
  return albedo;
}

@vertex
fn vs_main(input : VertexInput) -> VertexOutput {
  var out : VertexOutput;
  let world = (object.model * vec4<f32>(input.position, 1.0)).xyz;
  out.position = scene.viewProj * vec4<f32>(world, 1.0);
  out.worldPos = world;
  // w = 0: normals are directions, so translation must not apply.
  out.normal = (object.normalMatrix * vec4<f32>(input.normal, 0.0)).xyz;
  out.kd = input.kd;
  out.spec = input.spec;
  out.layer = input.layer;
  out.localNormal = input.normal;
  return out;
}

@fragment
fn fs_main(input : VertexOutput) -> @location(0) vec4<f32> {
  let N = normalize(input.normal);

  // Planar mapping from world position, projected along the dominant axis of the normal.
  let a = abs(N);
  var planar = select(input.worldPos.xy, input.worldPos.zy, a.x > a.z);
  planar = select(planar, input.worldPos.xz, a.y > max(a.x, a.z));

  let hasTex = input.layer > -0.5;
  let layerIndex = clamp(i32(round(input.layer)), 0, 3);
  let repeat = scene.repeats[layerIndex];

  // Always sample (texture sampling must stay in uniform control flow), then choose.
  let uvA = planar / repeat;
  let uvB = planar / (repeat * 1.31) + vec2<f32>(0.37, 0.19);   // same texture, different scale and offset
  let tableA = textureSample(tableTex, samp, uvA, min(layerIndex, 1)).rgb;
  let tableB = textureSample(tableTex, samp, uvB, min(layerIndex, 1)).rgb;
  let roomColor = textureSample(roomTex, samp, uvA, max(layerIndex - 2, 0)).rgb;

  // Table only: blend in a second copy of the wood where slow world-space noise
  // says so, so no two patches repeat the same way. The cloth keeps its weave crisp.
  let isTableWood = layerIndex == 1;
  let mask = select(0.0, smoothstep(0.35, 0.65, vnoise(planar * 1.7)), isTableWood);
  let tableColor = mix(tableA, tableB, mask);
  // Gentle large-scale brightness variation that never repeats (cloth and table wood).
  let drift = 0.6 * vnoise(planar * 3.0) + 0.4 * vnoise(planar * 9.0);
  let driftAmount = select(0.28, 0.14, isTableWood);
  let tableShade = 1.0 - driftAmount * 0.5 + driftAmount * drift;

  // Table layers use the texture as-is; room layers multiply it by Kd as a tint.
  let texColor = select(roomColor * input.kd, tableColor * tableShade, layerIndex < 2);

  let isBall = input.layer > 3.5;
  let albedo = select(select(input.kd, texColor, hasTex), ballAlbedo(normalize(input.localNormal)), isBall);

  if (input.layer < -1.5) {
    return vec4<f32>(scene.lightColor.rgb, 1.0);   // the lamp bulb
  }

  let toLight = scene.light.xyz - input.worldPos;
  let dist = length(toLight);
  let L = toLight / dist;
  let V = normalize(scene.eye.xyz - input.worldPos);
  let H = normalize(L + V);

  // Distance falloff so the corners are dimmer than the table under the lamp.
  let atten = 1.0 / (1.0 + 0.012 * dist * dist);

  let ndotl = max(dot(N, L), 0.0);
  var spec = 0.0;
  if (ndotl > 0.0) {
    spec = input.spec.x * pow(max(dot(N, H), 0.0), input.spec.y);
  }

  let ka = scene.lightColor.w;
  let lightRGB = scene.lightColor.rgb * scene.light.w * atten;
  let color = ka * albedo + (albedo * ndotl + vec3<f32>(spec)) * lightRGB;
  return vec4<f32>(min(color, vec3<f32>(1.0)), 1.0);
}
