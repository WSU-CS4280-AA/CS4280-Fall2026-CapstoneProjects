import { parseOBJ, parseMTL, DEFAULT_MATERIAL } from "../../lib/obj-mtl.js";
import { Mesh } from "./visual_control.js"
import * as vec3 from "../../lib/math/vec3.js"
import * as mat4 from "../../lib/math/mat4.js"
import * as transform from "../../lib/math/transforms.js"

function shapeObject(
    obj, center, scale,
    sx, sy, sz,
    tx, ty, tz,
    rx, ry, rz
){
    for(let p of obj.positions){
        // console.log(p)
        p[0] = (p[0]-center[0]) * scale;
        p[1] = (p[1]-center[1]) * scale;
        p[2] = (p[2]-center[2]) * scale;
        // console.log(p)
        const scaled = mat4.multiplyVec4(transform.scale(sx, sy, sz), [p[0], p[1], p[2], 1]);
        const rotatedX = mat4.multiplyVec4(transform.rotateX(rx), scaled)
        const rotatedY = mat4.multiplyVec4(transform.rotateY(ry), rotatedX);
        const rotatedZ = mat4.multiplyVec4(transform.rotateZ(rz), rotatedY);
        [p[0], p[1], p[2]] = mat4.multiplyVec4(transform.translate(tx, ty, tz), rotatedZ);
        // p[0] = translated[0];
        // p[1] = translated
        // p = [translated[0], translated[1], translated[2]];
        // console.log(p)
    }
}

function createVertexBuffer(
    obj, mtl,
    sx, sy, sz,
    tx, ty, tz,
    rx, ry, rz, texLayer
){
    const out = [];

    // Bounding Box
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for(const p of obj.positions){
        for(let a=0; a<3; a++){
            min[a] = Math.min(min[a], p[a]);
            max[a] = Math.max(max[a], p[a]);
        }
    }

    // Center x,y,z
    const cx = (min[0] + max[0]) / 2;
    const cy = (min[1] + max[1]) / 2;
    const cz = (min[2] + max[2]) / 2;
    const normalizeX = 1 / (max[0] - min[0]);
    const normalizeY = 1 / (max[1] - min[1]);
    const normalizeZ = 1 / (max[2] - min[2]);
    const normalize = Math.min(normalizeX, Math.min(normalizeY, normalizeZ));

    shapeObject(
        obj, [cx, cy, cz], normalize,
        sx, sy, sz,
        tx, ty, tz,
        rx, ry, rz
    );

    const pushCorner = (corner) => {
        // console.log(obj.positions[corner.p])
        out.push(...obj.positions[corner.p], ...obj.texcoords[corner.t], ...obj.normals[corner.n]);
    };
    let j = 0;
    const pushTriangle = (tri, ka, kd, ks, ns) => {
        // Needed for tangent and bitangets
        const edge1 = vec3.sub(
            obj.positions[tri.corners[1].p],
            obj.positions[tri.corners[0].p]
        );
        const edge2 = vec3.sub(
            obj.positions[tri.corners[2].p],
            obj.positions[tri.corners[0].p],
        );
        const duv1 = vec3.sub(
            obj.texcoords[tri.corners[1].t],
            obj.texcoords[tri.corners[0].t],
        );
        const duv2 = vec3.sub(
            obj.texcoords[tri.corners[2].t],
            obj.texcoords[tri.corners[0].t],
        )
        const f = 1 / (duv1[0]*duv2[1] - duv2[0]*duv1[1]);

        let normal = vec3.triangleNormal(
            obj.positions[tri.corners[0].p],
            obj.positions[tri.corners[1].p],
            obj.positions[tri.corners[2].p],
        )

        for(const corner of tri.corners){
            pushCorner(corner);
            
            // Texture Layer
            out.push(texLayer);

            // Push Tangents
            out.push(f * (duv2[1] * edge1[0] - duv1[1] * edge2[0]));
            out.push(f * (duv2[1] * edge1[1] - duv1[1] * edge2[1]));
            out.push(f * (duv2[1] * edge1[2] - duv1[1] * edge2[2]));

            // Push Bitangents
            out.push(f * (-duv2[0] * edge1[0] + duv1[0] * edge2[0]));
            out.push(f * (-duv2[0] * edge1[1] + duv1[0] * edge2[1]));
            out.push(f * (-duv2[0] * edge1[2] + duv1[0] * edge2[2]));

            // Buffer
            out.push(0)

            // Material Values (If they ever get fixed)
            out.push(ns, ...ks)
        }
    }

    for(const tri of obj.triangles){
        // Ka, Kd, Ks, Ns, d, map_Kd
        const material = mtl[tri.material] ?? DEFAULT_MATERIAL;
        const ka = material.Ka;
        const kd = material.Kd;
        const ks = material.Ks;
        const ns = material.Ns;

        pushTriangle(tri, ka, kd, ks, ns)
    }
    return new Float32Array(out);
}

export function bufferFromObject(
    device,
    objText, mtlText,
    scaleX=1, scaleY=1, scaleZ=1,
    transX=0, transY=0, transZ=0,
    rotateX=0, rotateY=0, rotateZ=0, texLayer=0,
    VERTEX_LENGTH = 20,
){
    const obj = parseOBJ(objText);
    const mtl = parseMTL(mtlText);

    const vertexBuffer = createVertexBuffer(
        obj, mtl,
        scaleX, scaleY, scaleZ,
        transX, transY, transZ,
        rotateX, rotateY, rotateZ, texLayer
    )
    const indicesBuffer = new Uint32Array([...Array(vertexBuffer.length/VERTEX_LENGTH).keys()]);
    let test = new Mesh(device, { vertices: vertexBuffer, indices: indicesBuffer });

    return new Mesh(device, { vertices: vertexBuffer, indices: indicesBuffer}) 
}

export function rotatingBufferFromObject(
    device,
    objText, mtlText,
    scaleX=1, scaleY=1, scaleZ=1,
    transX=0, transY=0, transZ=0,
    rotateX=0, rotateY=0, rotateZ=0, texLayer=0,
    rotate, tr,
    VERTEX_LENGTH = 20,
){
    const obj = parseOBJ(objText);
    const mtl = parseMTL(mtlText);

    const vertexBuffer = createVertexBuffer(
        obj, mtl,
        scaleX, scaleY, scaleZ,
        transX, transY, transZ,
        rotateX, rotateY, rotateZ, texLayer
    )

    const translation = transform.translate(tr[0], tr[1], tr[2])
    const rotation = transform.rotateY(rotate);
    const back_translation = transform.translate(-tr[0], -tr[1], -tr[2]);

    const transformation = mat4.multiply(back_translation, mat4.multiply(rotation, translation));

    for(let i=0; i<vertexBuffer.length;){
        const coord = mat4.multiplyVec4(transformation, [vertexBuffer[i], vertexBuffer[i+1], vertexBuffer[i+2], 1]);
        vertexBuffer[i] = coord[0];
        vertexBuffer[i+1] = coord[1];
        vertexBuffer[i+2] = coord[2];
        i += 20;
    }

    // console.log(vertexBuffer);

    const indicesBuffer = new Uint32Array([...Array(vertexBuffer.length/VERTEX_LENGTH).keys()]);
    return new Mesh(device, { vertices: vertexBuffer, indices: indicesBuffer}) 
}

export function bufferFromObjectWithBuffer(
    device,
    objText, mtlText,
    scaleX=1, scaleY=1, scaleZ=1,
    transX=0, transY=0, transZ=0,
    rotateX=0, rotateY=0, rotateZ=0, texLayer=0,
    rotate, tr,
    VERTEX_LENGTH = 20,
){
    const obj = parseOBJ(objText);
    const mtl = parseMTL(mtlText);

    const vertexBuffer = createVertexBuffer(
        obj, mtl,
        scaleX, scaleY, scaleZ,
        transX, transY, transZ,
        rotateX, rotateY, rotateZ, texLayer
    )
    const indicesBuffer = new Uint32Array([...Array(vertexBuffer.length/VERTEX_LENGTH).keys()]);
    let test = new Mesh(device, { vertices: vertexBuffer, indices: indicesBuffer });

    return [new Mesh(device, { vertices: vertexBuffer, indices: indicesBuffer}), vertexBuffer, indicesBuffer]; 

}

export function meshFromTranslatedBuffer(
    device, VB, IB,
    tr
){
    const translation = transform.translate(tr[0], tr[1], tr[2])
    for(let i=0; i<VB.length;){
        const coord = mat4.multiplyVec4(translation, [VB[i], VB[i+1], VB[i+2], 1]);
        VB[i] = coord[0];
        VB[i+1] = coord[1];
        VB[i+2] = coord[2];
        i += 20;
    }
    return new Mesh(device, { vertices: VB, indices: IB}) 
}