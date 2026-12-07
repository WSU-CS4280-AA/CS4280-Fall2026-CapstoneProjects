import { Vec3, AXES } from "@/core/math/Vec3";
import { Ray, HitRecord } from "@/core/math/Ray";
import { Shape } from "@/core/physics/Shape";
import { Box } from "@/core/physics/Box";
const TOLERANCE = 1e-4;
export class Sphere extends Shape {
    #origin;
    #radius;
    #bounds;
    get origin() {
        return this.#origin;
    }
    set origin(v) {
        this.#origin = v;
        this.recalculateBounds();
    }
    get radius() {
        return this.#radius;
    }
    set radius(r) {
        this.#radius = r;
        this.recalculateBounds();
    }
    recalculateBounds() {
        const rad = new Vec3(this.#radius);
        this.#bounds = {
            min: Vec3.sub(this.#origin, rad),
            max: Vec3.add(this.#origin, rad),
        };
    }
    getBounds() {
        return this.#bounds;
    }
    /** Tests collision between shape and ray. */
    hit(ray, t0, t1) {
        const l = Vec3.sub(this.#origin, ray.origin);
        const tc = Vec3.dot(l, ray.direction);
        const d2 = l.length() ** 2 - tc ** 2;
        const r2 = this.#radius ** 2;
        if (d2 > r2)
            return null;
        const t1c = Math.sqrt(r2 - d2);
        const result = [];
        const tnear = tc - t1c;
        if (tnear >= t0 && tnear <= t1) {
            const position = ray.evaluate(tnear);
            const normal = Vec3.sub(this.#origin, position).negate().normalize();
            result.push(new HitRecord(this, tnear, position, normal));
        }
        const tfar = tc + t1c;
        if (tfar >= t0 && tfar <= t1) {
            const position = ray.evaluate(tfar);
            const normal = Vec3.sub(this.#origin, position).negate().normalize();
            result.push(new HitRecord(this, tfar, position, normal));
        }
        return result.length > 0 ? result : null;
    }
    constructor(origin, radius) {
        super();
        this.#origin = origin;
        this.#radius = radius;
        this.recalculateBounds();
    }
}
