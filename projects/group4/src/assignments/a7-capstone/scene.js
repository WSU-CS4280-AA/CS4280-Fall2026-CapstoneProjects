import * as mat4 from "../../lib/math/mat4.js";
import {
    translate,
    scale,
    rotateX,
    rotateZ
} from "../../lib/math/transforms.js";
import { PLANET_SCALE } from "./constants.js";
import {parseOBJ, parseMTL, boundingBox} from "@/lib/obj-mtl.js";
import {buildPlanet, buildPlanet2} from "./geometry.js";
import {Mesh} from "@/lib/webgpu.js";
import spaceshipOBJ from "@/assets/obj/space_battleship_lowpoly.obj?raw";
import spaceshipMTL from "@/assets/obj/space_battleship_lowpoly.mtl?raw";

// Returns the index of the material with the given label, or -1 if not found.
// Important because the storage buffer stores materials as an array of structs, accessed by index.
function indexOfMaterial(label, materials) {
    return materials.findIndex((material) => material.label === label);
}

// Preset materials
export const materials = [
    {label: "sun", color: [1, 1, 1], Kd: 1, Ka: 1.0},
    {label: "planet", color: [0.12, 0.35, 0.85], Kd: 1, Ks: 0.1, Ns: 8},
    {label: "moon", color: [0.7, 0.7, 0.75], Kd: 1, Ks: 0.2, Ns: 16, Ka: 0.2},
    {label: "orbiter", color: [0.8, 0.35, 0.15], Kd: 1, Ks: 0.2, Ns: 16}
];

const SUN_SCALE = PLANET_SCALE * 5;
const MOON_DISTANCE_SCALE = 3;
const MOON_ORBIT_STEP = 0.65;
const MOON_SIZE_SCALE = 6;
const MOON_SPEED_SCALE = 0.75;

/* SHIP MODEL CREATION */

const shipModel = parseOBJ(spaceshipOBJ);
materials.push(...parseMTL(spaceshipMTL));

const shipBoundingBox = boundingBox(shipModel.triangles.map(triangle => triangle.corners.map(corner => corner.p)));
const shipScale = 15000 / (shipBoundingBox.max[1] - shipBoundingBox.min[1]);
const shipVerticalOffset = -shipBoundingBox.min[1] * shipScale;

const shipVertices = new Float32Array(shipModel.triangles.flatMap(triangle =>
    triangle.corners.flatMap(corner =>
        [
            ...shipModel.positions[corner.p].map((value, i) => value * shipScale + (i === 1 ? shipVerticalOffset : 0)),
            ...shipModel.normals[corner.n],
            0, 0, // UV
            indexOfMaterial(triangle.material, materials)
        ]
    )
));

const shipIndices = new Uint32Array(shipVertices.length / 9);
for (let i = 0; i < shipIndices.length; i++) {
    shipIndices[i] = i;
}


// Default material attributes
const DEFAULT_MATERIAL = {label: "Default", color: [1, 1, 1], Kd: 1, Ks: 0.1, Ns: 8, Ka: 0.1};

const materialIndexStride = 8; // vec3 color + float Kd + float Ks + float Ns + float Ka; pad to 32 bytes

export function createMaterialBuffer(device) {

    const materialBuffer = device.createBuffer({
        label: "material-buffer",
        size: materialIndexStride * materials.length * 4,
        usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST
    });

    const f32 = new Float32Array(materialIndexStride);
    for(let i = 0; i < materials.length; i++) {
        const material = materials[i];
        const offset = i * materialIndexStride * 4;
        f32.set(material.color ?? DEFAULT_MATERIAL.color, 0);
        f32.set(material.Kd ? [material.Kd] : [DEFAULT_MATERIAL.Kd], 3);
        f32.set(material.Ks ? [material.Ks] : [DEFAULT_MATERIAL.Ks], 4);
        f32.set(material.Ns ? [material.Ns] : [DEFAULT_MATERIAL.Ns], 5);
        device.queue.writeBuffer(materialBuffer, offset, f32, 0, 6); // Size is 6 elements
        f32.set([material.Ka ?? DEFAULT_MATERIAL.Ka], 6);
        device.queue.writeBuffer(materialBuffer, offset + 6*4, f32, 6, 1); // offset of 6
    }

    return materialBuffer;
}

export class SceneNode {
    /**
     * 
     * @param {Object} properties properties of the SceneNode
     * @param {string} properties.name name of the node
     * @param {Mesh} properties.mesh mesh of the object
     * @param {Array} properties.material RGBA color of object if it has no texture
     * @param {number} properties.textureIndex index of the texture to be used in the texture array (if a texture is used)
     * @param {Float32Array} properties.localMatrix local transformation matrix
     */
    constructor({name = null, mesh = null, material = 0, textureIndex = null, localMatrix = mat4.identity()} = {}) {
        Object.assign(this, { name, mesh, material, textureIndex, localMatrix });

        this.parent = null;
        this.children = [];

        // this nodes final transformation in the scene
        this.worldMatrix = mat4.identity();
    }

    addChild(child) {
        if (child.parent) {
            throw new Error(
                `${child.name} already has a parent`
            );
        }

        child.parent = this;
        this.children.push(child);
    }

    updateWorldMatrix(parentWorldMatrix = mat4.identity()) {
        this.worldMatrix = mat4.multiply(
            parentWorldMatrix,
            this.localMatrix
        );
        
        for (const child of this.children) {
            child.updateWorldMatrix(this.worldMatrix);
        }
    }
}


// --------------------------------------------------
// Scene creation
// --------------------------------------------------
export function createScene(device, heightMap) {


    const planetMesh = buildPlanet2(device, heightMap, indexOfMaterial("planet", materials));
    const moonMesh = buildPlanet2(device, heightMap, indexOfMaterial("moon", materials));
    const orbiterMesh = buildPlanet2(device, heightMap, indexOfMaterial("orbiter", materials));
    const sunMesh = buildPlanet(device, indexOfMaterial("sun", materials));
    const shipMesh = new Mesh(device, {
        vertices: shipVertices,
        indices: shipIndices
    });

    const root = new SceneNode({name: "galaxy-center"});


    const sun = new SceneNode({
        name: "sun", 
        mesh: sunMesh,
    });
    sun.localMatrix = scale(SUN_SCALE, SUN_SCALE, SUN_SCALE);
    root.addChild(sun);

    // Planet orbits around the 'galaxy' center
    const planetOrbit = new SceneNode({name: "planet-orbit"});
    root.addChild(planetOrbit);

    // Planet position
    const planetPosition = new SceneNode({
        name: "planet-position",
        localMatrix: translate(100 * PLANET_SCALE, 0, 0)
    });
    planetOrbit.addChild(planetPosition);

    const planetRotation = new SceneNode({
        name: "planet-rotation",
        localMatrix: mat4.identity()
    });
    planetPosition.addChild(planetRotation);

    // Planet mesh and scale
    const planet = new SceneNode({
        name: "planet",
        mesh: planetMesh,
        textureIndex: 1,
        localMatrix: scale(PLANET_SCALE, PLANET_SCALE, PLANET_SCALE)
    });
    planetRotation.addChild(planet);

    const shipClearance = 1;
    const shipY = heightMap[0] * PLANET_SCALE + shipClearance;

    const ship = new SceneNode({
        name: "ship",
        mesh: shipMesh,
        localMatrix: translate(0, shipY, 0)
    });
    planetRotation.addChild(ship);

    // Each moon has its own orbit pivot and position relative to the planet.
    const moonOrbits = [];
    const orbiterOrbits = [];
    for (let i = 0; i < 25; i++) {
        const orbitRadius = 2.2 + i * MOON_ORBIT_STEP;
        const orbit = new SceneNode({name: `moon-orbit-${i + 1}`});
        planetRotation.addChild(orbit);

        const position = new SceneNode({
            name: `moon-position-${i + 1}`,
            localMatrix: translate(PLANET_SCALE * orbitRadius * MOON_DISTANCE_SCALE, 0, 0)
        });
        orbit.addChild(position);

        const moonSizeFactor = [0.5, 0.9, 1.25, 1.5, 2][i % 5];
        const moonScale =
            PLANET_SCALE * 0.12 * moonSizeFactor * MOON_SIZE_SCALE;
        
        const moon = new SceneNode({
            name: `moon-${i + 1}`,
            mesh: moonMesh,
            textureIndex: 0,
            localMatrix: scale(moonScale, moonScale, moonScale)
        });
        position.addChild(moon);

        const orbiterCount = Math.floor(Math.random() * 4);
        for (let j = 0; j < orbiterCount; j++) {
            const orbiterOrbit = new SceneNode(
                {name: `moon-${i + 1}-orbiter-orbit-${j + 1}`}
            );
            position.addChild(orbiterOrbit);

            const orbiterDistance = moonScale + PLANET_SCALE * (0.1 + j * 0.12);
            const orbiterPosition = new SceneNode({
                name: `moon-${i + 1}-orbiter-position-${j + 1}`,
                localMatrix: translate(orbiterDistance, 0, 0)
            });
            orbiterOrbit.addChild(orbiterPosition);

            const orbiterScale = PLANET_SCALE * (0.025 + Math.random() * 0.025);
            const orbiter = new SceneNode({
                name: `moon-${i + 1}-orbiter-${j + 1}`,
                mesh: orbiterMesh,
                localMatrix: scale(orbiterScale, orbiterScale, orbiterScale)
            });
            orbiterPosition.addChild(orbiter);

            const nodeAngle = Math.random() * Math.PI * 2;
            const inclination = (Math.random() * 2 - 1) * Math.PI / 6;
            orbiterOrbits.push({
                orbit: orbiterOrbit,
                speed: 1.5 / Math.pow(1 + j * 0.35, 1.5),
                phase: Math.random() * Math.PI * 2,
                tilt: mat4.multiply(
                    rotateZ(nodeAngle),
                    rotateX(inclination)
                ),
            });
        }

        moonOrbits.push({
            orbit,
            position,
            speed:
                0.3 *
                MOON_SPEED_SCALE *
                Math.pow(2.2 / orbitRadius, 1.5),
            phase: i * (Math.PI * 2 / 10),
            tilt: mat4.multiply(
                rotateZ(i * Math.PI / 5),
                rotateX((i % 2 === 0 ? 1 : -1) * (1 + (i % 5)) * Math.PI / 30)
            ),
        });
    }

    return {
        root,
        planetRotation,
        planet,
        planetOrbit,
        moonOrbits,
        orbiterOrbits
    };
}
