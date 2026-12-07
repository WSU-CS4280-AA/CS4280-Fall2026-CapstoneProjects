# Project Overview

## Scene Premise
The scene is a dungeon that the player must escape. The player spawns in a prison cell at the bottom of the map and must interact with the cell door to move further. Once outside the first cell the player can move down the hall but is barred from the exit by a large set of teeth. In order to escape the dungeon the player must find the key. The player can turn left down the hall to find a secondary cell where a skeleton key can be found. The player can interact with the skeleton key and pick it up. With the skeleton key the player can pacify the teeth and use the key to escape the dungeon.

## Controls Explanation
The player uses WASD keys like most games to control movement:
- W for forward movement
- A for left movement
- S for right movement
- D for backward movement

The player can use the 'c' key to crouch, the "shift" key to sprint, and the "spacebar" key to jump.

Furthermore the player can use the Left Mouse Button to interact with scene objects, including the prison cell door at the beginning and the skeleton key in the second prison cell.

## How Requirements were Met
1) Our camera gives a 1st person POV using a perspective camera.
2) All of our objects are imported using object and material files provided by Emily.
3) The torches are children of the rooms they are in, and the flames are children of the torches.
4) Our torches provide light to the scene using the Blinn-Phong shading algorithm and a cube shading model.
5) Every surface has an imported color map with mipmaps and a normal map without.
6) The flames are frame-dependent animations that give more life to the scene. The prison is opened with frame-independent animations using the dt value provided by the animate function.
7) All objects represent the theme of a dungeon.

## Credits for Outside Assets

## Contribution Table
| Member  | Work | 
| ------- | ---- |
| Dexter | Implemented the camera, collision logic, controls, HTML screen elements, and interactive game logic. |
| Emily | Created all objects and textures in the scene. |
| Hunter | Created shadow logic, lighting animation, and object animations. |
| KJ | Created logic to import, translate, rotate, and scale objects in the scene. Imported objects into the scene. |
