// OWNER: Ren. The pool table from table.obj + table.mtl, as triangle corners in
// the shared vertex format (see gfx.js). Taken from the table page.

import ballOBJText from "@/assets/obj/Ball.obj?raw";
import {parseOBJ} from "@/lib/obj-mtl.js";
import {PObject} from "@/core/physics/PObject.js";
import {Sphere} from "@/core/physics/Sphere.js"
import {Vec3 as PVec3} from "@/core/math/Vec3.js";
import {TABLE_TOP_Y} from "./table.js"
import {LAYER, material} from "./gfx.js";

export const BALL_MASS = .160;
export const BALL_RADIUS = 0.028575;
export const BALL_Y = TABLE_TOP_Y + BALL_RADIUS;

// Glossy phenolic resin. The color itself comes from setBallStyle (LAYER.BALL).
const BALL_MATERIAL = material([1, 1, 1], 0.7, 80, LAYER.BALL);

/** Every triangle corner becomes: position (meters), normal, then BALL_MATERIAL. */
export function ballVertices() {
  const obj = parseOBJ(ballOBJText);
  const out = [];
  for (const tri of obj.triangles) {
    for (const c of tri.corners) {
      const p = obj.positions[c.p];
      const n = obj.normals[c.n];
      out.push(...p, ...n, ...BALL_MATERIAL);
    }
  }
  return out;
}

const TABLE_LENGTH = 2.225;
const PADDING = 0.25; // padding as radius multiplier
const spacing = BALL_RADIUS * (2 + PADDING);
//const rowPitch = spacing * Math.sqrt(3) / 2;

export const initialPosition = (id) => {
  if (id === 0) {
    return new PVec3(-TABLE_LENGTH / 4, BALL_Y, 0);
  }

  // 15 balls in the triangle
  let row = 1, mx = 0, remaining = id;
  while (remaining > row) {
    remaining -= row;
    row++;
  }
  mx = remaining - 1;
  const rowSize = row;

  const z = (mx - (rowSize - 1) / 2) * spacing;
  const x = (TABLE_LENGTH / 8) + (rowSize - 1) * spacing //* rowPitch; // technically wrong spot, but fits the model

  return new PVec3(x, BALL_Y, z);
};

const ballColors = [
  {r: 0.973, g: 0.973, b: 0.961, stripe: false}, // Cue Ball
  {r: 0.949, g: 0.769, b: 0.059, stripe: false}, // Yellow
  {r: 0.078, g: 0.294, b: 0.686, stripe: false}, // Blue
  {r: 0.765, g: 0.110, b: 0.141, stripe: false}, // Red
  {r: 0.361, g: 0.133, b: 0.510, stripe: false}, // Purple
  {r: 0.910, g: 0.384, b: 0.063, stripe: false}, // Orange
  {r: 0.094, g: 0.490, b: 0.227, stripe: false}, // Green
  {r: 0.439, g: 0.086, b: 0.149, stripe: false}, // Maroon
  {r: 0.086, g: 0.086, b: 0.102, stripe: false}, // Black
  {r: 0.949, g: 0.769, b: 0.059, stripe: true},  // Yellow (Repeats here)
  {r: 0.078, g: 0.294, b: 0.686, stripe: true},  // Blue
  {r: 0.765, g: 0.110, b: 0.141, stripe: true},  // Red
  {r: 0.361, g: 0.133, b: 0.510, stripe: true},  // Purple
  {r: 0.910, g: 0.384, b: 0.063, stripe: true},  // Orange
  {r: 0.094, g: 0.490, b: 0.227, stripe: true},  // Green
  {r: 0.439, g: 0.086, b: 0.149, stripe: true},  // Maroon
];

export function createBall(id) {
  const pos = initialPosition(id);
  const sphere = new Sphere(pos, BALL_RADIUS);
  return new PObject(sphere, pos, PVec3.Zero(), PVec3.Zero(), PVec3.Zero(), BALL_MASS, true);
}

export function createBalls(renderer) {
  const vertices = ballVertices();
  const balls = [];
  for (let i = 0; i < 16; i++) {
    const model = renderer.createObject(vertices);
    const {r, g, b, stripe} = ballColors[i];
    model.setBallStyle({color: [r, g, b], stripe, number: i});
    balls.push({
      model,
      physics: createBall(i),
      falling: false,
      pocketed: false
    });
  }

  return balls;
}

const POCKET_X = 0.985;
const POCKET_Z = 0.568;
const POCKET_RADIUS = 0.04;
export function createPockets() {
  const pockets = [];
  for (let i = 0; i < 6; i++) {
    const x = ((i % 3) - 1) * POCKET_X;
    const z = i >= 3 ? -POCKET_Z : POCKET_Z;
    const pos = new PVec3(x, BALL_Y - POCKET_RADIUS/2, z);

    const sphere = new Sphere(pos, POCKET_RADIUS);
    const phys = new PObject(sphere, pos, PVec3.Zero(), PVec3.Zero(), PVec3.Zero(), BALL_MASS, false);
    pockets.push(phys);
  }

  return pockets;
}
