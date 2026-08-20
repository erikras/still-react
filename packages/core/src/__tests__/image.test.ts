import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import { createElement } from "react";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { renderToSvg } from "../render.js";

const COLOR_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAQAAAACCAYAAAB/qH1jAAAAFUlEQVR4nGP8z8AARAwMjBCKAUMAAHj9Bf8U7PM0AAAAAElFTkSuQmCC",
  "base64",
);
const WHITE_JPEG = Buffer.from(
  "/9j/4AAQSkZJRgABAgAAAQABAAD//gAQTGF2YzYyLjI4LjEwMgD/2wBDAAgEBAQEBAUFBQUFBQYGBgYGBgYGBgYGBgYHBwcICAgHBwcGBgcHCAgICAkJCQgICAgJCQoKCgwMCwsODg4RERT/xABLAAEBAAAAAAAAAAAAAAAAAAAABwEBAAAAAAAAAAAAAAAAAAAAABABAAAAAAAAAAAAAAAAAAAAABEBAAAAAAAAAAAAAAAAAAAAAP/AABEIAAEAAgMBIgACEQADEQD/2gAMAwEAAhEDEQA/AL+AD//Z",
  "base64",
);

describe("Milestone 5 local images", () => {
  let fixtureDirectory: string | undefined;
  let pngPath: string;
  let jpegPath: string;
  let invalidPath: string;
  let missingPath: string;

  beforeAll(async () => {
    fixtureDirectory = await mkdtemp(join(tmpdir(), "react-trmnl-images-"));
    pngPath = join(fixtureDirectory, "color.png");
    jpegPath = join(fixtureDirectory, "white.jpg");
    invalidPath = join(fixtureDirectory, "invalid.png");
    missingPath = join(fixtureDirectory, "missing.png");
    await Promise.all([
      writeFile(pngPath, COLOR_PNG),
      writeFile(jpegPath, WHITE_JPEG),
      writeFile(invalidPath, "not an image"),
    ]);
  });

  afterAll(async () => {
    if (fixtureDirectory !== undefined) {
      await rm(fixtureDirectory, { recursive: true, force: true });
    }
  });

  it("embeds PNG bytes and renders contain and cover with clipping", async () => {
    const src = relative(process.cwd(), pngPath);
    const [containSvg, coverSvg] = await Promise.all([
      renderToSvg(imageScreen(src, "contain")),
      renderToSvg(imageScreen(src, "cover")),
    ]);

    expect(containSvg).toContain('href="data:image/png;base64,');
    expect(containSvg).toContain('preserveAspectRatio="xMidYMid meet"');
    expect(coverSvg).toContain('preserveAspectRatio="xMidYMid slice"');
    expect(containSvg).toContain(
      '<clipPath id="clip-1" clipPathUnits="userSpaceOnUse"><rect x="0" y="0" width="8" height="8"/></clipPath>',
    );
    expect(containSvg).toContain('clip-path="url(#clip-1)"');
    expect(containSvg).toContain('filter="url(#image-grayscale)"');

    const containRenderer = new Resvg(containSvg);
    expect(containRenderer.imagesToResolve()).toEqual([]);
    const contain = containRenderer.render();
    const cover = new Resvg(coverSvg).render();

    expect(pixelAt(contain.pixels, contain.width, 1, 1)).toEqual([
      255, 255, 255, 255,
    ]);
    expect(pixelAt(contain.pixels, contain.width, 1, 3)).toEqual([
      54, 54, 54, 255,
    ]);
    expect(pixelAt(contain.pixels, contain.width, 6, 3)).toEqual([
      18, 18, 18, 255,
    ]);
    expect(pixelAt(cover.pixels, cover.width, 1, 1)).toEqual([
      54, 54, 54, 255,
    ]);
    expect(pixelAt(cover.pixels, cover.width, 6, 1)).toEqual([
      18, 18, 18, 255,
    ]);
  });

  it("detects and embeds JPEG bytes", async () => {
    const svg = await renderToSvg(
      imageScreen(relative(process.cwd(), jpegPath)),
    );

    expect(svg).toContain('href="data:image/jpeg;base64,');
    expect(svg).toContain('preserveAspectRatio="xMidYMid meet"');
    expect(() => new Resvg(svg).render()).not.toThrow();
  });

  it("rejects remote, malformed, and unsupported image inputs", async () => {
    await expect(
      renderToSvg(imageScreen("https://example.com/avatar.png")),
    ).rejects.toThrow(
      "Image src must be a local file path; URL sources are not supported",
    );
    await expect(
      renderToSvg(imageScreen(relative(process.cwd(), invalidPath))),
    ).rejects.toThrow("must contain PNG or JPEG data");
    await expect(renderToSvg(imageScreen(missingPath))).rejects.toThrow(
      "Could not load local image",
    );
    await expect(
      renderToSvg(imageScreen(relative(process.cwd(), pngPath), "fill")),
    ).rejects.toThrow("Image fit must be one of contain, cover.");
  });
});

function imageScreen(src: string, fit?: string) {
  return createElement(
    "screen",
    null,
    createElement("image", { src, fit, width: 8, height: 8 }),
  );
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
