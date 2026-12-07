// OWNER: Ren
// The pool cue: geometry, resting pose, and (later) its animation.
// Self-contained: main.js only needs the three lines shown at the bottom of this file.
//
// Units are meters, y is up, and the table is assumed to be centered on x = 0, z = 0
// with the floor at y = 0 (that is how table.js places it). The table's long axis is x.

import { material, quad } from "./gfx.js";
import { state } from "./state.js";

// ---------------------------------------------------------------------------
// Where the cue ball will be (from the table's dimensions, converted to meters)
// ---------------------------------------------------------------------------

const INCH = 0.0254;
const FELT_Y = 32.953 * INCH; // top of the felt
export const BALL_RADIUS = (2.25 / 2) * INCH; // standard pool ball
const HALF_LENGTH = (77.6 / 2) * INCH; // half of the playing area, along x

// Center of one half of the table: x = -HALF_LENGTH / 2 is the head half.
// For the other half use +HALF_LENGTH / 2 and add Math.PI to the pose's yaw.
// Once the cue ball exists in state.balls, pass its position as `target` instead.
export const CUE_BALL_POSITION = [-HALF_LENGTH / 2, FELT_Y + BALL_RADIUS, 0];

// ---------------------------------------------------------------------------
// Cue shape: a chain of tapered cylinders, built along +x with the tip at x = 0
// ---------------------------------------------------------------------------

const SEGMENTS = 24; // sides around the cue (keep it even)

// [startX, endX, startRadius, endRadius, material]
const TIP = material([0.15, 0.3, 0.55], 0.1, 8); // chalked leather tip
const FERRULE = material([0.92, 0.9, 0.85], 0.3, 32); // white ferrule
const SHAFT = material([0.82, 0.68, 0.45], 0.25, 24); // light maple
const JOINT = material([0.7, 0.7, 0.72], 0.7, 64); // metal joint ring
const BUTT = material([0.22, 0.1, 0.05], 0.3, 32); // dark wood
const BUMPER = material([0.03, 0.03, 0.03], 0.05, 8); // rubber end cap

export const CUE_LENGTH = 58 * INCH; // 1.473 m

const SECTIONS = [
  [0.0, 0.012, 0.0062, 0.0062, TIP],
  [0.012, 0.037, 0.0065, 0.0065, FERRULE],
  [0.037, 0.78, 0.0066, 0.0108, SHAFT],
  [0.78, 0.795, 0.0112, 0.0112, JOINT],
  [0.795, CUE_LENGTH - 0.015, 0.0112, 0.015, BUTT],
  [CUE_LENGTH - 0.015, CUE_LENGTH, 0.015, 0.015, BUMPER],
];

// A quad whose corners are reordered, if needed, so it faces along `normal`.
function facingQuad(out, p0, p1, p2, p3, n, mat) {
  const u = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
  const v = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
  const c = [
    u[1] * v[2] - u[2] * v[1],
    u[2] * v[0] - u[0] * v[2],
    u[0] * v[1] - u[1] * v[0],
  ];
  if (c[0] * n[0] + c[1] * n[1] + c[2] * n[2] < 0)
    quad(out, p3, p2, p1, p0, n, mat);
  else quad(out, p0, p1, p2, p3, n, mat);
}

/** The cue's triangle corners in its own space: tip at the origin, butt toward +x. */
export function cueVertices() {
  const out = [];
  const ring = (x, r, i) => {
    const t = (2 * Math.PI * i) / SEGMENTS;
    return [x, r * Math.cos(t), r * Math.sin(t)];
  };

  for (const [x0, x1, r0, r1, mat] of SECTIONS) {
    // Sides. The normal tilts a little along the axis where the radius changes.
    const len = Math.hypot(x1 - x0, r1 - r0);
    for (let i = 0; i < SEGMENTS; i++) {
      const tm = (2 * Math.PI * (i + 0.5)) / SEGMENTS;
      const n = [
        -(r1 - r0) / len,
        ((x1 - x0) / len) * Math.cos(tm),
        ((x1 - x0) / len) * Math.sin(tm),
      ];
      facingQuad(
        out,
        ring(x0, r0, i),
        ring(x0, r0, i + 1),
        ring(x1, r1, i + 1),
        ring(x1, r1, i),
        n,
        mat,
      );
    }
  }

  // End caps, two segments per quad (center + three rim points is a convex quad).
  const cap = (x, r, nx, mat) => {
    for (let i = 0; i < SEGMENTS; i += 2) {
      facingQuad(
        out,
        [x, 0, 0],
        ring(x, r, i),
        ring(x, r, i + 1),
        ring(x, r, i + 2),
        [nx, 0, 0],
        mat,
      );
    }
  };
  cap(0, SECTIONS[0][2], -1, SECTIONS[0][4]);
  cap(CUE_LENGTH, SECTIONS.at(-1)[3], 1, SECTIONS.at(-1)[4]);
  return out;
}

// ---------------------------------------------------------------------------
// Pose: where the cue is and which way it points
// ---------------------------------------------------------------------------

/**
 * Resting pose, aiming at the cue ball from the head end.
 *   target   : the point the cue aims at (the cue ball's center)
 *   yaw      : heading in the table plane, radians. 0 aims along +x (toward the foot).
 *   pitch    : how far the tip is tilted down, radians (the butt is higher than the tip)
 *   distance : from the tip to `target`, along the cue's line
 *
 * With these numbers the tip is 0.55 m from the ball, about 14 cm above its center and
 * past the head rail, about 10 cm above the rail top. The whole cue stays over the rail
 * or off the table, so rolling balls cannot touch it.
 */
export const DEFAULT_POSE = {
  target: CUE_BALL_POSITION,
  yaw: 0,
  pitch: (15 * Math.PI) / 180,
  distance: 0.55,
};

/** Model matrix (column-major, same layout as transform.js) for a pose. */
export function cueModelMatrix(pose = {}) {
  const { target, yaw, pitch, distance } = { ...DEFAULT_POSE, ...pose };
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);

  // Direction from the tip to the ball, and its opposite (from the tip to the butt).
  const aim = [Math.cos(yaw) * cp, -sp, Math.sin(yaw) * cp];
  const bx = -aim[0],
    by = -aim[1],
    bz = -aim[2];

  // Local x -> butt direction, local z -> horizontal sideways, local y -> the remaining axis.
  let zx = -bz,
    zz = bx;
  const zl = Math.hypot(zx, zz);
  zx /= zl;
  zz /= zl;
  const yx = 0 * bz - zz * by;
  const yy = zz * bx - zx * bz;
  const yz = zx * by - 0 * bx;

  const tx = target[0] + bx * distance;
  const ty = target[1] + by * distance;
  const tz = target[2] + bz * distance;

  // biome-ignore format: visually align the matrix as a 4x4 grid
  return new Float32Array([
    bx,
    by,
    bz,
    0,
    yx,
    yy,
    yz,
    0,
    zx,
    0,
    zz,
    0,
    tx,
    ty,
    tz,
    1,
  ]);
}

// ---------------------------------------------------------------------------
// The cue object and its "hit" animation
// ---------------------------------------------------------------------------

// Seconds at speed 1: a quick strike into the ball, then a slower return.
const STRIKE_SECONDS = 0.22;
const RETURN_SECONDS = 0.55;

/**
 * Creates the cue object.
 *   cue.object        add this to the list passed to renderer.drawAll
 *   cue.setPose(...)  change the pose directly
 *   cue.hit()         play the strike: the tip moves along its line until it touches the
 *                     ball's edge, then returns to where it started
 *   cue.update(dt)    call once per frame (dt in seconds)
 *   cue.speed         playback speed multiplier (1 = normal)
 */
export function createCue(renderer, pose = {}) {
  const object = renderer.createObject(cueVertices());
  const cue = {
    object,
    pose: { ...DEFAULT_POSE, ...pose },
    speed: 3,
    playing: false,
    time: 0, // seconds into the animation, at speed 1
    restDistance: 0, // the tip's distance from the ball when the hit started
    lastDistance: 0, // previous distance in update loop
    struck: false, // true once the tip has reached the ball

    setPose(changes) {
      Object.assign(cue.pose, changes);
      object.setModel(cueModelMatrix(cue.pose));
    },

    hit() {
      if (cue.playing) return; // ignore clicks while a hit is still playing
      cue.playing = true;
      cue.time = 0;
      cue.struck = false;
      cue.restDistance = cue.pose.distance;
    },

    update(dt) {
      if (!cue.playing) return;
      cue.time += Math.min(dt, 0.1) * cue.speed;
      const contact = BALL_RADIUS; // the tip touches the ball's surface at this distance
      // Land exactly on the ball for one frame, even if a long frame would step past it.
      if (!cue.struck && cue.time >= STRIKE_SECONDS) {
        cue.struck = true;
        state.cueHit(cue.pose.yaw, Math.abs((cue.pose.distance - cue.lastDistance) / dt));
        cue.time = STRIKE_SECONDS;
        cue.setPose({ distance: contact });
        return;
      }
      if (cue.time >= STRIKE_SECONDS + RETURN_SECONDS) {
        cue.playing = false;
        cue.setPose({ distance: cue.restDistance });
        return;
      }
      let distance;
      if (cue.time < STRIKE_SECONDS) {
        const u = cue.time / STRIKE_SECONDS; // speeds up into the ball
        distance = cue.restDistance + (contact - cue.restDistance) * u * u;
      } else {
        const u = (cue.time - STRIKE_SECONDS) / RETURN_SECONDS; // eases back out
        distance =
          contact + (cue.restDistance - contact) * (1 - (1 - u) * (1 - u));
      }
      cue.lastDistance = cue.pose.distance;
      cue.setPose({ distance });
    },
  };
  cue.setPose({});
  return cue;
}

/** Adds a "Pool Cue" folder with a speed slider and a Hit button to the end of the panel. */
export function createCueGUI(gui, cue) {
  // If the defaults for the controls are changed, they need to updated in main.js near the state.resetActiveScene call too!
  const folder = gui.addFolder("Pool Cue");
  folder.add({yaw: 0}, "yaw", -180, 180, 0.25).name("Yaw").onChange(value => {
    cue.setPose({yaw: value * Math.PI / 180});
  });
  folder.add(cue, "speed", 0.2, 3, 0.05).name("Power");
  folder.add({ hit: () => {
    cue.hit();
    folder.controllers[2].disable()
    } }, "hit").name("Hit");
  return folder;
}

// To add the cue in main.js:
//   import { createCue, createCueGUI } from "./poolCue.js";
//   const cue = createCue(renderer);
//   const objects = [staticScene, lamp, cue.object];
//   createCueGUI(gui, cue);          // after the other createGUI calls, so it is last
//   cue.update(dt);                  // inside onFrame, before drawAll
