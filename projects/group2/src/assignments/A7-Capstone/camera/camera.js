// The camera: orbits the middle of the table. Drag to orbit, scroll to zoom,
// and a "Camera" GUI folder with an auto-rotate checkbox.
// "Follow cue" mode instead stands behind the pool cue, looking down its line
// at the cue ball; it turns with the cue's yaw (drag left/right turns the cue; drag up/down and zoom still work).

import { multiply } from "@/lib/math/mat4.js";
import { OrbitController } from "@/lib/webgpu.js";
import { ROOM } from "../darrin/room.js";
import { TABLE_TOP_Y } from "../table.js";
import { lookAt, perspective } from "../transform.js";

// Camera settings (change these to move the camera)
const START_DISTANCE = 2.8; // meters from the middle of the table
const START_ANGLE = Math.PI / 4; // looking down at 45 degrees
const MIN_DISTANCE = 1.5; // closest zoom
const MAX_DISTANCE = 4.4; // farthest zoom
const CEILING_GAP = 0.4; // keep the camera at least this far below the ceiling
const FOV_Y = (45 * Math.PI) / 180;
const AUTO_ROTATE_SPEED = 0.4;

// Follow-cue mode
const FOLLOW_DISTANCE = 1.1; // meters behind the cue ball
const FOLLOW_ANGLE = 0.35; // a low look along the cue (radians above the table)
const FOLLOW_MIN_DISTANCE = 0.5;
const FOLLOW_MAX_DISTANCE = 2.5;
const FOLLOW_SPEED = 6; // how fast the camera catches up (higher = snappier)

// Shortest signed angle from a to b, in (-PI, PI].
const angleDelta = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export function createCamera(canvas, gui, onYawDrag) {
  const tableCenter = [0, TABLE_TOP_Y, 0];
  const target = [...tableCenter]; // eased toward the cue ball in follow mode
  const controller = new OrbitController(canvas, {
    distance: START_DISTANCE,
    rotX: START_ANGLE,
    rotY: 0.6,
  });
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      controller.distance *= Math.exp(e.deltaY * 0.001);
    },
    { passive: false },
  );

  const settings = { followCue: true, autoRotate: false };

  // In follow mode a horizontal drag turns the cue instead of orbiting. The
  // controller has already applied the drag to rotY, so undo that part here.
  let dragX = 0;
  canvas.addEventListener("pointerdown", (e) => {
    dragX = e.clientX;
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!controller.isDragging) return;
    const dx = e.clientX - dragX;
    dragX = e.clientX;
    if (!settings.followCue || !onYawDrag) return;
    controller.rotY -= dx * 0.01;
    onYawDrag(-dx * 0.01); // camera sits behind the cue: yaw moves opposite to rotY
  });
  const folder = gui.addFolder("Camera");
  const autoRotate = folder.add(settings, "autoRotate").name("Auto-rotate");
  const useFollowView = (follow) => {
    controller.distance = follow ? FOLLOW_DISTANCE : START_DISTANCE;
    controller.rotX = follow ? FOLLOW_ANGLE : START_ANGLE;
    autoRotate.disable(follow);
  };
  folder.add(settings, "followCue").name("Follow cue").onChange(useFollowView);
  useFollowView(settings.followCue);

  return {
    /** cuePose: the cue's { target, yaw } (see poolCue.js), used in follow mode. */
    update(dt, aspect, cuePose) {
      const follow = settings.followCue && cuePose;
      const ease = 1 - Math.exp(-FOLLOW_SPEED * dt);
      const goal = follow ? cuePose.target : tableCenter;
      for (let i = 0; i < 3; i++) target[i] += (goal[i] - target[i]) * ease;

      if (follow) {
        // The cue points along (cos yaw, 0, sin yaw); stand on the opposite side.
        const behind = Math.atan2(-Math.cos(cuePose.yaw), -Math.sin(cuePose.yaw));
        controller.rotY += angleDelta(controller.rotY, behind) * ease;
      } else if (settings.autoRotate && !controller.isDragging) {
        controller.rotY += dt * AUTO_ROTATE_SPEED;
      }

      // Keep the camera inside the room: pitch above the floor, and never
      // farther out than the ceiling allows at this pitch.
      controller.rotX = Math.min(Math.max(controller.rotX, 0.05), 1.3);
      const ceilingLimit = (ROOM.height - CEILING_GAP - target[1]) / Math.sin(controller.rotX);
      controller.distance = Math.min(
        Math.max(controller.distance, follow ? FOLLOW_MIN_DISTANCE : MIN_DISTANCE),
        follow ? FOLLOW_MAX_DISTANCE : MAX_DISTANCE,
        ceilingLimit,
      );

      const { rotX: pitch, rotY: yaw, distance } = controller;
      const eye = [
        target[0] + distance * Math.cos(pitch) * Math.sin(yaw),
        target[1] + distance * Math.sin(pitch),
        target[2] + distance * Math.cos(pitch) * Math.cos(yaw),
      ];
      const view = lookAt(eye, target, [0, 1, 0]);
      const proj = perspective(FOV_Y, aspect, 0.05, 50);
      return { viewProj: multiply(proj, view), eye };
    },
  };
}
