import { Vec3, AXES } from "@/core/math/Vec3";
import { Ray, HitRecord } from "@/core/math/Ray";
import { Shape, getBounds } from "@/core/physics/Shape";
/** Creates a bounding box for a point with a given width, and optional height and length. **/
export function makeBoxFromPoint(p, width, height, length) {
    const w = width;
    const h = height ?? width;
    const l = length ?? height ?? width;
    return {
        min: new Vec3(p.x - w, p.y - h, p.z - l),
        max: new Vec3(p.x + w, p.y + h, p.z + l),
    };
}
const TOLERANCE = 1e-4;
export class Box extends Shape {
    box;
    get min() {
        return this.box.min;
    }
    set min(val) {
        this.box.min = val;
    }
    get max() {
        return this.box.max;
    }
    set max(val) {
        this.box.max = val;
    }
    getBounds() {
        return this.box;
    }
    /** Tests collision between Box and ray. */
    hit(ray, t0, t1) {
        let tnear = -Infinity;
        let tfar = Infinity;
        // Slab-method check
        for (const axis of AXES) {
            const pmin = axis.get(this.min);
            const pmax = axis.get(this.max);
            const o = axis.get(ray.origin);
            const d = axis.get(ray.direction);
            const a = 1 / d;
            if (Math.abs(d) < TOLERANCE) {
                if (o < pmin || o > pmax)
                    return null;
            }
            let tmin = a * (pmin - o);
            let tmax = a * (pmax - o);
            if (tmin > tmax)
                [tmin, tmax] = [tmax, tmin];
            if (tmin > tnear)
                tnear = tmin;
            if (tmax < tfar)
                tfar = tmax;
        }
        if (tnear > tfar)
            return null;
        const t = tnear > t0 ? tnear : tfar;
        if (!(t > t0 && t <= t1))
            return null; // also rejects NaN
        // Compute hit normals
        const position = ray.evaluate(t);
        let c = Vec3.Zero();
        let h = Vec3.Zero();
        for (const axis of AXES) {
            const pc = (axis.get(this.min) + axis.get(this.max)) / 2;
            axis.set(c, pc);
            const hc = (axis.get(this.max) - axis.get(this.min)) / 2;
            axis.set(h, hc);
        }
        let normal = Vec3.Zero();
        let length = -Infinity;
        for (const axis of AXES) {
            const ka = axis.get(position) - axis.get(c);
            const len = Math.abs(ka) / axis.get(h);
            if (len > length) {
                length = len;
                normal = Vec3.Zero();
                axis.set(normal, Math.sign(ka));
            }
        }
        normal = normal.normalize();
        if (Vec3.dot(normal, ray.direction) > 0)
            normal = normal.negate();
        return new HitRecord(this, t, position, normal);
    }
    constructor(box) {
        super();
        this.box = box;
    }
    /** Creates a box for a point with a given width, and optional height and length. **/
    static fromPoint(p, width, height, length) {
        return new Box(makeBoxFromPoint(p, width, height, length));
    }
    /** Creates a box bounding a given set of points. **/
    static fromPoints(p) {
        return new Box(getBounds(p));
    }
}
