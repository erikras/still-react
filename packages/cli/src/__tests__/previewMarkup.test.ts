import { describe, expect, it } from "vitest";
import {
  PREVIEW_LAYOUTS,
  screenClassName,
  wrapLayoutMarkup,
} from "../previewMarkup.js";
import { einkFilter, previewPageDocument, screenDocument } from "../previewPage.js";

const MARKUP = '<div class="layout layout--col">\n  <span class="text--base">Hi</span>\n</div>\n';

describe("preview markup", () => {
  it("wraps each layout the way TRMNL nests views and mashups", () => {
    expect(
      Object.fromEntries(
        PREVIEW_LAYOUTS.map((layout) => [layout.name, wrapLayoutMarkup(MARKUP, layout.name)]),
      ),
    ).toMatchInlineSnapshot(`
      {
        "full": "<div class="view view--full">
      <div class="layout layout--col">
        <span class="text--base">Hi</span>
      </div>
      </div>",
        "half-horizontal": "<div class="mashup mashup--1Tx1B">
      <div class="view view--half_horizontal">
      <div class="layout layout--col">
        <span class="text--base">Hi</span>
      </div>
      </div>
      <div class="view view--half_horizontal still-slot" aria-hidden="true"></div>
      </div>",
        "half-vertical": "<div class="mashup mashup--1Lx1R">
      <div class="view view--half_vertical">
      <div class="layout layout--col">
        <span class="text--base">Hi</span>
      </div>
      </div>
      <div class="view view--half_vertical still-slot" aria-hidden="true"></div>
      </div>",
        "quadrant": "<div class="mashup mashup--2x2">
      <div class="view view--quadrant">
      <div class="layout layout--col">
        <span class="text--base">Hi</span>
      </div>
      </div>
      <div class="view view--quadrant still-slot" aria-hidden="true"></div>
      <div class="view view--quadrant still-slot" aria-hidden="true"></div>
      <div class="view view--quadrant still-slot" aria-hidden="true"></div>
      </div>",
      }
    `);
  });

  it("uses the OG device classes for each bit depth", () => {
    expect([screenClassName(1), screenClassName(2)]).toEqual([
      "screen screen--og screen--md screen--1bit",
      "screen screen--ogv2 screen--md screen--2bit",
    ]);
  });
});

describe("preview page", () => {
  it("quantizes the e-ink look to two or four ink-to-paper levels over a 4x4 Bayer tile", () => {
    const oneBit = einkFilter(1);
    const twoBit = einkFilter(2);
    const tile = decodeURIComponent(/href="data:image\/svg\+xml,([^"]+)"/u.exec(oneBit)?.[1] ?? "");
    const thresholds = [...tile.matchAll(/fill='rgb\((\d+),/gu)].map((match) => Number(match[1]));

    expect({
      oneBit: {
        id: oneBit.includes('id="still-eink-1"'),
        weights: /k2="([\d.]+)" k3="([\d.]+)"/u.exec(oneBit)?.slice(1),
        red: /<feFuncR type="discrete" tableValues="([^"]+)"/u.exec(oneBit)?.[1],
      },
      twoBit: {
        weights: /k2="([\d.]+)" k3="([\d.]+)"/u.exec(twoBit)?.slice(1),
        red: /<feFuncR type="discrete" tableValues="([^"]+)"/u.exec(twoBit)?.[1],
      },
      srgb: oneBit.includes('color-interpolation-filters="sRGB"'),
      thresholds: [...thresholds].sort((left, right) => left - right),
    }).toEqual({
      oneBit: { id: true, weights: ["0.5000", "0.5000"], red: "0.160 0.910" },
      twoBit: { weights: ["0.7500", "0.2500"], red: "0.160 0.410 0.660 0.910" },
      srgb: true,
      // (n + 0.5) / 16 for n = 0..15: every threshold once.
      thresholds: Array.from({ length: 16 }, (_, n) => Math.round(((n + 0.5) / 16) * 255)),
    });
  });

  it("escapes the title and config and marks missing layouts", () => {
    const page = previewPageDocument({
      title: "<b>Dash</b>.tsx",
      layouts: [
        { name: "full", label: "Full", shortLabel: "Full", width: 800, height: 480, available: true, file: "a&b/Dashboard.tsx" },
        { name: "quadrant", label: "Quadrant", shortLabel: "Quadrant", width: 400, height: 240, available: false, file: "Quadrant.tsx" },
      ],
      framework: { source: "cache", version: "3.4.7" },
    });

    expect({
      title: /<title>([^<]*)<\/title>/u.exec(page)?.[1],
      fullButton: page.includes('data-layout="full" title="Full: a&amp;b/Dashboard.tsx (1)">Full</button>'),
      missingButton: page.includes('data-layout="quadrant" title="Quadrant: no Quadrant.tsx" disabled>'),
      config: page.includes('"title":"\\u003cb>Dash\\u003c/b>.tsx"'),
      frames: (page.match(/<iframe /gu) ?? []).length,
      filters: page.includes('id="still-eink-1"') && page.includes('id="still-eink-2"'),
      bezel: page.includes("var BEZEL = 22;"),
    }).toEqual({
      title: "Still preview - &lt;b&gt;Dash&lt;/b&gt;.tsx",
      fullButton: true,
      missingButton: true,
      config: true,
      frames: 2,
      filters: true,
      bezel: true,
    });
  });

  it("loads TRMNL's CSS and runtime in the screen document when they exist", () => {
    const withFramework = screenDocument({
      source: "cache",
      cssHref: '/__still/framework/3.4.7/plugins.css?"',
      jsHref: "/__still/framework/3.4.7/plugins.js",
    });
    expect({
      css: withFramework.includes('<link rel="stylesheet" href="/__still/framework/3.4.7/plugins.css?&quot;">'),
      js: withFramework.includes('<script src="/__still/framework/3.4.7/plugins.js"></script>'),
      size: withFramework.includes("width: 800px; height: 480px;"),
      hooks: withFramework.includes("window.stillShow") && withFramework.includes("window.stillSettle"),
    }).toEqual({ css: true, js: true, size: true, hooks: true });
  });
});
