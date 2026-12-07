# Capstone Project - Group 4

## Overview

A WebGPU solar-system scene viewed from the surface of its main planet. The
planet orbits a sun, 25 moons orbit the planet, and each moon has zero to three
smaller orbiting objects. Scene distances and sizes are stylized rather than
astronomically to scale.

Next to the viewer on the main planet is their spaceship.

## Current Features

- The main planet orbits the sun.
- The camera follows the planet and stays near its surface.
- WASD moves the viewer across the surface; Space jumps.
- Click the canvas to capture the pointer, then move the mouse to look around.
- Twenty-five moons orbit the main planet. Each moon has zero to three smaller
  orbiters, generated when the scene is created.
- The GUI controls orbital speed.
- The sun is represented by a sphere and used as the light position. The
  fragment shader applies ambient, diffuse, and specular lighting with fixed
  intensity; it does not currently add glow or distance-based light falloff.

## Project Structure

```text
src/
├── index.html          # HTML page and WebGPU canvas
├── aid.js              # Player movement and surface-camera helpers
├── geometry.js         # Builds planet meshes using procedural noise or a height map
├── main.js             # WebGPU initialization, scene setup, and render loop
├── scene.js            # Scene graph, object transforms, and orbit definitions
├── texture.js          # Generates surface textures, a height map, and mipmaps
└── shaders.wgsl        # GPU vertex and fragment shaders
```

## Scene Hierarchy

```text
Galaxy root
├── Sun
└── Planet orbit
    └── Planet position
        ├── Main planet
        └── Moon orbit (25)
            └── Moon position
                ├── Moon
                └── Orbiter orbit (0-3 per moon)
                    └── Orbiter position
                        └── Orbiter
```

The camera is calculated separately from the scene graph. `aid.js` updates the
viewer position and orientation, and `main.js` transforms the camera with the
main planet each frame.

## Implementation Notes

`main.js` initializes WebGPU, builds the render pipeline, updates orbit
transforms, and draws the scene. Its `createDrawableResources()` function walks
the scene tree and creates GPU resources for every node with a mesh.

`scene.js` defines `SceneNode`, which stores its parent, children, local and
world matrices, mesh, material, and texture index. `updateWorldMatrix()` uses
the column-major transform convention:

```text
worldMatrix = parentWorldMatrix * localMatrix
```

The `Mesh` class in `src/lib/webgpu.js` manages vertex and index buffers.
`geometry.js` uses the height map from `texture.js` to build the planet mesh.
Texture-array layer 0 is the cratered moon surface; layer 1 is the generated
main-planet surface.

## Extending the Scene

Add moons and orbiters in `createScene()` in `scene.js`. Put orbit pivots and
position nodes at the appropriate points in the hierarchy, then add their
orbit data to `moonOrbits` or `orbiterOrbits`. `main.js` updates those orbit
nodes before calling `root.updateWorldMatrix()`.