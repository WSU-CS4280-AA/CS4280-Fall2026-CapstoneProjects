// OWNER: Darrin
// The room (floor, four walls, ceiling) and the ceiling lamp,
// as triangle corners in the shared vertex format (see gfx.js).

import { LAYER, material, quad, sphere } from "../gfx.js";

// Room size in meters (the table OBJ is converted to meters). y is up, the floor
// is y = 0, and the room is centered on the origin in x and z.
export const ROOM = {
  width: 12, // x extent
  depth: 16, // z extent
  height: 4, // ceiling height
};

// The light hangs from the ceiling this far down (the lamp's stem length).
export const LIGHT_DROP = 0.45;

// Kd is a tint on the room textures.
const FLOOR = material([1, 1, 1], 0.45, 48, LAYER.FLOOR); // varnished wood: tight, fairly strong highlight
const WALL = material([0.95, 0.92, 0.88], 0.05, 8, LAYER.PLASTER); // matte plaster
const CEILING = material([1, 1, 1], 0.03, 8, LAYER.PLASTER);
const BULB = material([1, 1, 1], 0, 1, LAYER.EMISSIVE);
const STEM = material([0.1, 0.1, 0.1], 0.3, 32);

/** Floor, walls and ceiling, in world space. Normals point into the room. */
export function roomVertices() {
  const x = ROOM.width / 2;
  const z = ROOM.depth / 2;
  const h = ROOM.height;
  const out = [];
  quad(out, [-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z], [0, 1, 0], FLOOR);
  quad(out, [-x, h, -z], [x, h, -z], [x, h, z], [-x, h, z], [0, -1, 0], CEILING);
  quad(out, [-x, 0, -z], [x, 0, -z], [x, h, -z], [-x, h, -z], [0, 0, 1], WALL); // back  (z = -D/2)
  quad(out, [x, 0, z], [-x, 0, z], [-x, h, z], [x, h, z], [0, 0, -1], WALL); // front (z = +D/2)
  quad(out, [-x, 0, z], [-x, 0, -z], [-x, h, -z], [-x, h, z], [1, 0, 0], WALL); // left  (x = -W/2)
  quad(out, [x, 0, -z], [x, 0, z], [x, h, z], [x, h, -z], [-1, 0, 0], WALL); // right (x = +W/2)
  return out;
}

/**
 * The lamp, built around the bulb's center: a glowing bulb plus a stem up to
 * the ceiling. Place it with setModel(translate(...state.light.position)).
 */
export function lampVertices() {
  const out = [];
  sphere(out, 0.12, BULB);
  const w = 0.015;
  const t = LIGHT_DROP;
  quad(out, [-w, 0, -w], [w, 0, -w], [w, t, -w], [-w, t, -w], [0, 0, -1], STEM);
  quad(out, [w, 0, -w], [w, 0, w], [w, t, w], [w, t, -w], [1, 0, 0], STEM);
  quad(out, [w, 0, w], [-w, 0, w], [-w, t, w], [w, t, w], [0, 0, 1], STEM);
  quad(out, [-w, 0, w], [-w, 0, -w], [-w, t, -w], [-w, t, w], [-1, 0, 0], STEM);
  return out;
}
