import { createElement } from "react";
import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";
import { renderToMarkup, type MarkupWarning } from "../index.js";

function render(element: ReactElement): { html: string; warnings: string[] } {
  const warnings: string[] = [];
  const html = renderToMarkup(element, {
    onWarning: (warning: MarkupWarning) => warnings.push(warning.message),
  }) as string;
  return { html, warnings };
}

const text = (label: string) => createElement("text", null, label);

describe("TRMNL layout defaults", () => {
  it("stretches, packs at the start, and leaves no gap when nothing says otherwise", () => {
    const html = renderToMarkup(
      createElement(
        "screen",
        null,
        createElement("row", null, text("A")),
        createElement("column", null, text("B")),
        createElement("box", { align: "center" }, text("C")),
      ),
    );

    expect(html).toBe(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <div class="flex flex--row flex--stretch-y flex--content-start gap--none">
    <span class="text--base">A</span>
  </div>
  <div class="flex flex--col flex--stretch-x flex--top gap--none">
    <span class="text--base">B</span>
  </div>
  <div class="flex flex--col flex--center-x flex--top gap--none">
    <span class="text--base">C</span>
  </div>
</div>`);
  });

  it("packs a stretched Row at its start or end, which flex--stretch-y would center", () => {
    const html = renderToMarkup(
      createElement(
        "screen",
        null,
        createElement("row", { align: "stretch", justify: "start" }, text("A")),
        createElement("row", { align: "stretch", justify: "end" }, text("B")),
        createElement("row", { align: "center", justify: "end" }, text("C")),
      ),
    );

    expect(html).toBe(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <div class="flex flex--row flex--stretch-y flex--content-start gap--none">
    <span class="text--base">A</span>
  </div>
  <div class="flex flex--row flex--stretch-y flex--content-end gap--none">
    <span class="text--base">B</span>
  </div>
  <div class="flex flex--row flex--center-y flex--right gap--none">
    <span class="text--base">C</span>
  </div>
</div>`);
  });

  it("keeps a Column aligned to one side packed at the top, which flex--left would center", () => {
    const html = renderToMarkup(
      createElement(
        "screen",
        null,
        createElement("column", { align: "start" }, text("A")),
        createElement("column", { align: "end", justify: "center" }, text("B")),
      ),
    );

    expect(html).toBe(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <div class="flex flex--col flex--left flex--top gap--none">
    <span class="text--base">A</span>
  </div>
  <div class="flex flex--col flex--right flex--center-y gap--none">
    <span class="text--base">B</span>
  </div>
</div>`);
  });

  it("gives flex a zero basis so siblings split the space evenly, unlike grow", () => {
    const html = renderToMarkup(
      createElement(
        "screen",
        null,
        createElement(
          "row",
          { gap: 12 },
          createElement("column", { flex: 1 }, text("Even")),
          createElement("column", { grow: 1 }, text("Content first")),
        ),
      ),
    );

    expect(html).toBe(`<div class="layout layout--row layout--stretch-cross layout--justify-start gap--[12px]">
  <div class="flex flex--col flex--stretch-x flex--top gap--none grow basis--0">
    <span class="text--base">Even</span>
  </div>
  <div class="flex flex--col flex--stretch-x flex--top gap--none grow">
    <span class="text--base">Content first</span>
  </div>
</div>`);
  });
});

describe("a lone top-level Row or Column", () => {
  it("hands its own layout props to the layout it becomes", () => {
    const html = renderToMarkup(
      createElement(
        "screen",
        { padding: 16, title: "Desk" },
        createElement(
          "column",
          { gap: 8, align: "center", justify: "end", background: "light", width: "100%", grow: 1 },
          text("A"),
          text("B"),
        ),
      ),
    );

    expect(html).toBe(`<div class="layout layout--col layout--align-center layout--justify-end gap--[8px] p--4 bg--gray-70">
  <span class="text--base">A</span>
  <span class="text--base">B</span>
</div>
<div class="title_bar">
  <span class="title">Desk</span>
</div>`);
  });

  it("stays a flex child when the layout could not carry its props", () => {
    const conflict = renderToMarkup(
      createElement(
        "screen",
        { padding: 16 },
        createElement("column", { padding: 8 }, text("Padded twice")),
      ),
    );
    const spaced = renderToMarkup(
      createElement(
        "screen",
        null,
        createElement("row", { justify: "space-between" }, text("L"), text("R")),
      ),
    );
    const sized = renderToMarkup(
      createElement("screen", null, createElement("column", { width: 120 }, text("Narrow"))),
    );

    expect({ conflict, spaced, sized }).toEqual({
      conflict: `<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none p--4">
  <div class="flex flex--col flex--stretch-x flex--top gap--none p--2">
    <span class="text--base">Padded twice</span>
  </div>
</div>`,
      spaced: `<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <div class="flex flex--row flex--stretch-y flex--between gap--none">
    <span class="text--base">L</span>
    <span class="text--base">R</span>
  </div>
</div>`,
      sized: `<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <div class="flex flex--col flex--stretch-x flex--top gap--none w--[120px]">
    <span class="text--base">Narrow</span>
  </div>
</div>`,
    });
  });
});

describe("TRMNL outlines", () => {
  it("draws a border on all four sides with the Framework outline", () => {
    const { html, warnings } = render(
      createElement(
        "screen",
        { borderColor: "black" },
        createElement("box", { borderWidth: 1, borderRadius: 8 }, text("Black")),
        createElement("column", { borderColor: "dark" }, text("Gray")),
        createElement("row", { borderColor: "black", borderWidth: 0 }, text("None")),
      ),
    );

    expect({ html, warnings }).toEqual({
      html: `<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none outline">
  <div class="outline rounded--[8px]">
    <span class="text--base">Black</span>
  </div>
  <div class="flex flex--col flex--stretch-x flex--top gap--none outline outline--muted">
    <span class="text--base">Gray</span>
  </div>
  <div class="flex flex--row flex--stretch-y flex--content-start gap--none">
    <span class="text--base">None</span>
  </div>
</div>`,
      warnings: [],
    });
  });

  it("reports outline colors and corners the Framework cannot draw", () => {
    const { html, warnings } = render(
      createElement(
        "screen",
        null,
        createElement("box", { borderColor: "white", borderRadius: 4 }),
        createElement("box", { borderColor: "light", borderWidth: 0 }),
        createElement("box", { borderWidth: 1, borderRadius: 4 }),
        createElement("box", { borderColor: "dark", borderRadius: "small" }),
      ),
    );

    expect({ html, warnings }).toEqual({
      html: `<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <div class="rounded--[4px]"></div>
  <div></div>
  <div class="outline rounded--[4px]"></div>
  <div class="outline outline--muted rounded--small"></div>
</div>`,
      warnings: [
        'Box borderColor="white" is ignored on TRMNL: TRMNL outlines are black or dark gray.',
        "Box borderRadius={4} is ignored on TRMNL: TRMNL outlines have 8 px corners.",
        'Box borderRadius="small" is ignored on TRMNL: TRMNL outlines have 8 px corners.',
      ],
    });
  });
});
