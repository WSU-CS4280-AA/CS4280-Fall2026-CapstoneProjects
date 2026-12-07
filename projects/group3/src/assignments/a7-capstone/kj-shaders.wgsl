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

      const PI = 3.14159265;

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

    @vertex
      fn vs_obj(input: ObjInput) -> ObjOutput {
        var output : ObjOutput;

        output.position = u.mvp * vec4<f32>(input.position, 1.0);
        output.worldPos = (u.model * vec4<f32>(input.position, 1.0)).xyz;
        output.worldNormal = (u.normalMatrix * vec4<f32>(input.position, 0.0)).xyz;
        output.uv = input.uv;
        var tangent = (u.model * vec4<f32>(input.texLayer[1], input.texLayer[2], input.texLayer[3], 1.0)).xyz;
        output.texLayer = vec4f(input.texLayer[0], tangent); 
        var bitangent = (u.model * vec4<f32>(input.bitangent[0], input.bitangent[1], input.bitangent[2], 1.0)).xyz;
        output.bitangent = vec4f(bitangent, 0.0);
        output.lighting = input.lighting;

        return output;
      }

    @fragment
      fn fs_main(input : VertexOutput) -> @location(0) vec4<f32> {
        // Interpolation shortens normals, so renormalize per fragment.
        let N = normalize(input.worldNormal);
        let L = normalize(u.lightPos - input.worldPos);   // toward light
        let V = normalize(u.eyePos - input.worldPos);     // toward eye

        var uv = vec2<f32>(0,0);
        var absNormal = abs(N);

        if (absNormal.x > absNormal.y && absNormal.x > absNormal.z) {
          // Facing Left/Right
          uv = vec2<f32>(input.worldPos.z, input.worldPos.y) / u.repeat;
          if (u32(input.texLayer[1]) == 2u) {
            if (input.localPos.z >= 0.2 && input.localPos.z <= 0.5 && N.x < 0f) {discard;}
          }
          else if (u32(input.texLayer[1]) == 3u) {
            if (input.localPos.z >= -0.5 && input.localPos.z <= -0.2 && N.x < 0f) {discard;}
          }
          else if (u32(input.texLayer[1]) == 4u) {discard;}
          else if (u32(input.texLayer[1]) == 5u) {
            if (input.localPos.x > -0.18 && input.localPos.x < 0.18 && input.localPos.z < 0) {discard;}
          }
        } else if (absNormal.y > absNormal.z) {
          // Facing Top/Bottom
          uv = vec2<f32>(input.worldPos.x, input.worldPos.z) / u.repeat;
          if (N.y < 0f) {discard;}
        } else {
        // Facing Front/Back
          uv = vec2<f32>(input.worldPos.x, input.worldPos.y) / u.repeat;
          if (u32(input.texLayer[1]) == 2u) {discard;}
          else if (u32(input.texLayer[1]) == 1u) {
            if (uv.x > -1.5f && uv.x < 1.5f && N.z < 0f) {
                discard;
            }
          }
          else if (u32(input.texLayer[1]) == 3u) {
            if (N.z > 0f) {discard;}
          }
        }

        var texColor = textureSample(textures, texSampler, uv, u32(input.texLayer[0])).rgb;

        // TO BE ALTERED
        let ambient = u.ka * u.ambientColor * texColor;

        let NdotL = max(dot(N, L), 0.0);

        if (u.shadingModel == 2u) {
          // Radiometric Blinn-Phong:  Lr = (R / pi + ks * max(0, n.h)^p) * E
          //   R = diffuse reflectance (kd * texColor)
          //   E = irradiance = E_L * lightColor * max(0, n.l)
          // E carries the cosine, so the specular term fades out with it
          // too — no separate NdotL > 0 check is needed.
          let H = normalize(L + V);
          let R = u.kd * texColor;
          let E = u.lightIntensity * u.shadingColor * NdotL;
          let Lr = (R / PI + u.ks * u.specularColor * pow(max(dot(N, H), 0.0), u.shininess)) * E;
          return vec4<f32>(min(ambient + Lr, vec3<f32>(1.0)), 1.0);
        }
        let diffuse = u.kd * NdotL * u.shadingColor * texColor;

        var specFactor = 0.0;
        if (NdotL > 0.0) {
          if (u.shadingModel == 0u) {
            // Phong: compare the mirror reflection of L with the view dir.
            let R = reflect(-L, N);
            specFactor = pow(max(dot(R, V), 0.0), u.shininess);
          } else {
            // Blinn-Phong: compare the half-vector between L and V with N.
            let H = normalize(L + V);
            specFactor = pow(max(dot(N, H), 0.0), u.shininess);
          }
        }
        let specular = u.ks * specFactor * u.specularColor;

        return vec4<f32>(min(ambient + diffuse + specular, vec3<f32>(1.0)), 1.0);
      }

    @fragment
      fn fs_obj(input : ObjOutput) -> @location(0) vec4<f32> {
        var fixedY = 1.0 - input.uv.y;
        var texNormal = textureSample(normals, texSampler, vec2f(input.uv.x, fixedY), u32(input.texLayer[0])).rgb;
        texNormal = texNormal * 2.0 - 1.0;
        let T = vec3f(input.texLayer[1], input.texLayer[2], input.texLayer[3]);
        let B = vec3f(input.bitangent[0], input.bitangent[1], input.bitangent[2]);
        let TBN = mat3x3(T, B, texNormal);
        //texNormal = normalize(TBN * texNormal);
        texNormal = (normalize(TBN * texNormal) * 0.5 + 0.5);

        let N = texNormal;
        let L = normalize(u.lightPos - input.worldPos);   // toward light
        let V = normalize(u.eyePos - input.worldPos);     // toward eye

        let texColor = textureSample(textures, texSampler, vec2f(input.uv.x, fixedY), u32(input.texLayer[0])).rgb;

        var baseColor = texColor;

        let ambient = u.ka * u.ambientColor * baseColor;

        let NdotL = max(dot(N, L), 0.0);

        let diffuse = u.kd * NdotL * u.shadingColor * baseColor;

        var specFactor = 0.0;
        if (NdotL > 0.0) {
          let H = normalize(L + V);
          specFactor = pow(max(dot(N, H), 0.0), input.lighting[0]);
          //specFactor = pow(max(dot(N, H), 0.0), u.shininess);
        }
        let specular = input.lighting[1] * specFactor * u.specularColor;
        //let specular = u.ks * specFactor * u.specularColor;

        return vec4<f32>(min(ambient + diffuse + specular, vec3<f32>(1.0)), 1.0);
      }