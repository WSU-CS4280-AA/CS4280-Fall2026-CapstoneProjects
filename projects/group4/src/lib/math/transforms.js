/**
 * Transform-matrix construction — Assignment 2's actual deliverable. Every
 * function below throws until you implement it. All matrices are
 * column-major `Float32Array(16)` (see `mat4.js`).
 */
import * as mat4 from "./mat4.js"

export function translate(tx, ty, tz) {
  return new Float32Array([
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    tx, ty, tz, 1
  ]);
}

export function scale(sx, sy, sz) {
  return new Float32Array([
    sx, 0, 0, 0,
    0, sy, 0, 0,
    0, 0, sz, 0,
    0, 0, 0, 1
  ]);
}

export function shear(xy, xz, yx, yz, zx, zy) {
  return new Float32Array([
    1, yx, zx, 0,
    xy, 1, zy, 0,
    xz, yz, 1, 0,
    0, 0, 0, 1
  ]);
}

export function rotateX(radians) {
  const c = Math.cos(radians);
  const s = Math.sin(radians);

  return new Float32Array([
    1, 0, 0, 0,
    0, c, s, 0,
    0, -s, c, 0,
    0, 0, 0, 1
  ]);
}

export function rotateY(radians) {
  const c = Math.cos(radians);
  const s = Math.sin(radians);

  return new Float32Array([
    c, 0, -s, 0,
    0, 1, 0, 0,
    s, 0, c, 0,
    0, 0, 0, 1
  ]);
}

export function rotateZ(radians) {
  const c = Math.cos(radians);
  const s = Math.sin(radians);

  return new Float32Array([
    c, s, 0, 0,
    -s, c, 0, 0,
    0, 0, 1, 0,
    0, 0, 0, 1
  ]);
}

function normalize(v) {
  const length = Math.sqrt(
    v[0] * v[0] +
    v[1] * v[1] +
    v[2] * v[2]
  );

  return [
    v[0] / length,
    v[1] / length,
    v[2] / length
  ];
}

/** A view matrix placing the camera at `eye`, looking toward `target`. */
export function lookAt(eye, target, up) {
  const f = normalize([
    target[0] - eye[0],
    target[1] - eye[1],
    target[2] - eye[2]
  ]);
  const right = normalize([
    f[1] * up[2] - f[2] * up[1],
    f[2] * up[0] - f[0] * up[2],
    f[0] * up[1] - f[1] * up[0]
  ]);
  const cameraUp = [
    right[1] * f[2] - right[2] * f[1],
    right[2] * f[0] - right[0] * f[2],
    right[0] * f[1] - right[1] * f[0]
  ];
  const tx = -(
    eye[0] * right[0] + eye[1] * right[1] + eye[2] * right[2]
  );
  const ty = -(
    eye[0] * cameraUp[0] + eye[1] * cameraUp[1] + eye[2] * cameraUp[2]
  );
  const tz = -(
    eye[0] * (-f[0]) + eye[1] * (-f[1]) + eye[2] * (-f[2])
  );

  return new Float32Array([
    right[0], cameraUp[0], -f[0], 0,
    right[1], cameraUp[1], -f[1], 0,
    right[2], cameraUp[2], -f[2], 0,
    tx,        ty,            tz,    1
  ]);
}

/**
 * A perspective projection matrix for WebGPU's `z` in `[0, 1]` clip-space
 * depth range (unlike OpenGL's `[-1, 1]`).
 */
export function perspective(fovYRadians, aspect, near, far) {
  const f = 1 / Math.tan(fovYRadians / 2);
  const A = far / (near - far);
  const B = A * near;

  return new Float32Array([
    (f/aspect), 0, 0, 0,
    0,          f, 0, 0,
    0,          0, A, -1,
    0,          0, B, 0
  ]);
}

// Intrinsic Z-Y-X Euler angles (yaw * pitch * roll) — a common convention
// and a direct source of gimbal lock when pitch approaches +/-90 degrees.
export function fromEulerZYX(yaw, pitch, roll) {
  const rotationZ = rotateZ(yaw);
  const rotationY = rotateY(pitch);
  const rotationX = rotateX(roll);

  return mat4.multiplyAll([
    rotationZ,
    rotationY,
    rotationX
  ]);
}

/** An orthographic projection matrix, same `z` in `[0, 1]` convention as `perspective`. */
export function ortho(left, right, bottom, top, near, far) {
  return new Float32Array([
    2 / (right - left), 0, 0, 0,
    0, 2 / (top - bottom), 0, 0,
    0, 0, 1 / (far - near), 0,
    -(right + left) / (right - left),
    -(top + bottom) / (top - bottom),
    -near / (far - near),
    1
  ]);
}
