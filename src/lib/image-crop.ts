/**
 * Canvas helpers for the shared image editor. Kept framework-free so the crop
 * dialog stays a thin UI shell and the math can be reused by server-less tools.
 */

export type CropArea = {
  x: number;
  y: number;
  width: number;
  height: number;
};

/** Bounding box of a w×h image after rotating it by `rotation` degrees. */
export function rotatedBoundingBox(width: number, height: number, rotation: number) {
  const radians = (rotation * Math.PI) / 180;
  const sin = Math.abs(Math.sin(radians));
  const cos = Math.abs(Math.cos(radians));
  return {
    width: width * cos + height * sin,
    height: width * sin + height * cos,
  };
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("This image could not be loaded."));
    image.src = src;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("This browser could not encode the image."));
      },
      type,
      quality,
    );
  });
}

/**
 * Draws the source image at `rotation`, cuts `area` out of the rotated result
 * and scales it down to `maxWidth`. Returns WebP when the browser can encode it,
 * otherwise JPEG.
 */
export async function renderCroppedImage({
  src,
  area,
  rotation = 0,
  maxWidth = 1600,
  quality = 0.9,
}: {
  src: string;
  area: CropArea;
  rotation?: number;
  maxWidth?: number;
  quality?: number;
}): Promise<Blob> {
  const image = await loadImageElement(src);
  const sourceWidth = image.naturalWidth || image.width;
  const sourceHeight = image.naturalHeight || image.height;
  if (!sourceWidth || !sourceHeight) throw new Error("This image has no pixels to crop.");

  const box = rotatedBoundingBox(sourceWidth, sourceHeight, rotation);
  const stage = document.createElement("canvas");
  stage.width = Math.max(1, Math.round(box.width));
  stage.height = Math.max(1, Math.round(box.height));
  const stageCtx = stage.getContext("2d");
  if (!stageCtx) throw new Error("This browser cannot edit images.");

  stageCtx.translate(stage.width / 2, stage.height / 2);
  stageCtx.rotate((rotation * Math.PI) / 180);
  stageCtx.drawImage(image, -sourceWidth / 2, -sourceHeight / 2);

  const scale = maxWidth > 0 ? Math.min(1, maxWidth / area.width) : 1;
  const output = document.createElement("canvas");
  output.width = Math.max(1, Math.round(area.width * scale));
  output.height = Math.max(1, Math.round(area.height * scale));
  const outputCtx = output.getContext("2d");
  if (!outputCtx) throw new Error("This browser cannot edit images.");

  // JPEG cannot store transparency; paint white first only when WebP is missing.
  const webpSupported = output.toDataURL("image/webp").startsWith("data:image/webp");
  if (!webpSupported) {
    outputCtx.fillStyle = "#ffffff";
    outputCtx.fillRect(0, 0, output.width, output.height);
  }

  outputCtx.imageSmoothingEnabled = true;
  outputCtx.imageSmoothingQuality = "high";
  outputCtx.drawImage(
    stage,
    area.x,
    area.y,
    area.width,
    area.height,
    0,
    0,
    output.width,
    output.height,
  );

  if (webpSupported) {
    const blob = await canvasToBlob(output, "image/webp", quality);
    if (blob.type === "image/webp") return blob;
  }
  return canvasToBlob(output, "image/jpeg", quality);
}

/** Mirrors an image horizontally and returns an object URL for the preview. */
export async function flipImageHorizontally(src: string): Promise<string> {
  const image = await loadImageElement(src);
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot edit images.");
  ctx.translate(width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(image, 0, 0);
  const blob = await canvasToBlob(canvas, "image/webp", 0.95);
  return URL.createObjectURL(blob);
}

export function extensionForMime(mime: string): string {
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/png") return "png";
  if (mime === "image/gif") return "gif";
  return "webp";
}
