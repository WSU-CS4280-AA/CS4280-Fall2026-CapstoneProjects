/*
keyPressed[key] true/false
handleKeyPresses() sets up listeners
*/
import * as vec3 from "@/lib/math/vec3.js";
import { PLANET_SCALE } from "./constants.js";

let planetPosition = [0, 0, 0];

export let person = {
  yaw: 0,
  pitch: 0,
  forward: [0, 0, 1],
  position: [-3, 2, -3],
  moveSpeed: 0.1,
  height: 5 / PLANET_SCALE,

  onGround: true,
  acceleration: 0.3, // Vertical
  jumpVelocity: 0.2,
  velocity: 0 // Vertical
};


class Quat {
  constructor(s, v) {
    this.s = s;
    this.v = v;
  }

  static add(q1, q2) {
    return new Quat(q1.s + q2.s, vec3.add(q1.v, q2.v));
  }

  static mul(q1, q2) {
    return new Quat(
      q1.s * q2.s - vec3.dot(q1.v, q2.v),
      vec3.add(
        vec3.add(vec3.scale(q2.v, q1.s), vec3.scale(q1.v, q2.s)),
        vec3.cross(q1.v, q2.v)
      )
    );
  }

  static dot(q1, q2) {
    return q1.s * q2.s + vec3.dot(q1.v, q2.v);
  }

  static inv(q) {
    const magSqr = q.s * q.s + vec3.dot(q.v, q.v);
    if (magSqr < 1e-12) return new Quat(1, [0, 0, 0]);
    return new Quat(q.s / magSqr, vec3.scale(q.v, -1 / magSqr));
  }

  static rotatePoint(p, phi, n) {
    if (vec3.length(n) < 1e-6) return [...p];
    const q = new Quat(Math.cos(phi / 2), vec3.scale(vec3.normalize(n), Math.sin(phi / 2)));
    const qinv = Quat.inv(q);
    const qp = new Quat(0, p);
    const qpPrime = Quat.mul(q, Quat.mul(qp, qinv));

    return qpPrime.v;
  }

  static rotateMatrix(axis, theta) {
    if (vec3.length(axis) < 1e-6) {
      return new Float32Array([
        1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, 0,
        0, 0, 0, 1,
      ]);
    }

    const u = vec3.normalize(axis);
    const w = Math.cos(theta / 2);
    const [x, y, z] = vec3.scale(u, Math.sin(theta / 2));

    return new Float32Array([
      1 - 2 * (y ** 2 + z ** 2), 2 * (x * y + w * z), 2 * (x * z - w * y), 0,
      2 * (x * y - w * z), 1 - 2 * (x ** 2 + z ** 2), 2 * (y * z + w * x), 0,
      2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x ** 2 + y ** 2), 0,
      0, 0, 0, 1,
    ]);
  }
}

export function findHeight(heightMap, width, height, u, v1) {
  let v = 1 - v1;
  let y = v1 * (height - 1);
  let x = u * (width - 1);
  if (u == 1) x = 0;
  if (v == 1) y = 0;

  const x0 = Math.floor(x);
  const y0 = Math.floor(y);

  const x1 = (x0 + 1) % width;

  const y1 = Math.min(y0 + 1, height - 1);

  const tx = x - x0;
  const ty = y - y0;

  const h00 = heightMap[y0 * width + x0];
  const h10 = heightMap[y0 * width + x1];
  const h01 = heightMap[y1 * width + x0];
  const h11 = heightMap[y1 * width + x1];

  const hx0 = h00 + (h10 - h00) * tx;
  const hx1 = h01 + (h11 - h01) * tx;

  const heightValue = hx0 + (hx1 - hx0) * ty;
  return heightValue;
}

function findDistance(heightMap) {
  const n = vec3.normalize(
    vec3.sub(person.position, planetPosition)
  );

  const width = 1024;
  const height = 512;

  const theta = Math.acos(
    Math.max(-1, Math.min(1, n[1]))
  );

  let phi = Math.atan2(n[2], n[0]);

  if (phi < 0) {
    phi += Math.PI * 2;
  }

  const u = phi / (Math.PI * 2);
  const v = theta / Math.PI;

  // window.console.log("u:", u, "v:", v, "n:", n);

  return findHeight(heightMap, width, height, u, v) + person.height;
}

function updatePersonPosition(heightMap, dt) {
  let v = vec3.sub(person.position, planetPosition);
  let n = vec3.normalize(v);
  if (!person.onGround) {
    person.velocity += person.acceleration * dt;
    person.position = vec3.add(person.position, vec3.scale(n, -person.velocity * dt));
  }

  v = vec3.sub(person.position, planetPosition);
  const r = findDistance(heightMap);


  if (person.onGround) {
    person.velocity = 0;
    if (keyPressed[' ']) {
      person.onGround = false;
      person.velocity = -person.jumpVelocity;
      return;
    }
    person.position = vec3.scale(n, r);
    return;
  }

  let d = vec3.length(v);

  if (r > d) {
    person.position = vec3.scale(n, r);
    if (person.velocity > 0) {
      person.onGround = true;
      person.velocity = 0;
    }
    return;
  }
}




export function getView(planetPosition, controller, dt, heightMap) {
  const yawDelta = controller.deltaRotY;
  controller.rotX += controller.deltaRotX;
  controller.deltaRotY = 0;
  controller.deltaRotX = 0;

  controller.rotX = Math.max(
    -Math.PI / 2 + 0.001,
    Math.min(
      Math.PI / 2 - 0.001,
      controller.rotX
    )
  );
  person.pitch = -controller.rotX;

  const up = vec3.normalize(vec3.sub(planetPosition, person.position));

  person.forward = vec3.sub(
    person.forward,
    vec3.scale(
      up,
      vec3.dot(person.forward, up)
    )
  );

  if (vec3.length(person.forward) < 1e-6) person.forward = [0, 0, 1];

  person.forward = vec3.normalize(person.forward);

  let right = vec3.normalize(vec3.cross(up, person.forward));

  person.forward = vec3.normalize(vec3.cross(right, up));

  const yawedForward = Quat.rotatePoint(
    person.forward,
    yawDelta,
    up
  );

  const yawedRight = vec3.normalize(
    vec3.cross(up, yawedForward)
  );

  let moveDirection = [0, 0, 0];
  if (keyPressed['w']) moveDirection = vec3.add(moveDirection, yawedForward);
  if (keyPressed['s']) moveDirection = vec3.sub(moveDirection, yawedForward);
  if (keyPressed['a']) moveDirection = vec3.sub(moveDirection, yawedRight);
  if (keyPressed['d']) moveDirection = vec3.add(moveDirection, yawedRight);

  const moveLength = vec3.length(moveDirection);
  if (moveLength > 0) {
    const step = person.moveSpeed * Math.min(dt, 0.05) / moveLength;
    person.position = vec3.add(
      person.position,
      vec3.scale(moveDirection, step)
    );
  }

  updatePersonPosition(heightMap, dt);

  person.forward = yawedForward;

  const cameraForward = Quat.rotatePoint(
    yawedForward,
    person.pitch,
    yawedRight
  );

  const cameraUp = vec3.normalize(
    vec3.cross(yawedRight, cameraForward)
  );

  // return lookAt(
  //   person.position,
  //   vec3.add(person.position, cameraForward),
  //   cameraUp
  // );

  return {
    eye: person.position,
    target: vec3.add(person.position, cameraForward),
    up: cameraUp
  }
}

export const keyPressed = {
  'w': false,
  'a': false,
  's': false,
  'd': false,
  ' ': false,
}

function handleKeyPresses() {
  window.addEventListener('keydown', (event) => { keyPressed[event.key] = true; });
  window.addEventListener('keyup', (event) => { keyPressed[event.key] = false; });
}

handleKeyPresses();
