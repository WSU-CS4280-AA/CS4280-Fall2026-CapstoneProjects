import { Vec3, AXES } from "@/core/math/Vec3";
import { Ray, HitRecord } from "@/core/math/Ray";
import { Shape, getBounds } from "@/core/physics/Shape";
import { Box } from "@/core/physics/Box";
const TOLERANCE = 1e-4;
export class Triangle extends Shape {
    #points;
    #bounds;
    point(i) {
        return this.#points[i];
    }
    setPoints(a, b, c) {
        if (a)
            this.#points[0] = a;
        if (b)
            this.#points[1] = b;
        if (c)
            this.#points[2] = c;
        const newBounds = getBounds(this.#points);
        this.#bounds.min = newBounds.min;
        this.#bounds.max = newBounds.max;
    }
    getBounds() {
        return this.#bounds;
    }
    /** Tests collision between shape and ray. */
    hit(ray, t0, t1) {
        let min = new Vec3(-Infinity);
        let max = new Vec3(Infinity);
        //e+td = a + β(b−a) + γ(c−a)
        let a = this.#points[0].x - this.#points[1].x;
        let b = this.#points[0].y - this.#points[1].y;
        let c = this.#points[0].z - this.#points[1].z;
        let d = this.#points[0].x - this.#points[2].x;
        let e = this.#points[0].y - this.#points[2].y;
        let f = this.#points[0].z - this.#points[2].z;
        let g = ray.direction.x;
        let h = ray.direction.y;
        let i = ray.direction.z;
        let j = this.#points[0].x - ray.origin.x;
        let k = this.#points[0].y - ray.origin.y;
        let l = this.#points[0].z - ray.origin.z;
        // M = a(ei−hf) + b(gf−di) + c(dh−eg)
        let M = a * (e * i - h * f) + b * (g * f - d * i) + c * (d * h - e * g);
        // Compute t
        const t = -1 * (f * (a * k - j * b) + e * (j * c - a * l) + d * (b * l - k * c)) / M;
        if (t < t0 || t > t1)
            return null;
        // Compute γ (a->c)
        const gamma = (i * (a * k - j * b) + h * (j * c - a * l) + g * (b * l - k * c)) / M;
        if (gamma < 0 || gamma > 1)
            return null;
        // Compute β (a->b)
        const beta = (j * (e * i - h * f) + k * (g * f - d * i) + l * (d * h - e * g)) / M;
        if (beta < 0 || beta > (1 - gamma))
            return null;
        const position = ray.evaluate(t);
        const normal = Vec3.triangleNormal(this.#points[0], this.#points[2], this.#points[1]);
        return new HitRecord(this, t, position, normal);
    }
    constructor(points) {
        super();
        this.#points = points;
        this.#bounds = Box.fromPoints(points).getBounds();
    }
}
