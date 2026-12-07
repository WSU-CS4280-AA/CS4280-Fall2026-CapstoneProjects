export class Vec3 {
    x;
    y;
    z;
    constructor(x, y, z) {
        this.x = x;
        this.y = y ?? x;
        this.z = z ?? y ?? x;
    }
    /* Object Meta */
    clone() {
        return new Vec3(this.x, this.y, this.z);
    }
    static Zero() {
        return new Vec3(0, 0, 0);
    }
    // Converts a flat array of numbers to Vec3
    static fromArray(arr) {
        return new Vec3(arr[0], arr[1], arr[2]);
    }
    // Returns Vec3 as an array of numbers
    toArray() {
        return [this.x, this.y, this.z];
    }
    // Converts an array of Vec3 into a flat array of numbers
    static flatArray(arr) {
        return arr.flatMap(vec => vec.toArray());
    }
    // Converts an array of numbers into an array of Vec3
    static fromList(list) {
        let arr = [];
        for (let i = 0; i < list.length; i += 3) {
            arr.push(new Vec3(list[i], // TODO: is there any way to do val ?? throw exception inline as in C#?
            list[i + 1], // Also, there should be more safety here!
            list[i + 2]));
        }
        return arr;
    }
    /* Object Operations & Properties */
    length() {
        return Math.hypot(this.x, this.y, this.z);
    }
    scale(s) {
        return new Vec3(this.x * s, this.y * s, this.z * s);
    }
    /** Component-wise multiplication. */
    hadamard(b) {
        const x = this.x * b.x;
        const y = this.y * b.y;
        const z = this.z * b.z;
        return new Vec3(x, y, z);
    }
    clamp(min, max) {
        return new Vec3(Math.max(Math.min(max, this.x), min), Math.max(Math.min(max, this.y), min), Math.max(Math.min(max, this.z), min));
    }
    normalize() {
        const len = this.length();
        return new Vec3(this.x / len, this.y / len, this.z / len);
    }
    negate() {
        return new Vec3(this.x * -1, this.y * -1, this.z * -1);
    }
    /* Static Operations */
    static add(a, b) {
        let vec = Vec3.Zero();
        vec.x = a.x + b.x;
        vec.y = a.y + b.y;
        vec.z = a.z + b.z;
        return vec;
    }
    static sub(a, b) {
        let vec = Vec3.Zero();
        vec.x = a.x - b.x;
        vec.y = a.y - b.y;
        vec.z = a.z - b.z;
        return vec;
    }
    static scale(a, s) {
        let vec = a.clone();
        vec.x *= s;
        vec.y *= s;
        vec.z *= s;
        return vec;
    }
    static dot(a, b) {
        return a.x * b.x + a.y * b.y + a.z * b.z;
    }
    static cross(a, b) {
        return new Vec3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
    }
    static lerp(a, b, t) {
        return new Vec3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
    }
    static triangleNormal(p0, p1, p2) {
        return Vec3.cross(Vec3.sub(p1, p0), Vec3.sub(p2, p0)).normalize();
    }
    static scalarTriple(a, b, c) {
        return Vec3.dot(a, Vec3.cross(b, c));
    }
}
export const AXES = [
    { name: "x", get: v => v.x, set: (v, n) => { v.x = n; } },
    { name: "y", get: v => v.y, set: (v, n) => { v.y = n; } },
    { name: "z", get: v => v.z, set: (v, n) => { v.z = n; } },
];
