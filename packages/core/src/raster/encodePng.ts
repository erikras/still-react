import { deflateSync } from "node:zlib";

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

/** Encodes already-quantized luminance as a native 1-bit or 2-bit grayscale PNG. */
export function encodeGrayscalePng(
  luminance: Uint8Array,
  width: number,
  height: number,
  bitDepth: 1 | 2,
): Buffer {
  if (
    !Number.isSafeInteger(width) ||
    width <= 0 ||
    !Number.isSafeInteger(height) ||
    height <= 0
  ) {
    throw new Error("PNG dimensions must be positive integers.");
  }
  if (luminance.length !== width * height) {
    throw new Error(
      `Luminance buffer has ${luminance.length} pixels; expected ${width * height} for ${width}x${height}.`,
    );
  }

  const rowByteLength = Math.ceil((width * bitDepth) / 8);
  const scanlines = Buffer.alloc((rowByteLength + 1) * height);
  const maximumSample = (1 << bitDepth) - 1;
  const quantizationStep = 255 / maximumSample;

  for (let y = 0; y < height; y += 1) {
    const rowOffset = y * (rowByteLength + 1);
    scanlines[rowOffset] = 0;
    for (let x = 0; x < width; x += 1) {
      const value = luminance[y * width + x] ?? 0;
      if (value % quantizationStep !== 0) {
        throw new Error(
          `${bitDepth}-bit PNG pixels must use ${bitDepth === 1 ? "0 or 255" : "0, 85, 170, or 255"}; received ${value}.`,
        );
      }
      const sample = value / quantizationStep;
      const bitOffset = x * bitDepth;
      const byteOffset = rowOffset + 1 + Math.floor(bitOffset / 8);
      const shift = 8 - bitDepth - (bitOffset % 8);
      scanlines[byteOffset] =
        (scanlines[byteOffset] ?? 0) | (sample << shift);
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = bitDepth;
  header[9] = 0;
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;

  return Buffer.concat([
    PNG_SIGNATURE,
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(scanlines)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function pngChunk(type: "IHDR" | "IDAT" | "IEND", data: Buffer): Buffer {
  const typeBytes = Buffer.from(type, "ascii");
  const chunk = Buffer.alloc(data.length + 12);
  chunk.writeUInt32BE(data.length, 0);
  typeBytes.copy(chunk, 4);
  data.copy(chunk, 8);
  chunk.writeUInt32BE(crc32(typeBytes, data), data.length + 8);
  return chunk;
}

function crc32(...buffers: readonly Uint8Array[]): number {
  let crc = 0xffff_ffff;
  for (const buffer of buffers) {
    for (const byte of buffer) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit += 1) {
        crc = (crc >>> 1) ^ (crc & 1 ? 0xedb8_8320 : 0);
      }
    }
  }
  return (crc ^ 0xffff_ffff) >>> 0;
}
