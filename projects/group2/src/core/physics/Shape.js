import { Vec3 } from "@/core/math/Vec3";
import { Ray, HitRecord } from "@/core/math/Ray";
/** Returns a bounding box for a given set of points. **/
export function getBounds(p) {
    let out = { min: new Vec3(Infinity), max: new Vec3(-Infinity) };
    p.forEach(v => {
        // Minimum
        out.min.x = Math.min(out.min.x, v.x);
        out.min.y = Math.min(out.min.y, v.y);
        out.min.z = Math.min(out.min.z, v.z);
        // Maximum
        out.max.x = Math.max(out.max.x, v.x);
        out.max.y = Math.max(out.max.y, v.y);
        out.max.z = Math.max(out.max.z, v.z);
    });
    return out;
}
export class Shape {
}
