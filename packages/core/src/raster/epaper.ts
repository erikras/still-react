export type PngColorMode = "1bit" | "2bit";
export type DitherMode = "none" | "bayer";

export interface EpaperOutputOptions {
  colorMode?: PngColorMode;
  dither?: DitherMode;
  /** Luminance cutoff used by 1-bit output. */
  threshold?: number;
}

export interface QuantizedLuminance {
  bitDepth: 1 | 2;
  pixels: Uint8Array;
}

const DEFAULT_THRESHOLD = 128;
const BAYER_4X4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
] as const;

/** Converts RGBA pixels to 8-bit luminance, compositing transparency over white. */
export function rgbaToLuminance(
  rgba: Uint8Array,
  width: number,
  height: number,
): Uint8Array {
  assertDimensions(width, height);
  const pixelCount = width * height;
  if (rgba.length !== pixelCount * 4) {
    throw new Error(
      `RGBA buffer has ${rgba.length} bytes; expected ${pixelCount * 4} for ${width}x${height}.`,
    );
  }

  const luminance = new Uint8Array(pixelCount);
  for (let pixel = 0; pixel < pixelCount; pixel += 1) {
    const offset = pixel * 4;
    const alpha = rgba[offset + 3] ?? 0;
    const weighted =
      2_126 * (rgba[offset] ?? 0) +
      7_152 * (rgba[offset + 1] ?? 0) +
      722 * (rgba[offset + 2] ?? 0);
    luminance[pixel] = Math.round(
      (weighted * alpha + 2_550_000 * (255 - alpha)) / 2_550_000,
    );
  }
  return luminance;
}

/** Quantizes 8-bit luminance only after the complete scene has been rasterized. */
export function quantizeLuminance(
  luminance: Uint8Array,
  width: number,
  options: EpaperOutputOptions = {},
): QuantizedLuminance {
  if (!Number.isSafeInteger(width) || width <= 0) {
    throw new Error("Quantization width must be a positive integer.");
  }
  if (luminance.length % width !== 0) {
    throw new Error(
      `Luminance buffer length ${luminance.length} is not divisible by width ${width}.`,
    );
  }

  const colorMode = options.colorMode ?? "1bit";
  if (colorMode !== "1bit" && colorMode !== "2bit") {
    throw new Error('PNG colorMode must be either "1bit" or "2bit".');
  }
  const dither = options.dither ?? "none";
  if (dither !== "none" && dither !== "bayer") {
    throw new Error('PNG dither must be either "none" or "bayer".');
  }
  const threshold = options.threshold ?? DEFAULT_THRESHOLD;
  if (!Number.isInteger(threshold) || threshold < 0 || threshold > 255) {
    throw new Error("PNG threshold must be an integer from 0 to 255.");
  }

  const pixels = new Uint8Array(luminance.length);
  const quantizationStep = colorMode === "1bit" ? 255 : 85;
  for (let index = 0; index < luminance.length; index += 1) {
    const x = index % width;
    const y = Math.floor(index / width);
    const value =
      (luminance[index] ?? 0) +
      (dither === "bayer"
        ? bayerOffset(x, y) * quantizationStep
        : 0);

    if (colorMode === "1bit") {
      pixels[index] = value < threshold ? 0 : 255;
    } else {
      pixels[index] = Math.max(0, Math.min(3, Math.round(value / 85))) * 85;
    }
  }

  return {
    bitDepth: colorMode === "1bit" ? 1 : 2,
    pixels,
  };
}

function bayerOffset(x: number, y: number): number {
  const matrixValue = BAYER_4X4[(y % 4) * 4 + (x % 4)] ?? 0;
  return (matrixValue + 0.5) / 16 - 0.5;
}

function assertDimensions(width: number, height: number): void {
  if (
    !Number.isSafeInteger(width) ||
    width <= 0 ||
    !Number.isSafeInteger(height) ||
    height <= 0
  ) {
    throw new Error("Raster dimensions must be positive integers.");
  }
}
