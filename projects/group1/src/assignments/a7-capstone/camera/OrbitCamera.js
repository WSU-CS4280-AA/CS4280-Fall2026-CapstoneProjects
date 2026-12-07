import { OrbitController } from "../../../lib/webgpu.js";
import * as mat4 from "../math/mat4.js";

export class OrbitCamera {
  constructor(canvas, options = {}) {
    this.controller = new OrbitController(canvas, {
      distance: options.radius ?? 7.5,
      rotX: options.elevation ?? 0.35,
      rotY: options.azimuth ?? 0.4,
    });

    this.target = options.target ?? [0, 1.2, 0];
    this.minRadius = options.minRadius ?? 2.0;
    this.maxRadius = options.maxRadius ?? 11.0;
    this.fov = options.fov ?? (45 * Math.PI) / 180;
    this.near = options.near ?? 0.1;
    this.far = options.far ?? 100.0;

    canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        this.controller.distance = Math.max(
          this.minRadius,
          Math.min(this.maxRadius, this.controller.distance + e.deltaY * 0.005)
        );
      },
      { passive: false }
    );
  }

  getEyePosition() {
    const r = this.controller.distance;
    const elev = Math.max(0.05, Math.min(Math.PI * 0.45, this.controller.rotX));
    const azim = this.controller.rotY;

    const cosElev = Math.cos(elev);
    return [
      this.target[0] + r * cosElev * Math.sin(azim),
      this.target[1] + r * Math.sin(elev),
      this.target[2] + r * cosElev * Math.cos(azim),
    ];
  }

  getViewMatrix() {
    return mat4.lookAt(this.getEyePosition(), this.target, [0, 1, 0]);
  }

  getProjectionMatrix(aspect) {
    return mat4.perspective(this.fov, aspect, this.near, this.far);
  }
}