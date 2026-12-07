// A dotted aiming line from the cue's tip, along the cue, down to the felt.
//
// The cue's model matrix (poolCue.js) puts the tip at the origin with local +x
// pointing back toward the butt, so the line is simply a row of dots along local
// -x, drawn with the cue's own matrix. That way it turns with the yaw for free.
// Because the cue tilts down by `pitch`, the line passes through the cue ball's
// center and reaches the felt BALL_RADIUS / sin(pitch) past it.

import { LAYER, material, sphere } from "./gfx.js";
import { BALL_RADIUS, cueModelMatrix } from "./poolCue.js";
import { state } from "./state.js";

const DOT_RADIUS = 0.003; // meters
const DOT_SPACING = 0.02; // center to center
const DOT = material([1, 1, 1], 0, 1, LAYER.EMISSIVE); // unlit, in the light's color

/** Dots along local -x, from just past the tip to `length`. */
function aimLineVertices(length) {
  const out = [];
  for (let x = DOT_SPACING; x <= length + 1e-6; x += DOT_SPACING) {
    const dot = [];
    sphere(dot, DOT_RADIUS, DOT, 6, 8);
    for (let i = 0; i < dot.length; i += 12) dot[i] -= x; // shift along -x
    out.push(...dot);
  }
  return out;
}

/** Tip-to-felt length for a pose: to the ball's center, then on down to the felt. */
function lineLength({ distance, pitch }) {
  return distance + BALL_RADIUS / Math.sin(pitch);
}

/**
 * Creates the aim line for a cue (see createCue).
 *   aim.object     add this to the list passed to renderer.drawAll
 *   aim.update()   once per frame, after cue.update: follows the cue and hides the
 *                  line while the cue strikes or balls are still rolling
 */
export function createAimLine(renderer, cue) {
  // Built for the cue's resting pose. Only yaw and target change while aiming,
  // and the cue's matrix already takes care of those.
  const object = renderer.createObject(aimLineVertices(lineLength(cue.pose)));
  return {
    object,
    update() {
      object.visible = !cue.playing && !state.ballsActive();
      if (object.visible) object.setModel(cueModelMatrix(cue.pose));
    },
  };
}
