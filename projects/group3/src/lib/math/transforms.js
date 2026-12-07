/**
 * Transform-matrix construction — Assignment 2's actual deliverable. Every
 * function below throws until you implement it. All matrices are
 * column-major `Float32Array(16)` (see `mat4.js`).
 */

import { multiply } from "./mat4";
import * as vec3 from "./vec3";

export function translate(_tx, _ty, _tz) {
  return new Float32Array([
        1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, 0,
        _tx, _ty, _tz, 1,
      ]);
  //throw new Error("translate: not implemented");
}

export function scale(_sx, _sy, _sz) {
  return new Float32Array([
    _sx, 0, 0, 0,
    0, _sy, 0, 0,
    0, 0, _sz, 0,
    0, 0, 0, 1,
  ]);
  //throw new Error("scale: not implemented");
}

export function shear(xy, xz, yx, yz, zx, zy) {
  return new Float32Array([
    1, yx, zx, 0,
    xy, 1, zy, 0,
    xz, yz, 1, 0,
    0, 0, 0, 1
  ])
}

export function rotateX(_radians) {
  const cx = Math.cos(_radians), sx = Math.sin(_radians);
  return new Float32Array([
    1, 0, 0, 0,
    0, cx, sx, 0,
    0, -sx, cx, 0,
    0, 0, 0, 1,
  ]);
  //throw new Error("rotateX: not implemented");
}

export function rotateY(_radians) {
  const cy = Math.cos(_radians), sy = Math.sin(_radians);
      return new Float32Array([
        cy, 0, -sy, 0,
        0, 1, 0, 0,
        sy, 0, cy, 0,
        0, 0, 0, 1,
      ]);
  //throw new Error("rotateY: not implemented");
}

export function rotateZ(_radians) {
  const cz = Math.cos(_radians), sz = Math.sin(_radians);
  return new Float32Array([
    cz, sz, 0, 0,
    -sz, cz, 0, 0,
    0, 0, 1, 0,
    0, 0, 0, 1,
  ]);
  //throw new Error("rotateZ: not implemented");
}

/** A view matrix placing the camera at `eye`, looking toward `target`. */
export function lookAt(_eye, _target, _up) {
  const fVec = vec3.normalize(vec3.sub(_target, _eye));
  const rVec = vec3.normalize(vec3.cross(fVec, _up));
  const uVec = vec3.cross(rVec, fVec);

  return new Float32Array([
    rVec[0], uVec[0], -fVec[0], 0,
    rVec[1], uVec[1], -fVec[1], 0, 
    rVec[2], uVec[2], -fVec[2], 0, 
    -vec3.dot(rVec, _eye), -vec3.dot(uVec, _eye), vec3.dot(fVec, _eye), 1
  ])
  //throw new Error("lookAt: not implemented");
}

/**
 * A perspective projection matrix for WebGPU's `z` in `[0, 1]` clip-space
 * depth range (unlike OpenGL's `[-1, 1]`).
 */
export function perspective(_fovYRadians, _aspect, _near, _far) {
  return new Float32Array([
    1/Math.tan(_fovYRadians / 2)/_aspect, 0, 0, 0,
    0, 1/Math.tan(_fovYRadians / 2), 0, 0, 
    0, 0, _far/(_near - _far), -1,
    0, 0, (_far * _near) / (_near - _far), 0
  ]);
  //throw new Error("perspective: not implemented");
}

// Intrinsic Z-Y-X Euler angles (yaw * pitch * roll) — a common convention
// and a direct source of gimbal lock when pitch approaches +/-90 degrees.
export function fromEulerZYX(_yaw, _pitch, _roll) {
  return multiply(multiply(rotateZ(_yaw), rotateY(Math.max(89.5, _pitch))), rotateX(_roll));
  //throw new Error("fromEulerZYX: not implemented");
}

/** An orthographic projection matrix, same `z` in `[0, 1]` convention as `perspective`. */
export function ortho(_left, _right, _bottom, _top, _near, _far) {
  return new Float32Array([
    2/(_right - _left), 0, 0, 0, 
    0, 2/(_top - _bottom), 0, 0,
    0, 0, 1/(_near - _far), 0,
    -(_right + _left)/(_right - _left), -((_top + _bottom)/(_top - _bottom)), _near/(_near - _far), 1 
  ]);
  //throw new Error("ortho: not implemented");
}
