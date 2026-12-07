// A7 Capstone: the entry point.
/*
Ren:
- The table and the pool cue, including dimensions, textures, and movement.
- GUI: Speed controls and direction of the pool cue.

Darrin:
- The room, the cue ball, textures of them, and lighting/shading of the scene.
- Collision detection.
- GUI: Light rotation.

Lucas:
- The colorful balls, their colors, and textures.
- Majority of the physics calculations of ball collision and resulting movement.

Group:
- Physics calculations for each ball, against the table corners, and friction against the table.
*/

// Everything is drawn by one pipeline (gfx.js + shaders.wgsl). To add something:
//   1. Build its triangle corners in a file of your own (like room.js / table.js).
//   2. renderer.createObject(vertices) below; if it moves, call setModel() on it
//      every frame with a matrix from transform.js.
//   3. Add a GUI folder with a createGUI(gui, state) function (like lightGui.js).

import GUI from "lil-gui";
import { animate, initializeWebGPU } from "@/lib/webgpu.js";
import { createCamera } from "./camera/camera.js";
import { createGUI as createLightGUI } from "./darrin/lightGui.js";
import { lampVertices, roomVertices } from "./darrin/room.js";
import { createRoomTextures } from "./darrin/roomTextures.js";
import { createBallTexture } from "./ballTexture.js";
import { createRenderer } from "./gfx.js";
import { state } from "./state.js";
import { tableVertices } from "./table.js";
import { createTableTextures, TABLE_TEXTURE_LAYERS, TABLE_TEXTURE_SCALE } from "./tableTexture.js";
import * as Transform from "./transform.js";
import { createCue, createCueGUI } from "./poolCue.js";
import { createAimLine } from "./aimLine.js";
import * as Mat4 from "@/lib/math/mat4.js";
import { BALL_Y, createBalls, createPockets, initialPosition } from "@/assignments/A7-Capstone/ball.js";
import { PScene } from "@/core/physics/PScene.js";
import { Vec3 as PVec3 } from "@/core/math/Vec3.js"
import { BALL_RADIUS } from "./ball.js";

const FIXED_DT = 1 / 120; // physics step (seconds)
const MAX_FRAME_DT = 0.1; // after a stall (tab switch), don't try to catch up in one go
const physicsScene = new PScene();

// Physics goes in fixedUpdate (fixed 1/120 s slices, so fast balls can't skip
// through each other); everything else per frame in update.
function fixedUpdate(_dt) {
  physicsScene.scenePhysics();
  state.balls.forEach(ball => {
    if (!ball.physics) return;
    ball.model.setModel(Mat4.multiply(
      Transform.translate(...ball.physics.position.toArray()),
      Transform.fromEulerZYX(...ball.physics.rotation.toArray())
    ));

    if (ball.falling) {
      const pos = ball.physics.position;
      const yMin = BALL_Y - (BALL_RADIUS * 3);
      ball.physics.position = new PVec3(pos.x, Math.max(pos.y - 0.001, yMin), pos.z);

      if (ball.physics.position.y === yMin) {
        ball.falling = false;
        ball.pocketed = true;
      }
      return;
    }
    if (ball.pocketed) return;

    state.pockets.forEach(pocket => {
      if (physicsScene.testCollision(ball.physics, pocket)) {
        ball.physics.position = PVec3.lerp(ball.physics.position, pocket.position, 0.5)
        ball.physics.position.y = BALL_Y;
        ball.falling = true;
        ball.physics.active = false;
      }
    })
  });
}

async function init() {
  const { canvas, device, context, format } = await initializeWebGPU("gpu-canvas");

  const renderer = createRenderer(device, format, {
    textures: {
      table: createTableTextures(device).view,
      room: createRoomTextures(device),
      ball: await createBallTexture(device),
    },
    // Meters per texture repeat: cloth, table wood, floor wood, plaster.
    repeats: [
      TABLE_TEXTURE_SCALE.clothMetersPerRepeat,
      TABLE_TEXTURE_SCALE.woodMetersPerRepeat,
      3,
      4,
    ],
  });

  // Static scene: the table and the room share one object (identity model matrix).
  const staticScene = renderer.createObject([
    ...tableVertices(TABLE_TEXTURE_LAYERS),
    ...roomVertices(),
  ]);
  const lamp = renderer.createObject(lampVertices());
  const objects = [staticScene, lamp];

  // Balls and Pockets
  state.balls.push(...createBalls(renderer));
  objects.push(...state.balls.map(x => x.model));
  state.pockets.push(...createPockets());

  // Pool Cue
  const cue = createCue(renderer, { target: state.balls[0].physics.position.toArray() });
  objects.push(cue.object);
  const aimLine = createAimLine(renderer, cue);
  objects.push(aimLine.object);

  // Physics Setup
  physicsScene.objects.push(...state.balls.map(x => x.physics));
  physicsScene.edges.push(
    new PVec3(-0.98552, Infinity, Infinity),
    new PVec3(0.98552, Infinity, Infinity),
    new PVec3(Infinity, Infinity, -0.56642),
    new PVec3(Infinity, Infinity, 0.56642),
  );

  // GUI
  const gui = new GUI({ title: "Controls" });
  let cueGui; // set below; the camera's drag callback only runs after that
  const camera = createCamera(canvas, gui, (dYaw) => {
    if (cue.playing) return;
    let deg = ((cue.pose.yaw + dYaw) * 180) / Math.PI;
    deg = ((((deg + 180) % 360) + 360) % 360) - 180; // wrap into the slider's range
    cueGui.controllers[0].setValue(deg);
  });
  const lightGui = createLightGUI(gui, state);

  const stateGui = gui.addFolder("Scene Options");
  stateGui.add(state, "cueStrikeVariance").name("Add random variance to cue strikes");
  stateGui.add(state, "eightBallEndsEarly").name("Reset on early 8-ball");


  cueGui = createCueGUI(gui, cue);
  cueGui.add({ reset: () => {
      state.resetActiveScene();
      cueGui.controllers[0].setValue(0);
      cueGui.controllers[1].setValue(3);
      cue.setPose({ target: state.balls[0].physics.position.toArray() });
    }}, "reset").name("Reset");

  let accumulator = 0;
  animate({
    canvas,
    device,
    context,
    fpsElementId: "fps-label",
    clearColor: { r: 0.02, g: 0.02, b: 0.03, a: 1 },
    onFrame: ({ renderPass, aspect, dt }) => {
      accumulator += Math.min(dt, MAX_FRAME_DT);
      while (accumulator >= FIXED_DT) {
        cue.update(dt);
        aimLine.update();
        fixedUpdate(FIXED_DT);
        accumulator -= FIXED_DT;
      }

      if (state.awaiting && !state.ballsActive())
      {
        state.awaiting = false;
        state.balls[0].physics.velocity = PVec3.Zero();
        cue.setPose({ target: state.balls[0].physics.position.toArray() });
      }
      cueGui.controllers[2].disable(state.ballsActive());

      // Scratch: cue ball is reset to initial position.
      const cueBall = state.balls[0];
      if (cueBall.pocketed === true && cueBall.falling === false) {
        cueBall.physics.position = initialPosition(0);
        cueBall.physics.active = true;
        cueBall.falling = false;
        cueBall.pocketed = false;
        cue.setPose({ target: cueBall.physics.position.toArray() });
        cue.update(dt);
        aimLine.update();
      }

      // Early 8-ball end
      if (state.balls[8].pocketed === true && state.balls.filter(x => x.pocketed).length < 14) {
        cueGui.controllers[3].object.reset();
      }

      const { viewProj, eye } = camera.update(dt, aspect, cue.pose);
      lamp.setModel(Transform.translate(...state.light.position));

      renderer.updateScene({ viewProj, eye, light: state.light });
      renderer.drawAll(renderPass, objects);
      },
  });
}

init().catch((err) => {
  console.error(err);
  document
    .querySelector("header")
    .insertAdjacentHTML("beforeend", `<p class="text-red-400 text-sm mt-2">${err.message}</p>`);
});
