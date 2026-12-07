import * as mat4 from "../math/mat4.js";

export class SceneNode {
  constructor(name = "node", { mesh = null, material = null } = {}) {
    this.name = name;
    this.mesh = mesh;
    this.material = material;

    // Local TRS (Translation, Rotation in radians, Scale)
    this.position = [0, 0, 0];
    this.rotation = [0, 0, 0]; // [rx, ry, rz]
    this.scale = [1, 1, 1];

    this.localMatrix = mat4.identity();
    this.worldMatrix = mat4.identity();
    this.normalMatrix = mat4.identity();

    this.parent = null;
    this.children = [];
  }

  addChild(child) {
    if (child.parent) {
      child.parent.removeChild(child);
    }
    child.parent = this;
    this.children.push(child);
    return child;
  }

  removeChild(child) {
    const idx = this.children.indexOf(child);
    if (idx !== -1) {
      this.children.splice(idx, 1);
      child.parent = null;
    }
  }

  /** Recomputes localMatrix = T * Rz * Ry * Rx * S */
  updateLocalMatrix() {
    const t = mat4.translate(this.position[0], this.position[1], this.position[2]);
    const rx = mat4.rotateX(this.rotation[0]);
    const ry = mat4.rotateY(this.rotation[1]);
    const rz = mat4.rotateZ(this.rotation[2]);
    const s = mat4.scale(this.scale[0], this.scale[1], this.scale[2]);

    this.localMatrix = mat4.multiplyAll([t, rz, ry, rx, s]);
  }

  /** Recursively updates worldMatrix and normalMatrix for this node and all descendants */
  updateWorldMatrix(parentWorldMatrix = null) {
    this.updateLocalMatrix();

    if (parentWorldMatrix) {
      this.worldMatrix = mat4.multiply(parentWorldMatrix, this.localMatrix);
    } else {
      this.worldMatrix = mat4.clone(this.localMatrix);
    }

    this.normalMatrix = mat4.normalMatrix(this.worldMatrix);

    for (const child of this.children) {
      child.updateWorldMatrix(this.worldMatrix);
    }
  }

  /** Traverses the subtree and invokes a callback on every node */
  traverse(callback) {
    callback(this);
    for (const child of this.children) {
      child.traverse(callback);
    }
  }

  /** Finds the first descendant (or this node) with the given name, or null */
  find(name) {
    if (this.name === name) return this;
    for (const child of this.children) {
      const found = child.find(name);
      if (found) return found;
    }
    return null;
  }
}