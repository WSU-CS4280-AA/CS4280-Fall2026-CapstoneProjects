// The pool-ball number atlas (assets/textures/PoolBall.png): a 4x4 grid of cells,
// cell n holds the digit(s) for ball n (cell 0 is unused). shaders.wgsl samples it
// for the white number circle on each object ball.

import ballAtlasUrl from "../../../assets/textures/PoolBall.png?url";

/** Loads the atlas into a 2d texture and returns its view. */
export async function createBallTexture(device) {
  const blob = await (await fetch(ballAtlasUrl)).blob();
  const image = await createImageBitmap(blob);
  const texture = device.createTexture({
    size: [image.width, image.height],
    format: "rgba8unorm",
    usage:
      GPUTextureUsage.TEXTURE_BINDING |
      GPUTextureUsage.COPY_DST |
      GPUTextureUsage.RENDER_ATTACHMENT,
  });
  device.queue.copyExternalImageToTexture({ source: image }, { texture }, [
    image.width,
    image.height,
  ]);
  return texture.createView();
}
