const MAX_IMAGE_EDGE = 2000;
const MAX_SEED_SCORE = 64;

function unit(value: number) {
  return Math.min(1, Math.max(0, value));
}

export interface SealImageRegion {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface SealExtractionOptions {
  region?: SealImageRegion;
  faintInk?: number;
}

export interface ImportedSealImage {
  importedImage: string;
  width: number;
  height: number;
}

export function extractRedSeal(
  image: CanvasImageSource, width: number, height: number, options: SealExtractionOptions = {},
): ImportedSealImage | null {
  const { region, faintInk = 40 } = options;
  const sourceLeft = region ? Math.floor(region.left * width) : 0;
  const sourceTop = region ? Math.floor(region.top * height) : 0;
  const sourceWidth = region ? Math.ceil(region.right * width) - sourceLeft : width;
  const sourceHeight = region ? Math.ceil(region.bottom * height) - sourceTop : height;
  const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(sourceWidth, sourceHeight));
  const minInkScore = Math.max(2, Math.round(14 - faintInk * 0.15));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(sourceWidth * scale));
  canvas.height = Math.max(1, Math.round(sourceHeight * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Cannot create an image canvas");
  const { width: imageWidth, height: imageHeight } = canvas;
  context.drawImage(image, sourceLeft, sourceTop, sourceWidth, sourceHeight, 0, 0, imageWidth, imageHeight);

  const { data } = context.getImageData(0, 0, imageWidth, imageHeight);
  const scores = new Uint8Array(imageWidth * imageHeight);
  const chroma = new Float32Array(scores.length);
  const luminance = new Float32Array(scores.length);
  let peak = 0;
  for (let pixel = 0; pixel < scores.length; pixel++) {
    const offset = pixel * 4;
    if (!data[offset + 3]) continue;
    const red = data[offset];
    const green = data[offset + 1];
    const blue = data[offset + 2];
    // Discount orange and yellow so warm paper and skin are less likely to count as ink.
    const score = Math.max(0, red - Math.max(green, blue) - 1.15 * Math.max(0, green - blue));
    scores[pixel] = score;
    chroma[pixel] = red - (green + blue) / 2 - 0.85 * Math.max(0, green - blue);
    luminance[pixel] = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    peak = Math.max(peak, scores[pixel]);
  }
  if (peak <= minInkScore) return null;

  // Locate the stamp from stronger ink, then retain faint strokes in that area.
  let left = 0;
  let top = 0;
  let right = imageWidth - 1;
  let bottom = imageHeight - 1;
  if (!region) {
    const seedScore = Math.min(MAX_SEED_SCORE, Math.max(minInkScore + 1, Math.floor(peak * 0.7)));
    left = imageWidth;
    top = imageHeight;
    right = -1;
    bottom = -1;
    for (let y = 0; y < imageHeight; y++) {
      for (let x = 0; x < imageWidth; x++) {
        if (scores[y * imageWidth + x] < seedScore) continue;
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x);
        bottom = Math.max(bottom, y);
      }
    }
    const padding = Math.max(4, Math.round(Math.max(right - left, bottom - top) * 0.06));
    left = Math.max(0, left - padding);
    top = Math.max(0, top - padding);
    right = Math.min(imageWidth - 1, right + padding);
    bottom = Math.min(imageHeight - 1, bottom + padding);
  }

  canvas.width = right - left + 1;
  canvas.height = bottom - top + 1;
  const cropped = context.createImageData(canvas.width, canvas.height);
  const pigmentCutoff = Math.max(minInkScore + 1, peak * 0.7);
  const radius = 5;
  const chromaFloor = Math.max(1, 7 - faintInk * 0.075);
  const contrastRange = 53 - faintInk * 0.15;
  const chromaRange = 14 - faintInk * 0.06;
  let inkCount = 0;
  let inkRed = 0;
  let inkGreen = 0;
  let inkBlue = 0;
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const pixel = y * imageWidth + x;
      if (scores[pixel] < pigmentCutoff) continue;
      const offset = pixel * 4;
      inkRed += data[offset];
      inkGreen += data[offset + 1];
      inkBlue += data[offset + 2];
      inkCount++;
    }
  }
  inkRed /= inkCount;
  inkGreen /= inkCount;
  inkBlue /= inkCount;
  for (let y = top; y <= bottom; y++) {
    const row = y * imageWidth;
    const nearbyRows = [Math.max(0, y - radius) * imageWidth, row, Math.min(imageHeight - 1, y + radius) * imageWidth];
    for (let x = left; x <= right; x++) {
      const pixel = row + x;
      const source = pixel * 4;
      if (!data[source + 3] || chroma[pixel] <= chromaFloor) continue;
      const before = Math.max(0, x - radius);
      const after = Math.min(imageWidth - 1, x + radius);
      let localLight = luminance[pixel];
      let localChroma = 0;
      for (const nearby of nearbyRows) {
        localLight = Math.max(localLight, luminance[nearby + before], luminance[nearby + x], luminance[nearby + after]);
        localChroma += chroma[nearby + before] + chroma[nearby + x] + chroma[nearby + after];
      }
      // Luminance carries finer JPEG detail than chroma. Gate that detail on red
      // evidence so a neutral black form line does not become part of the stamp.
      const excessRed = chroma[pixel] - Math.min(5, Math.max(0, localChroma / 18));
      const contrast = unit((localLight - luminance[pixel] - 3) / contrastRange);
      const detail = contrast * unit((excessRed - chromaFloor) / chromaRange);
      const denseInk = Math.max(0.65 * unit((scores[pixel] - 20) / 39), unit((scores[pixel] - 35) / 60));
      const opacity = Math.max(detail, denseInk);
      if (opacity <= 0) continue;
      const target = ((y - top) * canvas.width + x - left) * 4;
      // Use sampled ink color with the estimated coverage to avoid gray paper halos.
      cropped.data[target] = inkRed;
      cropped.data[target + 1] = inkGreen;
      cropped.data[target + 2] = inkBlue;
      cropped.data[target + 3] = data[source + 3] * opacity;
    }
  }
  context.putImageData(cropped, 0, 0);
  return { importedImage: canvas.toDataURL("image/png"), width: canvas.width, height: canvas.height };
}

export async function importSealImage(
  file: File, extraction: SealExtractionOptions | false,
): Promise<ImportedSealImage | null> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = objectUrl;
    await image.decode();
    const { naturalWidth: width, naturalHeight: height } = image;
    if (extraction) return extractRedSeal(image, width, height, extraction);

    const importedImage = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    return { importedImage, width, height };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
