// OWNER: Ren. The pool table from table.obj + table.mtl, as triangle corners in
// the shared vertex format (see gfx.js). Taken from the table page.

import tableMTLText from "@/assets/obj/table.mtl?raw";
import tableOBJText from "@/assets/obj/table.obj?raw";
import { DEFAULT_MATERIAL, parseMTL, parseOBJ } from "@/lib/obj-mtl.js";

export const INCH = 0.0254; // table.obj is in inches; the scene is in meters
export const TABLE_TOP_Y = 32.953 * INCH; // felt surface height (25" legs + 7.953" body)

/**
 * Every triangle corner becomes: position (meters), normal, Kd, Ks, Ns, layer.
 * layers: { materialName: textureLayer }; a material not listed gets -1 (flat color).
 */
export function tableVertices(layers) {
  const obj = parseOBJ(tableOBJText);
  const mats = parseMTL(tableMTLText);
  const out = [];
  for (const tri of obj.triangles) {
    const m = (tri.material && mats[tri.material]) || DEFAULT_MATERIAL;
    for (const c of tri.corners) {
      const p = obj.positions[c.p];
      const n = obj.normals[c.n];
      out.push(
        p[0] * INCH,
        p[1] * INCH,
        p[2] * INCH,
        n[0],
        n[1],
        n[2],
        ...m.Kd,
        m.Ks[0],
        m.Ns,
        layers[tri.material] ?? -1,
      );
    }
  }
  return out;
}
