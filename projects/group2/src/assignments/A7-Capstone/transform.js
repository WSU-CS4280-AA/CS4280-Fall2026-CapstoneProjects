import * as mat4 from "@/lib/math/mat4.js";

/**
 * Transform-matrix construction — Assignment 2's actual deliverable. Every
 * function below throws until you implement it. All matrices are
 * column-major `Float32Array(16)` (see `mat4.js`).
 */

export function translate(_tx, _ty, _tz) {
  // biome-ignore format: visually align the matrix as a 4x4 grid
  return new Float32Array([
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    _tx, _ty, _tz, 1,
  ]);
}

export function scale(_sx, _sy, _sz) {
  // biome-ignore format: visually align the matrix as a 4x4 grid
  return new Float32Array([
    _sx, 0, 0, 0,
    0, _sy, 0, 0,
    0, 0, _sz, 0,
    0, 0, 0, 1,
  ]);
}

// Shear Function
export function shear(xy, xz, yx, yz, zx, zy) {
  // biome-ignore format: visually align the matrix as a 4x4 grid
  return new Float32Array([
    1, yx, zx, 0,
    xy, 1, zy, 0,
    xz, yz, 1, 0,
    0, 0, 0, 1,
  ]);
}

export function rotateX(_radians) {
  const c = Math.cos(_radians),
    s = Math.sin(_radians);
  // biome-ignore format: visually align the matrix as a 4x4 grid
  return new Float32Array([
    1, 0, 0, 0,
    0, c, s, 0,
    0, -s, c, 0,
    0, 0, 0, 1,
  ]);
}

export function rotateY(_radians) {
  const c = Math.cos(_radians),
    s = Math.sin(_radians);
  // biome-ignore format: visually align the matrix as a 4x4 grid
  return new Float32Array([
    c, 0, -s, 0,
    0, 1, 0, 0,
    s, 0, c, 0,
    0, 0, 0, 1,
  ]);
}

export function rotateZ(_radians) {
  const c = Math.cos(_radians),
    s = Math.sin(_radians);
  // biome-ignore format: visually align the matrix as a 4x4 grid
  return new Float32Array([
    c, s, 0, 0,
    -s, c, 0, 0,
    0, 0, 1, 0,
    0, 0, 0, 1,
  ]);
}

/** A view matrix placing the camera at `eye`, looking toward `target`. */
export function lookAt(_eye, _target, up) {
  // f = forward, s = right, u = true up
  let fx = _target[0] - _eye[0],
    fy = _target[1] - _eye[1],
    fz = _target[2] - _eye[2];
  let len = Math.hypot(fx, fy, fz);
  fx /= len;
  fy /= len;
  fz /= len;

  // s = normalize(cross(f, up))
  let sx = fy * up[2] - fz * up[1];
  let sy = fz * up[0] - fx * up[2];
  let sz = fx * up[1] - fy * up[0];
  len = Math.hypot(sx, sy, sz);
  sx /= len;
  sy /= len;
  sz /= len;

  // u = cross(s, f)
  const ux = sy * fz - sz * fy;
  const uy = sz * fx - sx * fz;
  const uz = sx * fy - sy * fx;

  // biome-ignore format: visually align the matrix as a 4x4 grid
  return new Float32Array([
    sx, ux, -fx, 0,
    sy, uy, -fy, 0,
    sz, uz, -fz, 0,
    -(sx * _eye[0] + sy * _eye[1] + sz * _eye[2]),
    -(ux * _eye[0] + uy * _eye[1] + uz * _eye[2]),
    fx * _eye[0] + fy * _eye[1] + fz * _eye[2],
    1,
  ]);
}

/**
 * A perspective projection matrix for WebGPU's `z` in `[0, 1]` clip-space
 * depth range (unlike OpenGL's `[-1, 1]`).
 */
export function perspective(_fovYRadians, _aspect, near, far) {
  const f = 1 / Math.tan(_fovYRadians / 2);
  const nf = 1 / (near - far);
  // biome-ignore format: visually align the matrix as a 4x4 grid
  return new Float32Array([
    f / _aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, far * nf, -1,
    0, 0, far * near * nf, 0,
  ]);
}

// Intrinsic Z-Y-X Euler angles (yaw * pitch * roll) — a common convention
// and a direct source of gimbal lock when pitch approaches +/-90 degrees.
export function fromEulerZYX(_yaw, _pitch, _roll) {
  return mat4.multiply(mat4.multiply(rotateZ(_yaw), rotateY(_pitch)), rotateX(_roll));
}

/** An orthographic projection matrix, same `z` in `[0, 1]` convention as `perspective`. */
export function ortho(left, right, bottom, top, near, far) {
  const lr = 1 / (left - right);
  const bt = 1 / (bottom - top);
  const nf = 1 / (near - far);

  // biome-ignore format: visually align the matrix as a 4x4 grid
  return new Float32Array([
    -2 * lr, 0, 0, 0,
    0, -2 * bt, 0, 0,
    0, 0, nf, 0,
    (left + right) * lr, (top + bottom) * bt, near * nf, 1,
  ]);
}
