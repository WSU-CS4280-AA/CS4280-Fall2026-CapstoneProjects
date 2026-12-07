// OWNER Darrin
//File for procedural texture generation using 2D canvases

export function rand(seed) {
  // Small deterministic PRNG so the textures look the same on every load.
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function makeCanvas(size) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  return c;
}

// A 1x1 flat color: lets untextured objects use the same shader.
export function makeSolidCanvas(color = "#ffffff") {
  const c = makeCanvas(1);
  const g = c.getContext("2d");
  g.fillStyle = color;
  g.fillRect(0, 0, 1, 1);
  return c;
}

// Wood planks texture, planks run along the canvas's vertical (v) axis.
export function makeWoodCanvas(size = 512) {
  const c = makeCanvas(size);
  const g = c.getContext("2d");
  const rng = rand(7);
  const plankCount = 8;
  const plankW = size / plankCount;
  const boardsPerPlank = 2;

  for (let p = 0; p < plankCount; p++) {
    const stagger = rng() * size;
    for (let b = 0; b < boardsPerPlank; b++) {
      const y0 = (stagger + (b * size) / boardsPerPlank) % size;
      const len = size / boardsPerPlank;
      const hue = 24 + rng() * 8;
      const lightness = 30 + rng() * 14;
      // A board may wrap around the tile edge, so draw it twice with an offset.
      for (const dy of [0, -size]) {
        const top = y0 + dy;
        if (top + len < 0 || top > size) continue;
        const x = p * plankW;
        g.fillStyle = `hsl(${hue} 55% ${lightness}%)`;
        g.fillRect(x, top, plankW, len);

        // Grain: long, slightly wobbling vertical streaks.
        for (let i = 0; i < 26; i++) {
          const gx = x + rng() * plankW;
          const wobble = rng() * 3;
          const phase = rng() * 6.28;
          g.strokeStyle = `hsla(${hue - 4} 50% ${lightness - 10 + rng() * 6}% / ${0.12 + rng() * 0.2})`;
          g.lineWidth = 0.6 + rng() * 1.2;
          g.beginPath();
          for (let yy = 0; yy <= len; yy += 8) {
            const px = gx + Math.sin(yy * 0.03 + phase) * wobble;
            if (yy === 0) g.moveTo(px, top + yy);
            else g.lineTo(px, top + yy);
          }
          g.stroke();
        }

        // Dark seam at the end of the board.
        g.fillStyle = "rgba(25, 12, 5, 0.75)";
        g.fillRect(x, top, plankW, 1.5);
      }
    }
    // Dark seam between planks.
    g.fillStyle = "rgba(25, 12, 5, 0.75)";
    g.fillRect(p * plankW, 0, 1.5, size);
  }
  return c;
}

// Painted plaster texture for the walls and ceiling.
export function makeWallCanvas(size = 256) {
  const c = makeCanvas(size);
  const g = c.getContext("2d");
  const rng = rand(21);
  g.fillStyle = "#d9cdb8";
  g.fillRect(0, 0, size, size);

  // Soft mottling. Blobs are drawn at wrapped positions so the tile repeats cleanly.
  for (let i = 0; i < 90; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 15 + rng() * 40;
    const v = rng() < 0.5 ? "255,255,255" : "120,95,70";
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const grad = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        grad.addColorStop(0, `rgba(${v},0.07)`);
        grad.addColorStop(1, `rgba(${v},0)`);
        g.fillStyle = grad;
        g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
      }
    }
  }

  // Fine speckle.
  for (let i = 0; i < 4000; i++) {
    const v = rng() < 0.5 ? 0 : 255;
    g.fillStyle = `rgba(${v},${v},${v},${0.03 + rng() * 0.06})`;
    g.fillRect(rng() * size, rng() * size, 1, 1);
  }
  return c;
}

// The room's texture array for shaders.wgsl: layer 0 = floor wood, layer 1 =
// plaster. Every layer of an array texture must be the same size, so both are
// drawn at 512 px. Returns a 2d-array view.
export function createRoomTextures(device, size = 512) {
  const canvases = [makeWoodCanvas(size), makeWallCanvas(size)];
  const mipLevelCount = Math.floor(Math.log2(size)) + 1;
  const texture = device.createTexture({
    size: [size, size, canvases.length],
    format: "rgba8unorm",
    mipLevelCount,
    usage:
      GPUTextureUsage.TEXTURE_BINDING |
      GPUTextureUsage.COPY_DST |
      GPUTextureUsage.RENDER_ATTACHMENT,
  });

  // Level 0 is the drawn canvas; each further level is the previous one halved.
  canvases.forEach((base, layer) => {
    let level = base;
    for (let m = 0; m < mipLevelCount; m++) {
      device.queue.copyExternalImageToTexture(
        { source: level },
        { texture, mipLevel: m, origin: [0, 0, layer] },
        [level.width, level.height],
      );
      if (m + 1 < mipLevelCount) {
        const next = makeCanvas(Math.max(1, level.width >> 1));
        const g = next.getContext("2d");
        g.imageSmoothingQuality = "high";
        g.drawImage(level, 0, 0, next.width, next.height);
        level = next;
      }
    }
  });
  return texture.createView({ dimension: "2d-array" });
}
