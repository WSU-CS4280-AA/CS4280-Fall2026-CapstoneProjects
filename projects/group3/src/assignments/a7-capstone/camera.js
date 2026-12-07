import * as mat4 from "@/lib/math/mat4.js";
import * as transforms from "@/lib/math/transforms.js";

export const state = {
  backgroundColor: [0.08, 0.09, 0.12],
  lightX: 0,
  lightY: 3,
  lightZ: -2,
  ambient: 0.25,
  diffuse: 0.8,
  specular: 0.3,
  shininess: 32,
  floorY: -1.5,
  standingHeight: 1.6,
  crouchingHeight: 0.9,
  gravity: 10,
  jumpSpeed: 4,
  flying: false,
};

export class CameraController {
  constructor(canvas, {
    position = [0, 0, 1.5],
    yaw = 0,
    pitch = 0,
    moveSpeed = 4,
    mouseSensitivity = 0.003,
  } = {}) {
    this.canvas = canvas;
    this.position = [...position];
    this.yaw = yaw;
    this.pitch = pitch;
    this.moveSpeed = moveSpeed;
    this.mouseSensitivity = mouseSensitivity;
    this.keys = new Set();
    this.enabled = false;
    this.vy = 0; 
    this.eyeHeight = state.standingHeight;

    // Mouse movement (only when pointer is locked)
    this.handlePointerMove = (event) => {
      if (!this.enabled) return;
      this.yaw += event.movementX * this.mouseSensitivity;
      this.pitch = Math.max(
        -Math.PI / 2 + 0.01,
        Math.min(Math.PI / 2 - 0.01, this.pitch - event.movementY * this.mouseSensitivity),
      );
    };

    // Lock gained or lost (Esc is handled by the browser)
    this.handlePointerLockChange = () => {
      this.enabled = document.pointerLockElement === this.canvas;
      if (!this.enabled) this.keys.clear();
      this.onEnabledChange?.(this.enabled);
    };

    // Key input 
    this.handleKeyDown = (event) => {
      if (!this.enabled) return;
      if (this.isControlKey(event.code)) {
        event.preventDefault();
        this.keys.add(event.code);
      }
    };

    this.handleKeyUp = (event) => this.keys.delete(event.code);

    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
    this.canvas.addEventListener("pointermove", this.handlePointerMove);
    document.addEventListener("pointerlockchange", this.handlePointerLockChange);
  }

  isControlKey(code) {
    return [
      "KeyW",
      "KeyA",
      "KeyS",
      "KeyD",
      "Space",
      "KeyC",
      "ShiftLeft",
      "ShiftRight",
    ].includes(code);
  }

  update(dt) {
    // Calculate movement direction based on key states
    const before = [...this.position];
    const forwardAmount = Number(this.keys.has("KeyW")) - Number(this.keys.has("KeyS"));
    const rightAmount = Number(this.keys.has("KeyD")) - Number(this.keys.has("KeyA"));
    const verticalAmount = Number(this.keys.has("Space"))
      - Number(this.keys.has("KeyC"));
    const forward = [Math.sin(this.yaw), 0, -Math.cos(this.yaw)];
    const right = [Math.cos(this.yaw), 0, Math.sin(this.yaw)];
    let moveX = forward[0] * forwardAmount + right[0] * rightAmount;
    let moveZ = forward[2] * forwardAmount + right[2] * rightAmount;
    const magnitude = Math.hypot(moveX, moveZ);

    if (magnitude > 0) {
      moveX /= magnitude;
      moveZ /= magnitude;
    }

    // Movement updates
    const sprinting = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight");
    const crouching = this.keys.has("KeyC");
    const speed = this.moveSpeed * (sprinting ? 2 : 1) * dt;
    this.position[0] += moveX * speed;
    this.position[2] += moveZ * speed;

    // Flying toggle (disables gravity and switches cntrl and spaceboard to crouch and jump resp.)
    if (state.flying) {
      this.position[1] += verticalAmount * speed;
      this.vy = 0;
      return;
    }

    this.applyCollision(before);

    // Gravity and jumping
    const target = crouching ? state.crouchingHeight : state.standingHeight;
    this.eyeHeight += (target - this.eyeHeight) * Math.min(1, 10 * dt);
    const eyePosition = state.floorY + this.eyeHeight;
    if (this.position[1] <= eyePosition + 1e-3 && this.keys.has("Space")) this.vy = state.jumpSpeed;
    this.vy -= state.gravity * dt;
    this.position[1] += this.vy * dt;
    if (this.position[1] <= eyePosition) {
      this.position[1] = eyePosition;
      this.vy = 0;
    }
  }

  enable() {
    this.canvas.requestPointerLock();
  }

  disable() {
    document.exitPointerLock();
  }

  applyCollision(before) {
    if (!this.collision) return;
    const result = this.collision.resolve(before, this.position);
    this.position = result.position;
    if (result.ceiling) this.vy = Math.min(this.vy, 0);
  }

  getDirection() {
    return [
      Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      -Math.cos(this.yaw) * Math.cos(this.pitch),
    ];
  }

  getViewMatrix() {
    const direction = this.getDirection();
    const target = this.position.map((coordinate, index) => coordinate + direction[index]);
    return transforms.lookAt(this.position, target, [0, 1, 0]);
  }

  dispose() {
    window.removeEventListener("keydown", this.handleKeyDown);
    window.removeEventListener("keyup", this.handleKeyUp);
    window.removeEventListener("blur", this.handleBlur);
    this.canvas.removeEventListener("pointermove", this.handlePointerMove);
    document.removeEventListener("pointerlockchange", this.handlePointerLockChange);
    this.keys.clear();
  }
}

export class Collision {
  constructor(volumes, radius = 0.3, obstacles = []) {
    this.radius = radius;
    this.obstacles = obstacles;
    this.eyeHeight = 1.6;
    this.boxes = volumes.map((volume) => (volume.min ? volume : Collision.boxFromMatrix(volume)));
  }

  // World-space AABB of a unit cube under matrix m (exact for 90 degree rotations)
  static boxFromMatrix(m) {
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (const x of [-0.5, 0.5]) {
      for (const y of [-0.5, 0.5]) {
        for (const z of [-0.5, 0.5]) {
          const p = mat4.multiplyVec4(m, [x, y, z, 1]);
          for (let i = 0; i < 3; i++) {
            min[i] = Math.min(min[i], p[i]);
            max[i] = Math.max(max[i], p[i]);
          }
        }
      }
    }
    return { min, max };
  }

  hitsObstacle(p) {
    const r = this.radius;
    const feet = p[1] - this.eyeHeight;
    return this.obstacles.some((b) => b.enabled !== false
      && p[0] + r > b.min[0] && p[0] - r < b.max[0]
      && p[2] + r > b.min[2] && p[2] - r < b.max[2]
      && feet < b.max[1] && p[1] > b.min[1]);
  }

  canFit(p) {
    if (this.hitsObstacle(p)) return false;
    const r = this.radius;
    const eps = 1e-6;
    for (const dx of [-r, 0, r]) {
      for (const dz of [-r, 0, r]) {
        const inside = this.boxes.some((b) =>
          p[0] + dx >= b.min[0] - eps && p[0] + dx <= b.max[0] + eps
          && p[2] + dz >= b.min[2] - eps && p[2] + dz <= b.max[2] + eps
          && p[1] >= b.min[1] + r - eps && p[1] <= b.max[1] - r + eps);
        if (!inside) return false;
      }
    }
    return true;
  }

  // Moves prev toward next one axis at a time (x, z, then y), so blocked axes slide along the wall.
  // Returns { position, blocked: [x, y, z], ceiling, floor }.
  resolve(prev, next) {
    const blocked = [false, false, false];
    if (!this.canFit(prev)) {
      return { position: [...next], blocked, ceiling: false, floor: false };
    }
    const position = [...prev];
    for (const axis of [0, 2, 1]) {
      const trial = [...position];
      trial[axis] = next[axis];
      if (this.canFit(trial)) {
        position[axis] = next[axis];
        continue;
      }
      // Blocked: bisect to stop flush against the wall instead of a frame short of it
      let good = position[axis];
      let bad = next[axis];
      for (let i = 0; i < 8; i++) {
        const mid = (good + bad) / 2;
        trial[axis] = mid;
        if (this.canFit(trial)) good = mid;
        else bad = mid;
      }
      position[axis] = good;
      blocked[axis] = true;
    }
    return {
      position,
      blocked,
      ceiling: blocked[1] && next[1] > prev[1],
      floor: blocked[1] && next[1] < prev[1],
    };
  }
}

export function hitScan(origin, direction, box) {
  let tMin = 0;
  let tMax = Infinity;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(direction[i]) < 1e-8) {
      if (origin[i] < box.min[i] || origin[i] > box.max[i]) return Infinity;
    } else {
      let t1 = (box.min[i] - origin[i]) / direction[i];
      let t2 = (box.max[i] - origin[i]) / direction[i];
      if (t1 > t2) [t1, t2] = [t2, t1];
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) return Infinity;
    }
  }
  return tMin;
}