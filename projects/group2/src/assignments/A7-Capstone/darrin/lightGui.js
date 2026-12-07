// OWNER: Darrin
// The "Light" section of the GUI: moves the light between spots on the
// ceiling. Edits state.light.position (x and z; the height stays on the ceiling).

import { ROOM } from "./room.js";

// Where the light can hang, as [x, z] on the ceiling. Axes are the world's
// (left = -x, right = +x, front = +z, back = -z), not the camera's.
const SPOTS = {
  Middle: [0, 0],
  Left: [-ROOM.width / 3, 0],
  Right: [ROOM.width / 3, 0],
  Front: [0, ROOM.depth / 3],
  Back: [0, -ROOM.depth / 3],
};

/** @param {import("lil-gui").default} gui the shared GUI; adds its own folder */
export function createGUI(gui, state) {
  const folder = gui.addFolder("Light");
  const choice = { position: "Middle" };

  folder
    .add(choice, "position", Object.keys(SPOTS))
    .name("Position")
    .onChange((name) => {
      const [x, z] = SPOTS[name];
      state.light.position[0] = x;
      state.light.position[2] = z;
    });

  return folder;
}
