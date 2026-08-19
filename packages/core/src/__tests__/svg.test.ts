import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToSvg } from "../render.js";

describe("svg", () => {
  it("emits a self-contained 800x480 SVG that contains Hello TRMNL", async () => {
    const svg = await renderToSvg(
      createElement("screen", null, createElement("text", null, "Hello TRMNL")),
    );
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toMatch(/width="800"/);
    expect(svg).toMatch(/height="480"/);
    expect(svg).toContain('viewBox="0 0 800 480"');
    expect(svg).toContain('fill="#ffffff"');
    expect(svg).toContain("Hello TRMNL");
    expect(svg).toContain("data:font/ttf;base64,");
    expect(svg).not.toContain("foreignObject");
  });
});
