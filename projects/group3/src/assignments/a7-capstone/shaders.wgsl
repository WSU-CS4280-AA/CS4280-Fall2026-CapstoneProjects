struct Uniforms {
    mvp           : mat4x4<f32>,
    model         : mat4x4<f32>,
    normalMatrix  : mat4x4<f32>,
    lightPos      : vec3<f32>,
    shininess     : f32,
    eyePos        : vec3<f32>,
    shadingModel  : u32,
    ambientColor  : vec3<f32>,
    ka            : f32,
    shadingColor  : vec3<f32>,
    kd            : f32,
    specularColor : vec3<f32>,
    ks            : f32,
    materialColor : vec3<f32>,
    useFaceColors : u32,
    lightIntensity : f32,
    repeat        : f32
};

@group(0) @binding(0) var<uniform> u : Uniforms;
@group(0) @binding(1) var texSampler : sampler;
@group(0) @binding(2) var textures : texture_2d_array<f32>;
@group(0) @binding(3) var normals : texture_2d_array<f32>;
@group(0) @binding(4) var<storage, read> shadowMatrices : array< mat4x4<f32> >;
@group(0) @binding(5) var shadowView : texture_depth_2d_array;
@group(0) @binding(6) var shadowSamp : sampler_comparison;
@group(0) @binding(7) var<storage, read> lightPos : array< vec4<f32> >; 

@group(1) @binding(0) var<uniform> faceMatrix : mat4x4<f32>;

const PI = 3.14159265;
const BIAS = 0.0005;

struct VertexInput {
    @location(0) position : vec3<f32>,
    @location(1) normal   : vec3<f32>,
    @location(2) m0 : vec4<f32>,
    @location(3) m1 : vec4<f32>,
    @location(4) m2 : vec4<f32>,
    @location(5) m3 : vec4<f32>,
    @interpolate(flat) @location(6) texLayer : vec4<f32>,
};

struct ObjInput {
    @location(0) position : vec3<f32>,
    @location(1) uv       : vec2<f32>,
    @location(2) normals  : vec3<f32>,
    @interpolate(flat) @location(3) texLayer : vec4<f32>,
    @interpolate(flat) @location(4) bitangent : vec4<f32>,
    @interpolate(flat) @location(5) lighting : vec4<f32>
}

struct VertexOutput {
    @builtin(position) position : vec4<f32>,
    @location(0) worldPos    : vec3<f32>,
    @location(1) worldNormal : vec3<f32>,
    @interpolate(flat) @location(2) texLayer    : vec4<f32>,
    @location(3) localPos    : vec3<f32>
};

struct ObjOutput {
    @builtin(position) position : vec4<f32>,
    @location(0) worldPos    : vec3<f32>,
    @location(1) worldNormal : vec3<f32>,
    @location(2) uv          : vec2<f32>,
    @interpolate(flat) @location(3) texLayer    : vec4<f32>,
    @interpolate(flat) @location(4) bitangent   : vec4<f32>,
    @interpolate(flat) @location(5) lighting    : vec4<f32>
}

// ----- Helper Functions ----- //
fn determineLight(worldPos: vec3f, texColor: vec3f, N: vec3f, V: vec3f) -> vec3f{
    // Used to accumulate multiple light sources
    var Lr = vec3f(0.0);
    // Used to hold the dominant face.
    var layer: u32 = 0;

    // Ambient Lighting
    let ambient = u.ka * u.ambientColor * texColor;

    for(var i: u32 =0; i<arrayLength(&lightPos) / 2u; i++){
        let lightP = lightPos[(i*2u)].xyz;
        let lightR = lightPos[(i*2u)].w;
        let shadingColor = lightPos[(i*2u)+1u].xyz;
        let lightIntensity = lightPos[(i*2u)+1u].w;
        let L = normalize(lightP - worldPos);   // toward light
        let distance = worldPos - lightP;
        let r2 = pow(length(distance), 2);

        
        layer = 0;


        // Determine the dominant axis between the point and the light source.
        if(abs(distance.x) >= abs(distance.y) && abs(distance.x) >= abs(distance.z)){
            // X is the dominant axis
            if(distance.x > 0){
                // Use the positive x-axis
                layer = (6*i + 0);
            } else{
                // Use the negative x-axis
                layer = (6*i + 1);
            }
        } else if(abs(distance.y) >= abs(distance.x) && abs(distance.y) >= abs(distance.z)){
            // Y is the dominant axis
            if(distance.y > 0){
                // Use the positive y-axis
                layer = (6*i + 2);
            } else{
                // Use the negative y-axis
                layer = (6*i + 3);
            }
        } else{
            // Z is the dominant axis
            if(distance.z > 0){
                // Use the positive z-axis
                layer = (6*i + 4);
            } else{
                // Use the negative z-axis
                layer = (6*i + 5);
            }
        }

        let clip = shadowMatrices[layer]*vec4(worldPos, 1);
        let ndc = clip.xyz/clip.w;
        let uv = vec2(ndc.x*0.5 + 0.5, 0.5 - ndc.y*0.5);
        //let vis = 1.0;
        let vis = textureSampleCompareLevel(shadowView, shadowSamp, uv, layer, ndc.z-BIAS);

        let NdotL = max(dot(N, L), 0.0);

        // Radiometric Blinn-Phong:  Lr = (R / pi + ks * max(0, n.h)^p) * E
        //   R = diffuse reflectance (kd * texColor)
        //   E = irradiance = E_L * lightColor * max(0, n.l)
        // E carries the cosine, so the specular term fades out with it
        // too — no separate NdotL > 0 check is needed.
        let H = normalize(L + V);
        let R = u.kd * texColor * PI;
        let E = lightIntensity * shadingColor * NdotL / r2;
        Lr += (R / PI + u.ks * u.specularColor * pow(max(dot(N, H), 0.0), u.shininess)) * E * vis;
    }

    return ambient+Lr;
}

// ----- Vertex Shaders ----- //
@vertex
fn vs_main(input : VertexInput) -> VertexOutput {
    var output : VertexOutput;
    let instance = mat4x4<f32>(input.m0, input.m1, input.m2, input.m3);
    let linear = mat3x3<f32>(input.m0.xyz, input.m1.xyz, input.m2.xyz);
    let s = vec3<f32>(length(input.m0.xyz), length(input.m1.xyz), length(input.m2.xyz));

    output.position = u.mvp * instance * vec4<f32>(input.position, 1.0);
    output.worldPos = (u.model * instance * vec4<f32>(input.position, 1.0)).xyz;
    output.worldNormal = linear * (input.normal / (s * s));

    output.texLayer = input.texLayer; 
    output.localPos = input.position;

    return output;
}
// Creates the dungeon to gather shadow data
@vertex
fn vs_shadows(input: VertexInput) -> VertexOutput{
    var output : VertexOutput;
    let instance = mat4x4<f32>(input.m0, input.m1, input.m2, input.m3);
    let linear = mat3x3<f32>(input.m0.xyz, input.m1.xyz, input.m2.xyz);
    let s = vec3<f32>(length(input.m0.xyz), length(input.m1.xyz), length(input.m2.xyz));

    output.worldPos = (u.model * instance * vec4<f32>(input.position, 1.0)).xyz;
    output.position = faceMatrix * vec4<f32>(output.worldPos, 1.0);
    output.worldNormal = linear * (input.normal / (s * s));

    output.texLayer = input.texLayer; 
    output.localPos = input.position;

    return output;
}

@vertex
fn vs_obj(input: ObjInput) -> ObjOutput {
    var output : ObjOutput;

    output.position = u.mvp * vec4<f32>(input.position, 1.0);
    output.worldPos = (u.model * vec4<f32>(input.position, 1.0)).xyz;
    output.worldNormal = (u.normalMatrix * vec4<f32>(input.normals, 0.0)).xyz;
    output.uv = input.uv;
    var tangent = (u.model * vec4<f32>(input.texLayer[1], input.texLayer[2], input.texLayer[3], 0.0)).xyz;
    output.texLayer = vec4f(input.texLayer[0], tangent); 
    var bitangent = (u.model * vec4<f32>(input.bitangent[0], input.bitangent[1], input.bitangent[2], 0.0)).xyz;
    output.bitangent = vec4f(bitangent, 0.0);
    output.lighting = input.lighting;

    return output;
}

@vertex
fn vs_objShadows(input: ObjInput) -> ObjOutput {
    var output : ObjOutput;

    output.worldPos = (u.model * vec4<f32>(input.position, 1.0)).xyz;
    output.position = faceMatrix * vec4<f32>(output.worldPos, 1.0);

    return output;
}

// ----- Fragment Shaders ----- //
@fragment
fn fs_main(input : VertexOutput) -> @location(0) vec4<f32> {

    // Interpolation shortens normals, so renormalize per fragment.
    var N = normalize(input.worldNormal);
    let L = normalize(u.lightPos - input.worldPos);   // toward light
    let V = normalize(u.eyePos - input.worldPos);     // toward eye

    var uv = vec2<f32>(0,0);
    var T = vec3<f32>(0.0);
    var B = vec3<f32>(0.0);
    var absNormal = abs(N);
    var texLayer = u32(input.texLayer[0]);

    // ----- Removes sections of the rooms to create doorways ----- //
    if (absNormal.x > absNormal.y && absNormal.x > absNormal.z) {
        // Facing Left/Right
        uv = vec2<f32>(input.worldPos.z, input.worldPos.y) / u.repeat;
        if (u32(input.texLayer[1]) == 2u) {
            if (input.localPos.z >= 0.2 && input.localPos.z <= 0.5 && N.x < 0f) {discard;}
        } else if (u32(input.texLayer[1]) == 3u) {
            if (input.localPos.z >= -0.5 && input.localPos.z <= -0.2 && N.x < 0f) {discard;}
        } else if (u32(input.texLayer[1]) == 4u){
            discard;
        } else if (u32(input.texLayer[1]) == 5u) {
            if (input.localPos.x > -0.185 && input.localPos.x < 0.185 && input.localPos.z < 0) {discard;}
        }
        T = vec3<f32>(0.0, 0.0, 1.0);
        B = vec3<f32>(0.0, 1.0, 0.0);
    } else if (absNormal.y > absNormal.z) {
        // Facing Top/Bottom
        uv = vec2<f32>(input.worldPos.x, input.worldPos.z) / u.repeat;
        if (N.y > 0f) {texLayer = 5u;};
        T = vec3<f32>(1.0, 0.0, 0.0);
        B = vec3<f32>(0.0, 0.0, 1.0);
    } else {
    // Facing Front/Back
        uv = vec2<f32>(input.worldPos.x, input.worldPos.y) / u.repeat;
        if (u32(input.texLayer[1]) == 2u){
            discard;
        } else if (u32(input.texLayer[1]) == 1u) {
            if (uv.x > -1.5 && uv.x < 1.5 && N.z < 0f) {
                discard;
            }
        } else if (u32(input.texLayer[1]) == 3u) {
            if (N.z > 0f) {discard;}
        }
        T = vec3<f32>(1.0, 0.0, 0.0);
        B = vec3<f32>(0.0, 1.0, 0.0);
    }

    var fixedY = 1.0 - uv.y;
    var texNormal = textureSample(normals, texSampler, vec2f(uv.x, fixedY), texLayer).rgb;
    texNormal = texNormal * 2.0 - 1.0;
    let TBN = mat3x3(T, B, normalize(input.worldNormal));
    texNormal = normalize(TBN * texNormal);

    N = texNormal;

    var texColor = textureSample(textures, texSampler, vec2f(uv.x, fixedY), texLayer).rgb;

    let color = determineLight(input.worldPos, texColor, N, V);

    return vec4<f32>(color, 1.0);
}

@fragment
fn fs_shadows(input: VertexOutput){
    // Interpolation shortens normals, so renormalize per fragment.
    var N = normalize(input.worldNormal);
    let L = normalize(u.lightPos - input.worldPos);   // toward light
    let V = normalize(u.eyePos - input.worldPos);     // toward eye

    var uv = vec2<f32>(0,0);
    var absNormal = abs(N);

    // ----- Removes sections of the rooms to create doorways ----- //
    if (absNormal.x > absNormal.y && absNormal.x > absNormal.z) {
        // Facing Left/Right
        uv = vec2<f32>(input.worldPos.z, input.worldPos.y) / u.repeat;
        if (u32(input.texLayer[1]) == 2u) {
            if (input.localPos.z >= 0.2 && input.localPos.z <= 0.5 && N.x < 0f) {discard;}
        } else if (u32(input.texLayer[1]) == 3u) {
            if (input.localPos.z >= -0.5 && input.localPos.z <= -0.2 && N.x < 0f) {discard;}
        } else if (u32(input.texLayer[1]) == 4u){
            discard;
        } else if (u32(input.texLayer[1]) == 5u) {
            if (input.localPos.x > -0.18 && input.localPos.x < 0.18 && input.localPos.z < 0) {discard;}
        }
    } else if (absNormal.y > absNormal.z) {
        // Facing Top/Bottom
        uv = vec2<f32>(input.worldPos.x, input.worldPos.z) / u.repeat;
    } else {
    // Facing Front/Back
        uv = vec2<f32>(input.worldPos.x, input.worldPos.y) / u.repeat;
        if (u32(input.texLayer[1]) == 2u){
            discard;
        } else if (u32(input.texLayer[1]) == 1u) {
            if (uv.x > -1.5 && uv.x < 1f && N.z < 0f) {
                discard;
            }
        } else if (u32(input.texLayer[1]) == 3u) {
            if (N.z > 0f) {discard;}
        }
    }
}

@fragment
fn fs_obj(input : ObjOutput) -> @location(0) vec4<f32> {
    var fixedY = 1.0 - input.uv.y;
    var texNormal = textureSample(normals, texSampler, vec2f(input.uv.x, fixedY), u32(input.texLayer[0])).rgb;
    texNormal = texNormal * 2.0 - 1.0;
    let T = normalize(vec3f(input.texLayer[1], input.texLayer[2], input.texLayer[3]));
    let B = vec3f(input.bitangent[0], input.bitangent[1], input.bitangent[2]);
    let TBN = mat3x3(T, B, normalize(input.worldNormal));
    texNormal = normalize(TBN * texNormal);

    let N = texNormal;
    let L = normalize(u.lightPos - input.worldPos);   // toward light
    let V = normalize(u.eyePos - input.worldPos);     // toward eye

    var texLayer = u32(input.texLayer[0]);
    if (texLayer == 11u) {
        texLayer = 0u;
    }
    var texColor = textureSample(textures, texSampler, vec2f(input.uv.x, fixedY), texLayer).rgb;
    if (u32(input.texLayer[0]) == 11u) {
        return vec4f(1.0, 1.0, 0.0, 1.0);
    }

    let color = determineLight(input.worldPos, texColor, N, V);

    // let ambient = u.ka * u.ambientColor * texColor;
    return vec4<f32>(color, 1.0);
}