import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import { createElement } from "react";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { encodeGrayscalePng } from "../raster/encodePng.js";
import {
  quantizeLuminance,
  rgbaToLuminance,
} from "../raster/epaper.js";
import { renderToPng } from "../render.js";

const COLOR_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAQAAAACCAYAAAB/qH1jAAAAFUlEQVR4nGP8z8AARAwMjBCKAUMAAHj9Bf8U7PM0AAAAAElFTkSuQmCC",
  "base64",
);

describe("Milestone 6 e-paper output", () => {
  let fixtureDirectory: string | undefined;
  let colorImagePath: string;

  beforeAll(async () => {
    fixtureDirectory = await mkdtemp(join(tmpdir(), "react-trmnl-epaper-"));
    colorImagePath = join(fixtureDirectory, "color.png");
    await writeFile(colorImagePath, COLOR_PNG);
  });

  afterAll(async () => {
    if (fixtureDirectory !== undefined) {
      await rm(fixtureDirectory, { recursive: true, force: true });
    }
  });

  it("converts the complete RGBA raster to 8-bit luminance over white", () => {
    const rgba = Uint8Array.from([
      255, 0, 0, 255,
      0, 255, 0, 255,
      0, 0, 255, 255,
      0, 0, 0, 0,
      0, 0, 0, 128,
    ]);

    expect(Array.from(rgbaToLuminance(rgba, 5, 1))).toEqual([
      54, 182, 18, 255, 127,
    ]);
  });

  it("applies the 1-bit threshold and four-level 2-bit quantization", () => {
    const input = Uint8Array.from([
      0, 42, 43, 85, 127, 128, 170, 212, 213, 255,
    ]);

    expect(Array.from(quantizeLuminance(input, 10).pixels)).toEqual([
      0, 0, 0, 0, 0, 255, 255, 255, 255, 255,
    ]);
    expect(
      Array.from(
        quantizeLuminance(input, 10, { colorMode: "2bit" }).pixels,
      ),
    ).toEqual([0, 0, 85, 85, 85, 170, 170, 170, 255, 255]);
    expect(
      Array.from(
        quantizeLuminance(Uint8Array.from([127, 128]), 2, {
          threshold: 128,
        }).pixels,
      ),
    ).toEqual([0, 255]);
  });

  it("optionally applies a deterministic 4x4 Bayer pattern", () => {
    const middleGray = new Uint8Array(16).fill(128);
    const expectedMono = [
      0, 255, 0, 255,
      255, 0, 255, 0,
      0, 255, 0, 255,
      255, 0, 255, 0,
    ];

    expect(
      Array.from(
        quantizeLuminance(middleGray, 4, { dither: "bayer" }).pixels,
      ),
    ).toEqual(expectedMono);
    expect(
      Array.from(
        quantizeLuminance(middleGray, 4, {
          colorMode: "2bit",
          dither: "bayer",
        }).pixels,
      ),
    ).toEqual(expectedMono.map((value) => (value === 0 ? 85 : 170)));
  });

  it("rejects invalid runtime quantization options", () => {
    const input = Uint8Array.from([128]);

    expect(() =>
      quantizeLuminance(input, 1, { colorMode: "3bit" as "1bit" }),
    ).toThrow('PNG colorMode must be either "1bit" or "2bit".');
    expect(() =>
      quantizeLuminance(input, 1, { dither: "random" as "none" }),
    ).toThrow('PNG dither must be either "none" or "bayer".');
    expect(() =>
      quantizeLuminance(input, 1, { threshold: 128.5 }),
    ).toThrow("PNG threshold must be an integer from 0 to 255.");
  });

  it("encodes packed grayscale scanlines that a PNG decoder accepts", () => {
    const twoBit = encodeGrayscalePng(
      Uint8Array.from([0, 85, 170, 255, 85]),
      5,
      1,
      2,
    );

    expect(pngHeader(twoBit)).toEqual({
      width: 5,
      height: 1,
      bitDepth: 2,
      colorType: 0,
    });
    const decoded = decodePng(twoBit, 5, 1);
    expect([0, 1, 2, 3, 4].map((x) => pixelAt(decoded, 5, x, 0)[0])).toEqual([
      0, 85, 170, 255, 85,
    ]);
  });

  it("renders high-contrast text as a valid 800x480 1-bit grayscale PNG", async () => {
    const png = await renderToPng(
      createElement(
        "screen",
        null,
        createElement("text", { size: 32 }, "Hello TRMNL"),
      ),
      { colorMode: "1bit" },
    );

    expect(pngHeader(png)).toEqual({
      width: 800,
      height: 480,
      bitDepth: 1,
      colorType: 0,
    });
    const decoded = decodePng(png, 800, 480);
    const values = new Set<number>();
    for (let offset = 0; offset < decoded.length; offset += 4) {
      values.add(decoded[offset] ?? -1);
    }
    expect(values).toEqual(new Set([0, 255]));
  });

  it("quantizes local raster-image luminance into a 2-bit grayscale PNG", async () => {
    const src = relative(process.cwd(), colorImagePath);
    const png = await renderToPng(
      createElement(
        "screen",
        null,
        createElement("image", { src, width: 4, height: 2 }),
      ),
      { colorMode: "2bit" },
    );

    expect(pngHeader(png)).toEqual({
      width: 800,
      height: 480,
      bitDepth: 2,
      colorType: 0,
    });
    const decoded = decodePng(png, 800, 480);
    expect([0, 1, 2, 3].map((x) => pixelAt(decoded, 800, x, 0)[0])).toEqual([
      85, 85, 0, 0,
    ]);
  });
});

function pngHeader(png: Buffer): {
  width: number;
  height: number;
  bitDepth: number;
  colorType: number;
} {
  expect(Array.from(png.subarray(0, 8))).toEqual([
    137, 80, 78, 71, 13, 10, 26, 10,
  ]);
  expect(png.toString("ascii", 12, 16)).toBe("IHDR");
  return {
    width: png.readUInt32BE(16),
    height: png.readUInt32BE(20),
    bitDepth: png[24] ?? -1,
    colorType: png[25] ?? -1,
  };
}

function decodePng(png: Buffer, width: number, height: number): Buffer {
  const dataUri = `data:image/png;base64,${png.toString("base64")}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><image width="${width}" height="${height}" href="${dataUri}"/></svg>`;
  return new Resvg(svg).render().pixels;
}

function pixelAt(
  pixels: Buffer,
  width: number,
  x: number,
  y: number,
): number[] {
  const offset = (y * width + x) * 4;
  return Array.from(pixels.subarray(offset, offset + 4));
}
