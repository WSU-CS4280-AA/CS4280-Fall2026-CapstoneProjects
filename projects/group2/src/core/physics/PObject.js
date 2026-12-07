import { Vec3 } from "@/core/math/Vec3";
import { Shape } from "@/core/physics/Shape";
export class PObject {
    shape;
    position;
    rotation;
    velocity;
    acceleration;
    mass;
    active;
    constructor(shape, position, rotation, velocity, acceleration, mass, active) {
        this.shape = shape;
        this.position = position ?? Vec3.Zero();
        this.rotation = rotation ?? Vec3.Zero();
        this.velocity = velocity ?? Vec3.Zero();
        this.acceleration = acceleration ?? Vec3.Zero();
        this.mass = mass ?? 1;
        this.active = active ?? true;
    }
}
export function collide(a, b) {
    if (a.mass <= 0 || b.mass <= 0)
        return;
    const n = Vec3.sub(b.position, a.position).normalize();
    const r = a.mass / b.mass;
    let v1 = Vec3.add(a.velocity, n.scale(2 / (1 + r) * Vec3.dot(Vec3.sub(b.velocity, a.velocity), n)));
    let v2 = Vec3.add(b.velocity, n.scale(2 / (1 + (1 / r)) * Vec3.dot(Vec3.sub(a.velocity, b.velocity), n)));
    a.velocity = v1;
    b.velocity = v2;
}
