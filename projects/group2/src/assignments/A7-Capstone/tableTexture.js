// tableTexture.js — procedural textures for the pool table (no image files needed).
//   layer 0: cloth (felt weave)     -> used by the "Felt" material
//   layer 1: wood  (dark walnut)    -> used by the "Rail" and "Leg" materials
// index.html imports this file if it exists. If it is missing, the table is drawn
// with the flat Kd colors from table.mtl instead.

// Which texture layer each material in table.mtl uses. A material that is not
// listed here (like "Pocket") stays a flat color.
export const TABLE_TEXTURE_LAYERS = { Felt: 0, Rail: 1, Leg: 1 };

// How many meters one copy of the texture covers (smaller = finer detail).
export const TABLE_TEXTURE_SCALE = {
  clothMetersPerRepeat: 0.25,
  woodMetersPerRepeat: 0.7,
};

const TEX_SIZE = 512;
const MIP_LEVELS = 10; // 512 -> 1

// --- noise helpers (periodic, so the texture tiles without seams) ----------

function hash2(x, y, seed) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed + 1, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function periodicNoise(x, y, px, py, seed) {
  const mod = (a, n) => ((a % n) + n) % n;
  const x0 = Math.floor(x),
    y0 = Math.floor(y);
  const fx = x - x0,
    fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx),
    sy = fy * fy * (3 - 2 * fy);
  const v = (i, j) => hash2(mod(x0 + i, px), mod(y0 + j, py), seed);
  const top = v(0, 0) * (1 - sx) + v(1, 0) * sx;
  const bot = v(0, 1) * (1 - sx) + v(1, 1) * sx;
  return top * (1 - sy) + bot * sy;
}

const mix = (a, b, t) => a.map((c, i) => c + (b[i] - c) * t);

function paintCanvas(pixel) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = TEX_SIZE;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(TEX_SIZE, TEX_SIZE);
  for (let y = 0; y < TEX_SIZE; y++) {
    for (let x = 0; x < TEX_SIZE; x++) {
      const [r, g, b] = pixel(x / TEX_SIZE, y / TEX_SIZE, x, y);
      const i = 4 * (y * TEX_SIZE + x);
      img.data[i] = r;
      img.data[i + 1] = g;
      img.data[i + 2] = b;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

// --- the two textures -------------------------------------------------------

// Plain weave: threads alternate over/under every 4 pixels, with soft fuzz.
function makeClothCanvas() {
  const CELL = 4;
  const base = [26, 112, 54];
  return paintCanvas((u, v, x, y) => {
    const cx = (x % CELL) / CELL,
      cy = (y % CELL) / CELL;
    const over = (((x / CELL) | 0) + ((y / CELL) | 0)) % 2 === 0;
    const thread = over ? Math.sin(Math.PI * cy) : Math.sin(Math.PI * cx);
    const blotch = periodicNoise(u * 6, v * 6, 6, 6, 12); // very slight drift (the shader adds non-repeating variation)
    const fuzz = hash2(x, y, 11); // per-pixel fibers
    const k = (0.68 + 0.32 * thread) * (0.97 + 0.06 * blotch) * (0.94 + 0.12 * fuzz);
    return base.map((c) => Math.min(255, c * k));
  });
}

// Wood: grain runs along the horizontal (u) direction of the texture.
function makeWoodCanvas() {
  return paintCanvas((u, v) => {
    const warp = periodicNoise(u * 3, v * 3, 3, 3, 1);
    const rings = 0.5 + 0.5 * Math.sin(2 * Math.PI * (v * 8 + 1.5 * warp));
    const fine = periodicNoise(u * 2, v * 96, 2, 96, 2);
    return mix([46, 26, 13], [80, 47, 25], 0.5 * rings + 0.5 * fine); // dark walnut, gentle contrast
  });
}

// --- mipmaps and the GPU texture --------------------------------------------

// Each mip level is a 2x2 box average of the one above. Done by hand (not with
// drawImage) so the edges wrap around instead of darkening, which would show
// faint seams between repeats when the table is seen from far away.
function buildMipCanvases(base) {
  const levels = [base];
  for (let k = 1; k < MIP_LEVELS; k++) {
    const prev = levels[k - 1];
    const size = Math.max(1, TEX_SIZE >> k);
    const src = prev.getContext("2d").getImageData(0, 0, prev.width, prev.height).data;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d");
    const img = ctx.createImageData(size, size);
    const pw = prev.width;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        for (let c = 0; c < 3; c++) {
          let sum = 0;
          for (let dy = 0; dy < 2; dy++) {
            for (let dx = 0; dx < 2; dx++) {
              sum += src[4 * (((2 * y + dy) % pw) * pw + ((2 * x + dx) % pw)) + c];
            }
          }
          img.data[4 * (y * size + x) + c] = sum / 4;
        }
        img.data[4 * (y * size + x) + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    levels.push(canvas);
  }
  return levels;
}

/**
 * Builds the texture array (layer 0 = cloth, layer 1 = wood) and a sampler.
 * Returns { view, sampler }: bind `view` as texture_2d_array and `sampler` as a sampler.
 */
export function createTableTextures(device) {
  const canvases = [makeClothCanvas(), makeWoodCanvas()];
  const texture = device.createTexture({
    size: [TEX_SIZE, TEX_SIZE, canvases.length],
    format: "rgba8unorm",
    mipLevelCount: MIP_LEVELS,
    usage:
      GPUTextureUsage.TEXTURE_BINDING |
      GPUTextureUsage.COPY_DST |
      GPUTextureUsage.RENDER_ATTACHMENT,
  });
  canvases.forEach((base, layer) => {
    buildMipCanvases(base).forEach((canvas, mipLevel) => {
      device.queue.copyExternalImageToTexture(
        { source: canvas },
        { texture, mipLevel, origin: [0, 0, layer] },
        [canvas.width, canvas.height],
      );
    });
  });
  const sampler = device.createSampler({
    addressModeU: "repeat",
    addressModeV: "repeat",
    magFilter: "linear",
    minFilter: "linear",
    mipmapFilter: "linear",
    maxAnisotropy: 8,
  });
  return { view: texture.createView({ dimension: "2d-array" }), sampler };
}
