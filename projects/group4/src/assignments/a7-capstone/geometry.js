import { Mesh } from "../../lib/webgpu.js";
import { findHeight } from "./aid.js";
import * as vec3 from "@/lib/math/vec3.js";


// --------------------------------------------------
// Geometry
// --------------------------------------------------
const LAT_BANDS = 24 * 6;
const LON_BANDS = 48 * 6;

const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (a, b, t) => (a + t * (b - a));

function wrap(val) {
  return (val + 1) % 1;
}

function clamp(val) {
  return Math.min(1, Math.max(0, val));
}

function hash3(ix, iy, iz, seed = 42) {
  let h =
    (Math.imul(ix >>> 0, 374761393) +
      Math.imul(iy >>> 0, 668265263) +
      Math.imul(iz >>> 0, 2147483647) +
      Math.imul(seed >>> 0, 1274126177)) >>> 0;

  h = Math.imul(
    (h ^ (h >>> 13)) >>> 0,
    1274126177
  ) >>> 0;

  h = (h ^ (h >>> 16)) >>> 0;

  return h / 4294967296;
}

function cornerValue(ix, iy, iz, dx, dy, dz, seed) {
  let hx = hash3(ix, iy, iz, seed) * 2 - 1;
  let hy = hash3(ix, iy, iz, seed + 101) * 2 - 1;
  let hz = hash3(ix, iy, iz, seed + 202) * 2 - 1;

  const length = Math.hypot(hx, hy, hz);
  if (length == 0) return 0;
  return (hx * dx + hy * dy + hz * dz) / length;
}

export function perlin3D(x, y, z, seed = 42) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const z0 = Math.floor(z);

  const fx = x - x0;
  const fy = y - y0;
  const fz = z - z0;

  const u = fade(fx);
  const v = fade(fy);
  const w = fade(fz);

  const x00 = lerp(cornerValue(x0, y0, z0, fx, fy, fz, seed), cornerValue(x0 + 1, y0, z0, fx - 1, fy, fz, seed), u);
  const x10 = lerp(cornerValue(x0, y0 + 1, z0, fx, fy - 1, fz, seed), cornerValue(x0 + 1, y0 + 1, z0, fx - 1, fy - 1, fz, seed), u);
  const x01 = lerp(cornerValue(x0, y0, z0 + 1, fx, fy, fz - 1, seed), cornerValue(x0 + 1, y0, z0 + 1, fx - 1, fy, fz - 1, seed), u);
  const x11 = lerp(cornerValue(x0, y0 + 1, z0 + 1, fx, fy - 1, fz - 1, seed), cornerValue(x0 + 1, y0 + 1, z0 + 1, fx - 1, fy - 1, fz - 1, seed), u);

  const y0Interp = lerp(x00, x10, v);
  const y1Interp = lerp(x01, x11, v);

  return lerp(y0Interp, y1Interp, w);
}

const planetRadius = 1/10;

export function radius(nx, ny, nz) {
  let s = 2;
  const inter = perlin3D(nx * s, ny * s, nz * s);
  s = 5;
  const inter2 = perlin3D(nx * s, ny * s, nz * s);

  const inter3 = perlin3D(nx * s, ny * s, nz * s, 10);
  let R = (10 + (inter) * 3 + inter2 * 0.01 + inter3 ** 2 * 4) * planetRadius;

  return R;
}

export function buildPlanet(device, material, segments = LON_BANDS, rings = LAT_BANDS) {
  const vertices = [];
  const indices = [];

  for (let i = 0; i <= rings; i++) {
    const theta = (i / rings) * Math.PI;

    for (let j = 0; j <= segments; j++) {
      const phi = (j / segments) * Math.PI * 2;

      const x = Math.sin(theta) * Math.cos(phi);
      const y = Math.cos(theta);
      const z = Math.sin(theta) * Math.sin(phi);

      let R = radius(x, y, z);

      // Position
      vertices.push(R * x, R * y, R * z);

      // Normal
      vertices.push(x, y, z);

      // UV
      vertices.push(j / LON_BANDS, i / LAT_BANDS);

      // Material
      vertices.push(material);
    }
  }

  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segments; j++) {
      const a = i * (segments + 1) + j;
      const b = a + segments + 1;

      indices.push(
        a, b, a + 1,
        b, b + 1, a + 1
      );
    }
  }

  return new Mesh(device, {
    vertices: new Float32Array(vertices),
    indices: new Uint16Array(indices)
  });
}

export function buildPlanet2(device, heightMap, material, segments = LON_BANDS, rings = LAT_BANDS) {
  const vertices = [];
  const indices = [];
  const du = 1/1024;   // Used for calculating normals via finite differences
  const dv = 1/511

  // Calculates the direction pointing out from the middle of the sphere to a (u, v) coordinate pair.
  const uvDirection = (u, v) => {
    const theta = v * Math.PI;
    const phi = u * Math.PI * 2;
    return [
      Math.sin(theta) * Math.cos(phi),
      Math.cos(theta),
      Math.sin(theta) * Math.sin(phi)
    ];
  };

  // Calculates the 3D point on the surface of the planet at a (u, v) coordinate pair.
  const uvPoint = (u, v) => {return vec3.scale(uvDirection(u, v), findHeight(heightMap, 1024, 512, u, v))};

  for (let i = 0; i <= rings; i++) {
    const theta = (i / rings) * Math.PI;

    for (let j = 0; j <= segments; j++) {
      const phi = (j / segments) * Math.PI * 2;

      const x = Math.sin(theta) * Math.cos(phi);
      const y = Math.cos(theta);
      const z = Math.sin(theta) * Math.sin(phi);

      const u = j / segments;
      const v = i / rings;
      const R = findHeight(heightMap, 1024, 512, u, v);
    
      // Position
      const pos = vec3.scale([x, y, z], R);
      vertices.push(...pos);

      // Normal
      const tu = vec3.sub(uvPoint(wrap(u + du), v), uvPoint(wrap(u - du), v));
      const tv = vec3.sub(uvPoint(u, clamp(v + dv)), uvPoint(u, clamp(v - dv)));
      vertices.push(...vec3.normalize(vec3.cross(tu, tv)));

      // UV
      vertices.push(j / LON_BANDS, i / LAT_BANDS);

      // Material
      vertices.push(material);
    }
  }

  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segments; j++) {
      const a = i * (segments + 1) + j;
      const b = a + segments + 1;

      indices.push(
        a, b, a + 1,
        b, b + 1, a + 1
      );
    }
  }
  return new Mesh(device, {
    vertices: new Float32Array(vertices),
    indices: new Uint16Array(indices)
  });
}
