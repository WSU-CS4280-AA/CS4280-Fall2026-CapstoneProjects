// State shared between modules. Modules read and write this object instead of
// importing each other, so one person's file never depends on another's.

import { LIGHT_DROP, ROOM } from "./darrin/room.js";
import { Vec3 as PVec3 } from "@/core/math/Vec3.js";
import {BALL_MASS, initialPosition} from "@/assignments/A7-Capstone/ball.js";

const CUE_MASS = 0.50;

export const state = {
  light: {
    position: [0, ROOM.height - LIGHT_DROP, 0],
    color: [1.0, 0.95, 0.85],
    intensity: 1.6,
    ambient: 0.25,
  },

  eightBallEndsEarly: false,
  cueStrikeVariance: true,

  // Every ball on the table, the cue ball included. Whoever adds a ball pushes
  // an entry here; physics.js reads and updates them. Agree on the entry's
  // shape (position, velocity, radius, drawable, ...)
  balls: [],
  pockets: [],

  awaiting: false,
  ballsActive() {
    for (const ball of this.balls) {
      if (ball.pocketed || ball.falling) continue;
      if (ball.physics.velocity.length() > 0.0001)
        return true;
    }
    return false;
  },

  resetActiveScene() {
    state.balls.forEach((ball, i) => {
      ball.physics.velocity = PVec3.Zero();
      ball.physics.position = initialPosition(i);
      ball.physics.active = true;
      ball.falling = false;
      ball.pocketed = false;
    });
  },

  cueHit(yaw, acceleration) {
    const variance = this.cueStrikeVariance
      ? (Math.random()-0.5) * 0.005 * acceleration
      : 0;
    const dir = new PVec3(
      Math.cos(yaw + variance),
      0,
      Math.sin(yaw + variance)
    ).normalize();

    const force = CUE_MASS * acceleration / BALL_MASS * 0.001;
    let v = this.balls[0].physics.velocity;
    v = PVec3.add(v, dir.scale(force))
    this.balls[0].physics.velocity = v;
    this.awaiting = true;
  }
};
