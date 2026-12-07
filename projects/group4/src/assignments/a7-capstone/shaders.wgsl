const sunPos = vec3f(0.0);
const sunColor = vec3f(1.0);
const sunIntensity = 3.0;
const PI = 3.14159265359;

struct Uniforms {
    mvp: mat4x4<f32>,
    model: mat4x4<f32>,
    color: vec4f,
    textureIndex: u32,
};

struct Material {
    color: vec3f,
    kd: f32,
    ks: f32,
    ns: f32,
    ka: f32
}

@group(0) @binding(0)
var<uniform> uniforms: Uniforms;

@group(0) @binding(1)
var<uniform> eyePos : vec3<f32>;

@group(0) @binding(2)
var surfaceSampler : sampler;

@group(0) @binding(3)
var surfaceTextures : texture_2d_array<f32>;

@group(0) @binding(4)
var<storage, read> materials : array<Material>;

struct VertexInput {
    @location(0) position: vec3f,
    @location(1) normal: vec3f,
    @location(2) uv: vec2f,
    @location(3) materialIndex: f32,
};

struct VertexOutput {
    @builtin(position) position: vec4f,
    @location(0) normal: vec3f,
    @location(1) uv: vec2f,
    @location(2) worldPos: vec3f,
    @location(3) @interpolate(flat) materialIndex: u32,
};

@vertex
fn vs(input: VertexInput) -> VertexOutput {
    var output: VertexOutput;

    output.position = uniforms.mvp * vec4f(input.position, 1.0);

    output.worldPos = (uniforms.model * vec4f(input.position, 1.0)).xyz;
    output.normal = normalize(
        (uniforms.model * vec4f(input.normal, 0.0)).xyz
    );

    output.uv = input.uv;
    output.materialIndex = u32(input.materialIndex);
    return output;
}

@fragment
fn fs(input: VertexOutput) -> @location(0) vec4f {

    let material = materials[input.materialIndex];
    let ka = material.ka; // Ambient lighting term
    let kd = material.kd * (1-ka); // Diffuse lighting term
    let ks = material.ks; // Specular lighting term
    let ns = material.ns; // Shininess exponent

	let N = normalize(input.normal);  // Renormalized normal due to normal calculation
	let L = normalize(sunPos - input.worldPos);		// Light direction
	let E = (max(0, dot(N, L)));	// Irradiance with no falloff, default intensity of 1
	let V = normalize(eyePos - input.worldPos);	// Viewer direction
	let H = normalize(V + L);	// Half Vector between view direction and light direction

    var color = material.color;
  
    if (uniforms.textureIndex != 4294967295u) {
        color = textureSample(
            surfaceTextures,
            surfaceSampler,
            input.uv,
            i32(uniforms.textureIndex)
        ).rgb;
    }
   
    // Ambient light
    let ambient = ka * (color * sunColor);

	// Diffuse light
	let diffuse = kd * E * (color * sunColor) * sunIntensity / PI;	// kd is constant at 1 in this case

	// Specular light
	let specular = ks * E * pow(max(0, dot(N, H)), ns) * sunColor * sunIntensity;

    // return vec4f(N, 1);
    return vec4f(
        min(ambient + diffuse + specular, vec3f(1.0)),
        1.0
    );
}
