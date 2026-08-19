import { createElement } from "react";
import { Resvg } from "@resvg/resvg-js";
import { describe, expect, it } from "vitest";
import type { LaidOutScreenNode } from "../layout/types.js";
import { renderToSvg } from "../render.js";
import { serializeSvg } from "../svg/serialize.js";

describe("Milestone 4 SVG backend", () => {
  it("serializes box paint, borders, dividers, and clipping from laid-out coordinates", () => {
    const svg = serializeSvg(visualTree(), []);

    expect(svg).toContain(
      '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80" viewBox="0 0 120 80">',
    );
    expect(svg).toContain(
      '<rect x="0" y="0" width="120" height="80" fill="#ffffff"/>',
    );
    expect(svg).toContain(
      '<rect x="10" y="10" width="50" height="30" rx="4" fill="#eeeeee"/>',
    );
    expect(svg).toContain(
      '<rect x="11" y="11" width="48" height="28" rx="3" fill="none" stroke="#111111" stroke-width="2"/>',
    );
    expect(svg).toContain(
      '<clipPath id="clip-1" clipPathUnits="userSpaceOnUse"><rect x="10" y="10" width="50" height="30" rx="4"/></clipPath>',
    );
    expect(svg).toContain('<g clip-path="url(#clip-1)">');
    expect(svg).toContain(
      '<rect x="50" y="20" width="20" height="10" fill="#222222"/>',
    );
    expect(svg).toContain(
      '<line x1="10" y1="51" x2="110" y2="51" stroke="#333333" stroke-width="2"/>',
    );
    expect(svg.indexOf('fill="#222222"')).toBeLessThan(
      svg.indexOf('stroke="#111111"'),
    );

    const image = new Resvg(svg).render();
    expect(pixelAt(image.pixels, image.width, 55, 25)).toEqual([
      34, 34, 34, 255,
    ]);
    expect(pixelAt(image.pixels, image.width, 59, 25)).toEqual([
      17, 17, 17, 255,
    ]);
    expect(pixelAt(image.pixels, image.width, 65, 25)).toEqual([
      255, 255, 255, 255,
    ]);
  });

  it("renders measured text at its laid-out baseline and embeds the exact font face", async () => {
    const svg = await renderToSvg(
      createElement(
        "screen",
        { padding: 10 },
        createElement(
          "text",
          {
            width: 200,
            size: 20,
            weight: 700,
            lineHeight: 24,
            textAlign: "center",
            color: "#444444",
          },
          "A < B & C",
        ),
      ),
    );

    expect(svg).toContain(
      '<text x="110" y="29.275391" text-anchor="middle" font-family="Inter" font-size="20" font-weight="700" fill="#444444" xml:space="preserve">A &lt; B &amp; C</text>',
    );
    expect(svg).toContain("data:font/ttf;base64,");
    expect(svg).toContain("font-weight:700");
    expect(svg).not.toContain('x="400" y="240"');
  });

  it("assigns deterministic, render-local clip IDs in tree order", () => {
    const tree = nestedClippingTree();
    const first = serializeSvg(tree, []);
    const second = serializeSvg(tree, []);

    expect(first).toBe(second);
    expect(first.indexOf('<clipPath id="clip-1"')).toBeLessThan(
      first.indexOf('<clipPath id="clip-2"'),
    );
    expect(first).toContain('<g clip-path="url(#clip-1)">');
    expect(first).toContain('<g clip-path="url(#clip-2)">');
    expect(first).not.toMatch(/clip-[a-f\d-]{16,}/u);
  });

  it("adds bounds only when debug output is requested", async () => {
    const element = createElement(
      "screen",
      null,
      createElement("box", { width: 20, height: 10 }),
    );
    const normal = await renderToSvg(element);
    const debug = await renderToSvg(element, { debug: true });

    expect(normal).not.toContain('id="debug-bounds"');
    expect(debug).toContain('id="debug-bounds"');
    expect(debug).toContain('data-debug-kind="screen"');
    expect(debug).toContain(
      '<rect data-debug-kind="box" x="0" y="0" width="20" height="10"/>',
    );
  });

  it("contains no HTML, browser-only SVG, or external resources", async () => {
    const svg = await renderToSvg(
      createElement("screen", null, createElement("text", null, "Hello TRMNL")),
    );

    expect(svg).not.toMatch(/<(?:html|body|div|foreignObject|script)\b/iu);
    expect(svg).not.toMatch(/(?:href|src)=["']https?:/iu);
    expect(svg).not.toContain("display:flex");
    expect(svg).not.toContain("position:absolute");

    const renderer = new Resvg(svg, {
      font: { loadSystemFonts: false },
    });
    expect(renderer.imagesToResolve()).toEqual([]);
  });

  it("rejects visual values that could make output external or unstable", async () => {
    await expect(
      renderToSvg(
        createElement("screen", null, createElement("box", {
          width: 10,
          height: 10,
          background: "url(https://example.com/pixel.png)",
        })),
      ),
    ).rejects.toThrow("Container background cannot reference an external URL.");
    await expect(
      renderToSvg(
        createElement("screen", null, createElement("divider", { thickness: 0 })),
      ),
    ).rejects.toThrow("Divider thickness must be a finite number greater than zero.");
    await expect(
      renderToSvg(
        createElement("screen", null, createElement("text", null, "bad\u0000text")),
      ),
    ).rejects.toThrow("SVG values cannot contain XML-invalid character U+0000.");
  });
});

function visualTree(): LaidOutScreenNode {
  return {
    kind: "screen",
    layout: { x: 0, y: 0, width: 120, height: 80 },
    children: [
      {
        kind: "box",
        props: {
          background: "#eeeeee",
          borderColor: "#111111",
          borderWidth: 2,
          borderRadius: 4,
          overflow: "hidden",
        },
        layout: { x: 10, y: 10, width: 50, height: 30 },
        children: [
          {
            kind: "box",
            props: { background: "#222222" },
            layout: { x: 50, y: 20, width: 20, height: 10 },
            children: [],
          },
        ],
      },
      {
        kind: "divider",
        props: { color: "#333333", thickness: 2 },
        layout: { x: 10, y: 50, width: 100, height: 2 },
      },
    ],
  };
}

function nestedClippingTree(): LaidOutScreenNode {
  return {
    kind: "screen",
    layout: { x: 0, y: 0, width: 100, height: 100 },
    children: [
      {
        kind: "box",
        props: { overflow: "hidden" },
        layout: { x: 10, y: 10, width: 80, height: 80 },
        children: [
          {
            kind: "box",
            props: { overflow: "hidden" },
            layout: { x: 20, y: 20, width: 60, height: 60 },
            children: [],
          },
        ],
      },
    ],
  };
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
