import * as mat4 from "../../lib/math/mat4"
import * as vec3 from "../../lib/math/vec3"
import * as trans from "../../lib/math/transforms"

const FACES_PER_LIGHT = 6
const FLOATS_PER_FACE = 16
const BYTES_PER_FLOAT = 4
const INIT_FLAME_COLOR = [0.99, 0.02, 0.81]

/*
This function takes the LIGHTS object and return a buffer of
positions and radii.
*/
export function createLightBuffers(LIGHTS, near, far, shadingColor, lightIntensity){
    const lightDirections = [
        { dir: [1,0,0], up: [0,1,0] },
        { dir: [-1,0,0], up: [0,1,0] },
        { dir: [0,1,0], up: [0,0,1] },
        { dir: [0,-1,0], up: [0,0,1] },
        { dir: [0,0,1], up: [0,1,0] },
        { dir: [0,0,-1], up: [0,1,0] },
    ]
    const lightTesting = [
        { along: [1,0,0], ff: [1,0,1] },
        { along: [-1,0,0], ff: [-1,0,-1] },
        { along: [0,1,0], ff: [0,1,1] },
        { along: [0,-1,0], ff: [0,-1,-1] },
        { along: [0,0,1], ff: [1,0,1] },
        { along: [0,0,-1], ff: [-1,0,-1] },
    ]
    const lightVectBuffer = []
    const faceVectBuffer = []

    const projection = trans.perspective(Math.PI/2, 1, .01, 30);

    for(let i=0; i<LIGHTS.count; i++){
        // Light Position
        lightVectBuffer.push(...LIGHTS.positions[i]);
        // Radius
        lightVectBuffer.push(far);

        // Placeholder for color and intensity
        lightVectBuffer.push(...LIGHTS.shadingColor[i], LIGHTS.lightIntensity[i]);

        // 6 Directional Faces for shadows
        for(let j=0; j<FACES_PER_LIGHT; j++){
            const directionMatrix = trans.lookAt(LIGHTS.positions[i], vec3.add(LIGHTS.positions[i], lightDirections[j].dir), lightDirections[j].up);
            faceVectBuffer.push(...mat4.multiply(projection, directionMatrix));
        }
    }



    return [new Float32Array(lightVectBuffer), new Float32Array(faceVectBuffer)];
}