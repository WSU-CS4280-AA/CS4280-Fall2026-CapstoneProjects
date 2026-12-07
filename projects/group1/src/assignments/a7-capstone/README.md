# Hextech Containment Core — CS 4280 Capstone

## Premise
Inside an arcane Piltover research laboratory, three nested brass gimbal rings suspend and stabilize an unstable Hextech crystal core while the viewer regulates resonance output to prevent an overload.

---

## Controls & Interaction
* **Orbit Camera (`Left-Click + Drag`):** Rotate horizontally and vertically around the central workbench.
* **Zoom (`Scroll Wheel`):** Zoom smoothly toward or away from the containment assembly (clamped between `2.0` and `11.0` units).
* **Controls Panel (Top-Right `lil-gui`):**
  * **`Crystal Instability:` (`0` – `10`):** Controls the arcane destabilization of the Hextech crystal. Increasing instability accelerates the gimbal ring rotation, amplifies ring wobble, introduces high-frequency positional and rotational jitter to the crystal, pulses its scale, shifts its color from Hextech cyan through arcane violet to overload red, and updates the live top-left **Piltover HUD Telemetry Bar** (`RESONANCE: STABLE` $\rightarrow$ `WARNING: FLUCTUATING` $\rightarrow$ `CRITICAL: OVERLOAD`).
  * **`Surprise` (`bb8` toggle):** Activates an autonomous lab patrol droid that follows a closed arc-length-parameterized Cardinal spline track around the workbench.

---

## Minimum Requirements Breakdown

1. **Camera (`camera/OrbitCamera.js`, `math/mat4.js`):**
   * Implements a perspective projection camera (`mat4.perspective`) paired with an interactive `OrbitController` (`OrbitCamera.js`). Eye position is computed from spherical coordinates (radius, clamped elevation, and azimuth) looking at the workbench core (`[0, 1.2, 0]`).
2. **Meshes (`scene/meshBuilds.js`, `main.js`, `bb8.obj`, `bb8.mtl`):**
   * Loads the multi-part `bb8.obj` model and its `bb8.mtl` material definitions using `lib/obj-mtl.js`, normalizing its bounding box to unit scale (`fitToUnitBox`).
   * Procedurally generates custom indexed geometry with outward surface normals in `scene/meshBuilds.js`: UV-mapped 3D cubes (`createPlaceholderCube`), hollow 3D gimbal rings (`createPlaceholderRing`), a faceted 16-triangle Hextech crystal (`createCrystal`), a UV-mapped sphere (`createSphere`), and a diamond lab window (`createWindow`).
3. **Scene Graph (`scene/SceneNode.js`, `scene/buildHextechScene.js`):**
   * Custom `SceneNode` class (`SceneNode.js`) computes local TRS matrices ($T \cdot R_z \cdot R_y \cdot R_x \cdot S$) and recursively propagates `worldMatrix` and `normalMatrix` (`transpose(inverse(M))`) down the tree.
   * Implements a 4-level parent-child hierarchy in `buildHextechScene.js`: `LabRoot` (Level 0) $\rightarrow$ `Workbench` (Level 1) $\rightarrow$ `OuterBrassRing` (Level 2) $\rightarrow$ `MiddleRunicRing` & `InnerRunicRing` (Level 3), alongside `HexTechCrystal` suspended at the ring center and peripheral lab props (`dresser` with drawers/knobs, `SphereCheck` with child lens, walls, pipes, and door).
4. **Lighting & Shading (`shaders.wgsl`, `main.js`):**
   * Uses a dynamic point light tracked directly to the Hextech crystal's live world-space position (`nodes.crystal.worldMatrix`) combined with an overhead directional key light and ambient floor term in WGSL fragment shaders (`shaders.wgsl` and `PREVIEW_WGSL`).
5. **Texture Mapping & Mipmaps (`textures.js`, `shaders.wgsl`, `scene/meshBuilds.js`):**
   * Maps image textures (brick walls, stone floor, wood workbench, and stained-glass window) onto meshes using explicit `(u, v)` texture coordinates in `meshBuilds.js` and `textureSample` in `shaders.wgsl`.
   * Allocates full mip chains (`mipLevelCount = floor(log2(max(width, height))) + 1`), generates downsampled mip levels on the GPU via a full-screen blit render pass (`generateMipmaps` in `textures.js`), and samples with trilinear filtering (`mipmapFilter: "linear"`) and `maxAnisotropy: 4` to eliminate minification aliasing on distant walls and floors.
6. **Animation & Interaction (`main.js`, `index.html`):**
   * All ring rotations, crystal hover/jitter/pulse animations, and BB-8's constant-speed Cardinal spline traversal are driven frame-rate independently using delta time (`dt`) and elapsed `time` inside `onFrame`.
   * Interactive `lil-gui` controls dynamically alter both the 3D scene behavior and the DOM-based Piltover telemetry readout in `index.html`.

---

## Outside Assets & Credits
* **Textures:** Brick, stone/cobblestone, wood, and glass surface textures.
* **3D Model:** `bb8.obj` and `bb8.mtl` droid mesh and material definitions. Both were built from a basic Google Gemini Python Script, adjusted to our preferences. BB8 is copyright LucasFilm, Disney, used as a base, under the Education Use (Fair Use), specially for educational purposes. 
* **Libraries:** `lil-gui` for the interactive control panel; Google Fonts (`Cinzel`, `JetBrains Mono`, `Plus Jakarta Sans`) for the Arcane HUD typography.

---

## Contributions

| Team Member | Contributions |

| **Mauri Nicholls** | Added basic layout, 4-level scene graph architecture (`SceneNode.js`, `buildHextechScene.js`), `OrbitCamera.js` perspective orbit/zoom controller, interactive `Crystal Instability` physics/color/pulse animation, Piltover telemetry HUD (`index.html` & `main.js` sync), and debugging. |
| **Rachel Cottle** | Custom procedural mesh builders (`meshBuilds.js` — faceted crystal, gimbal rings, window, sphere), `bb8.obj` / `bb8.mtl` loader integration and shader (`droidShaders.wsgl`), and closed Cardinal spline arc-length patrol path (`main.js`). |
| **Sadie Judd** | WGSL shader pipeline (`shaders.wgsl`), UV coordinate mapping, texture loading (`textures.js`), lab environmental props, and point-light tracking integration. |