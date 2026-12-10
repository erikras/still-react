import { createElement, Fragment } from "react";
import { describe, expect, it } from "vitest";
import { renderToMarkup } from "../index.js";
import { validateFrameworkMarkup } from "../markup/validate.js";

describe("illegal Framework trees", () => {
  it("rejects a Box root", () => {
    expect(() => renderToMarkup(createElement("box"))).toThrow(
      "A render must contain exactly one top-level <Screen>.",
    );
  });

  it("rejects a Text root", () => {
    expect(() => renderToMarkup(createElement("text", null, "No"))).toThrow(
      "A render must contain exactly one top-level <Screen>.",
    );
  });

  it("rejects a Row root", () => {
    expect(() => renderToMarkup(createElement("row"))).toThrow(
      "A render must contain exactly one top-level <Screen>.",
    );
  });

  it("rejects two top-level Screens", () => {
    expect(() =>
      renderToMarkup(
        createElement(
          Fragment,
          null,
          createElement("screen"),
          createElement("screen"),
        ),
      ),
    ).toThrow("A render must contain exactly one top-level <Screen>.");
  });

  it("rejects a Screen nested in Screen", () => {
    expect(() =>
      renderToMarkup(
        createElement("screen", null, createElement("screen")),
      ),
    ).toThrow(
      "<Screen> cannot contain <Screen>. A <Screen> may only appear at the root.",
    );
  });

  it("rejects a Screen nested in Box", () => {
    expect(() =>
      renderToMarkup(
        createElement(
          "screen",
          null,
          createElement("box", null, createElement("screen")),
        ),
      ),
    ).toThrow(
      "<Box> cannot contain <Screen>. A <Screen> may only appear at the root.",
    );
  });

  it("rejects a Screen nested in Row", () => {
    expect(() =>
      renderToMarkup(
        createElement(
          "screen",
          null,
          createElement("row", null, createElement("screen")),
        ),
      ),
    ).toThrow(
      "<Row> cannot contain <Screen>. A <Screen> may only appear at the root.",
    );
  });

  it("rejects a Screen nested in Column", () => {
    expect(() =>
      renderToMarkup(
        createElement(
          "screen",
          null,
          createElement("column", null, createElement("screen")),
        ),
      ),
    ).toThrow(
      "<Column> cannot contain <Screen>. A <Screen> may only appear at the root.",
    );
  });

  it("rejects host elements nested inside Text", () => {
    expect(() =>
      renderToMarkup(
        createElement(
          "screen",
          null,
          createElement("text", null, createElement("box")),
        ),
      ),
    ).toThrow(
      "<Text> cannot contain <Box>. <Text> may only contain text values.",
    );
  });

  it("rethrows errors captured while React renders a nested component", () => {
    function BrokenWidget(): never {
      throw new Error("dashboard render exploded");
    }

    expect(() =>
      renderToMarkup(
        createElement("screen", null, createElement(BrokenWidget)),
      ),
    ).toThrow("dashboard render exploded");
  });

  it("rejects nested layout classes in emitted HTML", () => {
    expect(() =>
      validateFrameworkMarkup(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <div class="layout layout--row layout--stretch-cross layout--justify-start gap--none"></div>
</div>`),
    ).toThrow(
      "Framework forbids nested layouts. Nested Row and Column must compile to flex inside a single layout.",
    );
  });

  it("rejects a title_bar inside a layout in emitted HTML", () => {
    expect(() =>
      validateFrameworkMarkup(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <div class="title_bar"></div>
</div>`),
    ).toThrow("Framework forbids a title_bar inside a layout.");
  });

  it.each([
    "view",
    "view--half_horizontal",
    "view--half_vertical",
    "view--quadrant",
    "mashup",
    "mashup-cell",
    "screen",
  ])("rejects the %s platform wrapper class in emitted HTML", (className) => {
    expect(() =>
      validateFrameworkMarkup(
        `<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none"><div class="${className}"></div></div>`,
      ),
    ).toThrow(
      "Framework plugin markup must not emit view, mashup, or screen wrappers; the platform provides those.",
    );
  });
});

describe("legal Framework trees", () => {
  it("allows a title_bar sibling after the single layout", () => {
    expect(() =>
      validateFrameworkMarkup(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <div class="flex flex--row flex--stretch-y flex--content-start gap--none"></div>
</div>
<div class="title_bar">
  <span class="title">Legal title</span>
</div>`),
    ).not.toThrow();
  });

  it("validates single-quoted class attributes", () => {
    expect(() =>
      validateFrameworkMarkup(
        `<div class='layout layout--col'><span class='text--base'>Safe</span></div>`,
      ),
    ).not.toThrow();
  });

  it("uses flex for a Column nested inside a Row", async () => {
    const html = await renderToMarkup(
      createElement(
        "screen",
        null,
        createElement(
          "row",
          null,
          createElement("text", null, "Left"),
          createElement(
            "column",
            null,
            createElement("text", null, "Top"),
            createElement("text", null, "Bottom"),
          ),
        ),
      ),
    );

    expect(html).toBe(`<div class="layout layout--row layout--stretch-cross layout--justify-start gap--none">
  <span class="text--base">Left</span>
  <div class="flex flex--col flex--stretch-x flex--top gap--none">
    <span class="text--base">Top</span>
    <span class="text--base">Bottom</span>
  </div>
</div>`);
    expect(html.match(/class="layout\b/gu)).toHaveLength(1);
  });

  it("uses one column layout for two top-level Rows", () => {
    const html = renderToMarkup(
      createElement(
        "screen",
        null,
        createElement(
          "row",
          null,
          createElement("text", null, "First left"),
          createElement("text", null, "First right"),
        ),
        createElement(
          "row",
          null,
          createElement("text", null, "Second left"),
          createElement("text", null, "Second right"),
        ),
      ),
    );

    expect(html).toBe(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <div class="flex flex--row flex--stretch-y flex--content-start gap--none">
    <span class="text--base">First left</span>
    <span class="text--base">First right</span>
  </div>
  <div class="flex flex--row flex--stretch-y flex--content-start gap--none">
    <span class="text--base">Second left</span>
    <span class="text--base">Second right</span>
  </div>
</div>`);
  });

  it("does not copy unknown host props into class attributes", () => {
    const html = renderToMarkup(
      createElement(
        "screen",
        { className: "screen view mashup title_bar" },
        createElement(
          "box",
          { class: "layout view--quadrant mashup-cell" },
          createElement("text", null, "Safe"),
        ),
      ),
    );

    expect(html).toBe(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <div>
    <span class="text--base">Safe</span>
  </div>
</div>`);
  });
  it("rejects a sync function root that does not return an element", () => {
    function Empty() {
      return null;
    }

    expect(() => renderToMarkup(createElement(Empty))).toThrow(
      "A render must contain exactly one top-level <Screen>.",
    );
  });
});
