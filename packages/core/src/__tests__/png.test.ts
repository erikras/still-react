import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToPng } from "../render.js";

describe("png", () => {
  it("emits an 800x480 PNG that is not blank", async () => {
    const [png, blankPng] = await Promise.all([
      renderToPng(
        createElement("screen", null, createElement("text", null, "Hello TRMNL")),
      ),
      renderToPng(createElement("screen")),
    ]);
    expect(png.byteLength).toBeGreaterThan(0);
    expect(Array.from(png.slice(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
    expect(view.getUint32(16)).toBe(800);
    expect(view.getUint32(20)).toBe(480);
    expect(view.getUint8(24)).toBe(1);
    expect(view.getUint8(25)).toBe(0);
    expect(png.equals(blankPng)).toBe(false);
  });
});
