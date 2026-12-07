import { collide, PObject } from "@/core/physics/PObject";
import { Vec3, AXES } from "@/core/math/Vec3";
import { Shape } from "@/core/physics/Shape";
import { Sphere } from "@/core/physics/Sphere";
import { BALL_Y } from "@/assignments/A7-Capstone/ball.js";

const TOLERANCE = 1e-9;
const VELOCITY_LOSS = 1 / 120; // Used to hardcode table drag to stop balls
export class PScene {
    objects = [];
    scenePhysics() {
        const active = this.objects.filter(object => object && object.active);

        for (let i = 0; i < active.length; i++) {
            this.checkEdges(active[i]);
            for (let j = i + 1; j < active.length; j++)
                this.testCollision(active[i], active[j]);
        }

        active.forEach((object, i) => {
            const posOld = object.position;
            object.position = Vec3.add(object.position, object.velocity);
            object.velocity = Vec3.add(object.velocity, object.acceleration);

            // Hardcoded position/rotation
            if (object.shape instanceof Sphere) {
                const sp = object.shape;
                // Ball Position
                AXES.forEach(axis => {
                    if (axis.name === "y")
                      return;
                    const v = axis.get(object.velocity);
                    if (Math.abs(v) <= TOLERANCE)
                        axis.set(object.velocity, 0);
                    else {
                        axis.set(object.velocity, v * (1 - VELOCITY_LOSS));
                    }
                });
                sp.origin = object.position;

                // Ball Rotation
                const posChange = Vec3.sub(object.position, posOld);
                if (posChange.length() > TOLERANCE)
                {
                  object.rotation = new Vec3(
                    (object.rotation.x - posChange.x / sp.radius) % (2 * Math.PI),
                    (object.rotation.y),
                    (object.rotation.z + posChange.z / sp.radius) % (2 * Math.PI),
                  );
                }
            }
        });
    }
    ;
    edges = [];
    checkEdges(obj) {
        const objBound = obj.shape.getBounds();
        this.edges.forEach(edge => {
            AXES.forEach(axis => {
              if (axis.name === "y")
                return;
              const e = axis.get(edge);
              if (!e || e === Infinity || e === -Infinity)
                  return;
              const oMin = axis.get(objBound.min);
              const oMax = axis.get(objBound.max);
              const v = axis.get(obj.velocity);

              // Check for crossing border
              if ((oMin > e && oMin + v <= e) ||
                  (oMax < e && oMax + v >= e)) {
                  axis.set(obj.velocity, -v);
              }
            });
        });
    }
    ;
    testCollision(a, b) {
        if (a.shape instanceof Sphere && b.shape instanceof Sphere) {
            const sphereA = a.shape;
            const sphereB = b.shape;
            const delta = Vec3.sub(b.position, a.position);
            const dist = delta.length();
            const minDist = sphereA.radius + sphereB.radius;
            if (dist < minDist) {
              // Overlap detection: Push balls apart on the normal. Weigh the push by their inverse mass.
              const n = dist > TOLERANCE ? delta.scale(1 / dist) : new Vec3(1, 0, 0);
              const overlap = minDist - dist;

              const invA = 1 / a.mass;
              const invB = 1 / b.mass;
              const invSum = invA + invB;
              if (invSum > 0) {
                const correction = n.scale(overlap / invSum);
                a.position = invA > 0 ? Vec3.sub(a.position, correction.scale(invA)) : a.position;
                b.position = invB > 0 ? Vec3.add(b.position, correction.scale(invB)) : b.position;
                a.position = new Vec3(a.position.x, BALL_Y, a.position.z);
                b.position = new Vec3(b.position.x, BALL_Y, b.position.z);
                sphereA.origin = a.position;
                sphereB.origin = b.position;
              }

              collide(a, b);
              return true;
            }
        }
        else
            console.warn("Unimplemented collision type!");
        return false;
    }
    ;
}
