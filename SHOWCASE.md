# Changes made for the showcase

Each project in `projects/` is a snapshot of the team's repository at the commit
that was graded. Only the files the capstone scene needs were copied
(`src/lib`, the scene folder, and the assets it imports). This file lists every
change made to those snapshots. Anything not listed is exactly as the students
submitted it.

| Project | Source commit | Branch |
|---|---|---|
| group1 | `31c5e0f6e6c52cd9ab9965dcc69fb42dad5178b9` | main |
| group2 | `9f21be2440b9acac3ed68a8b13cf5d45f3c9adf4` | main |
| group3 | `24d453ec3ba9df8c69ece95eb627631be6d15fbf` | main |
| group4 | `ad4ed6a75e1157e163637978300a4121a5696a0b` | shadowMap |

## Changes that live outside the student code

- `vite.config.js` resolves each project's `@/` imports to that project's own
  `src/`, and points `/style.css` at the project's own stylesheet.
- `src/frames/groupN.css` is added to each project page so the canvas fills the
  showcase frame. It hides page titles and footers the showcase already shows.
- Group 1 loads `droidShaders.wgsl` at run time, which Vite can't see. The
  Vite config copies it into the build so the fetch works.

## Asset changes

- **Group 1:** seven texture photos (up to 5668 × 3779 and 16 MB) were scaled
  to at most 2048 px on the long side and re-saved as JPEG. 35 MB became 3 MB.
  The code sizes its GPU textures from the image, so no code changed.
- **Group 3:** the twenty texture images were 2048 or 4096 px PNGs, 712 MB in
  total. The code already shrank each one at load time (`getImage(url, n)`
  divides each side by 2ⁿ), so every image was pre-shrunk to that exact size.
  They now total 39 MB, and the scene looks the same.

## Code changes

- **Group 3**, `main.js`, `getImage()`: no longer shrinks the image, because
  the files are already at their final size (see above). Marked with a
  `Showcase:` comment.

## Still to do

- Group 1: replace the BB-8 helper droid model (`bb8.obj`/`bb8.mtl`). It is a
  Disney/Lucasfilm character.
- Confirm the licenses for Group 1's texture photos and Group 4's spaceship
  model. Confirm with Emily that all of Group 3's models and textures are
  original.
- Fixes from grading that visitors would notice: Group 1's zoom goes through
  the walls and the crystal's back facets look wrong; Group 2's cue strike
  speed depends on frame rate; Group 4's ship is out of view at the start.
  Each fix should be a separate commit, listed here.
