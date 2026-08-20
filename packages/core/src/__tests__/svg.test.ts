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
      '<rect x="10" y="10" width="50" height="30" rx="4" fill="#aaaaaa"/>',
    );
    expect(svg).toContain(
      '<rect x="11" y="11" width="48" height="28" rx="3" fill="none" stroke="#000000" stroke-width="2"/>',
    );
    expect(svg).toContain(
      '<clipPath id="clip-1" clipPathUnits="userSpaceOnUse"><rect x="10" y="10" width="50" height="30" rx="4"/></clipPath>',
    );
    expect(svg).toContain('<g clip-path="url(#clip-1)">');
    expect(svg).toContain(
      '<rect x="50" y="20" width="20" height="10" fill="#555555"/>',
    );
    expect(svg).toContain(
      '<line x1="10" y1="51" x2="110" y2="51" stroke="#000000" stroke-width="2"/>',
    );
    expect(svg.indexOf('fill="#555555"')).toBeLessThan(
      svg.indexOf('stroke="#000000"'),
    );

    const image = new Resvg(svg).render();
    expect(pixelAt(image.pixels, image.width, 20, 25)).toEqual([
      170, 170, 170, 255,
    ]);
    expect(pixelAt(image.pixels, image.width, 55, 25)).toEqual([
      85, 85, 85, 255,
    ]);
    expect(pixelAt(image.pixels, image.width, 59, 25)).toEqual([
      0, 0, 0, 255,
    ]);
    expect(pixelAt(image.pixels, image.width, 65, 25)).toEqual([
      255, 255, 255, 255,
    ]);
  });

  it("inverts every Ink paint on an inverted screen", () => {
    const tree = visualTree();
    tree.props = { ...tree.props, invert: true };
    const svg = serializeSvg(tree, []);

    expect(svg).toContain(
      '<rect x="0" y="0" width="120" height="80" fill="#000000"/>',
    );
    expect(svg).toContain(
      '<rect x="10" y="10" width="50" height="30" rx="4" fill="#555555"/>',
    );
    expect(svg).toContain(
      '<rect x="11" y="11" width="48" height="28" rx="3" fill="none" stroke="#ffffff" stroke-width="2"/>',
    );
    expect(svg).toContain(
      '<rect x="50" y="20" width="20" height="10" fill="#aaaaaa"/>',
    );
    expect(svg).toContain(
      '<line x1="10" y1="51" x2="110" y2="51" stroke="#ffffff" stroke-width="2"/>',
    );

    const image = new Resvg(svg).render();
    expect(pixelAt(image.pixels, image.width, 20, 25)).toEqual([
      85, 85, 85, 255,
    ]);
    expect(pixelAt(image.pixels, image.width, 55, 25)).toEqual([
      170, 170, 170, 255,
    ]);
    expect(pixelAt(image.pixels, image.width, 59, 25)).toEqual([
      255, 255, 255, 255,
    ]);
    expect(pixelAt(image.pixels, image.width, 65, 25)).toEqual([
      0, 0, 0, 255,
    ]);
  });

  it("inverts the default screen background and text Ink through JSX", async () => {
    const text = () => createElement("text", { color: "black" }, "Invert");
    const [inverted, notInverted, omitted] = await Promise.all([
      renderToSvg(createElement("screen", { invert: true }, text())),
      renderToSvg(createElement("screen", { invert: false }, text())),
      renderToSvg(createElement("screen", null, text())),
    ]);

    expect(inverted).toContain(
      '<rect x="0" y="0" width="800" height="480" fill="#000000"/>',
    );
    expect(inverted).toMatch(/<text\b[^>]* fill="#ffffff"/u);
    expect(notInverted).toContain(
      '<rect x="0" y="0" width="800" height="480" fill="#ffffff"/>',
    );
    expect(notInverted).toMatch(/<text\b[^>]* fill="#000000"/u);
    expect(notInverted).toBe(omitted);
  });

  it("inverts a black device default background to white", () => {
    const tree = visualTree();
    tree.props = { invert: true };
    const svg = serializeSvg(tree, [], {
      device: {
        id: "black-background",
        width: 120,
        height: 80,
        pixelRatio: 1,
        colorMode: { type: "mono", bits: 1 },
        background: 0,
      },
    });

    expect(svg).toContain(
      '<rect x="0" y="0" width="120" height="80" fill="#ffffff"/>',
    );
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
            color: "dark",
          },
          "A < B & C",
        ),
      ),
    );

    expect(svg).toContain(
      '<text x="110" y="29.275391" text-anchor="middle" font-family="Inter" font-size="20" font-weight="700" fill="#555555" xml:space="preserve">A &lt; B &amp; C</text>',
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
    expect(svg).toMatch(
      /<text\b[^>]* fill="#000000"[^>]*>Hello TRMNL<\/text>/u,
    );

    const renderer = new Resvg(svg, {
      font: { loadSystemFonts: false },
    });
    expect(renderer.imagesToResolve()).toEqual([]);
  });

  it("rejects invalid visual values", async () => {
    await expect(
      renderToSvg(createElement("screen", { invert: "yes" })),
    ).rejects.toThrow("Screen invert must be a boolean.");
    await expect(
      renderToSvg(
        createElement("screen", null, createElement("box", {
          width: 10,
          height: 10,
          background: "#eeeeee",
        })),
      ),
    ).rejects.toThrow(
      "Container background must be one of black, dark, light, white.",
    );
    await expect(
      renderToSvg(
        createElement("screen", null, createElement("divider", { thickness: 3 })),
      ),
    ).rejects.toThrow("Divider thickness must be one of 1, 2, 4.");

    const invalidDividerTree = visualTree();
    invalidDividerTree.children[1].props = { thickness: 3 };
    expect(() => serializeSvg(invalidDividerTree, [])).toThrow(
      "Divider thickness must be one of 1, 2, 4.",
    );

    const invalidBorderTree = visualTree();
    invalidBorderTree.children[0].props = { borderWidth: 3 };
    expect(() => serializeSvg(invalidBorderTree, [])).toThrow(
      "Container borderWidth must be one of 0, 1, 2, 4.",
    );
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
    props: { background: "white" },
    layout: { x: 0, y: 0, width: 120, height: 80 },
    children: [
      {
        kind: "box",
        props: {
          background: "light",
          borderWidth: 2,
          borderRadius: 4,
          overflow: "hidden",
        },
        layout: { x: 10, y: 10, width: 50, height: 30 },
        children: [
          {
            kind: "box",
            props: { background: "dark" },
            layout: { x: 50, y: 20, width: 20, height: 10 },
            children: [],
          },
        ],
      },
      {
        kind: "divider",
        props: { thickness: 2 },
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
