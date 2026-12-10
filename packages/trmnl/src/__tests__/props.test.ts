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

describe("TRMNL props beyond spacing", () => {
  it("emits sizes, offsets, self-alignment, flex items, and clamps on leaf nodes", () => {
    const { html, warnings } = render(
      createElement(
        "screen",
        null,
        createElement(
          "text",
          { width: 64, grow: true, align: "center", maxLines: 2, paddingX: 8 },
          "Label",
        ),
        createElement("image", { src: "a.png", width: "100%", height: 160, marginTop: 4 }),
        createElement("divider", { position: "absolute", top: 6, left: 0, shrink: false }),
      ),
    );

    expect({ html, warnings }).toEqual({
      html: `<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <span class="text--base px--2 self--center grow w--[64px]" data-clamp="2">Label</span>
  <img class="image image--contain mt--1 w--full h--40" src="a.png">
  <div class="divider shrink-0 absolute top--1.5 left--0"></div>
</div>`,
      warnings: [],
    });
  });

  it("makes a Box with gap or alignment a flex column with flow-width children", () => {
    const { html } = render(
      createElement(
        "screen",
        null,
        createElement("box", { gap: "small", padding: 16, grow: 1, justify: "space-between" }),
        createElement("box", { align: "center" }),
        createElement("box", { padding: 16 }),
      ),
    );

    expect(html).toBe(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <div class="flex flex--col flex--stretch-x flex--between gap--small p--4 grow"></div>
  <div class="flex flex--col flex--center-x flex--top gap--none"></div>
  <div class="p--4"></div>
</div>`);
  });

  it("gives Row and Column padding, sizes, and paint, and Screen borders", () => {
    const { html } = render(
      createElement(
        "screen",
        { borderColor: "black", borderRadius: 8 },
        createElement("text", null, "x"),
        createElement(
          "row",
          { padding: 12, height: 40, background: "light", borderRadius: "small" },
          createElement("text", null, "a"),
        ),
      ),
    );

    expect(html).toBe(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none outline rounded--[8px]">
  <span class="text--base">x</span>
  <div class="flex flex--row flex--stretch-y flex--content-start gap--none p--3 h--[40px] bg--gray-70 rounded--small">
    <span class="text--base">a</span>
  </div>
</div>`);
  });

  it.each([
    [
      createElement("text", { width: 130 }, "x"),
      'Text width 130 has no TRMNL Framework class; sizes are exact up to 128 px and on a scale above that. Use 128 or 144, or "100%".',
    ],
    [
      createElement("box", { top: 5 }),
      "Box top 5 has no TRMNL Framework class; offsets come in 2 px steps up to 14 px, then 4 px steps. Use 4 or 6.",
    ],
    [
      createElement("box", { borderRadius: 60 }),
      'Box borderRadius 60 has no TRMNL Framework class; pixel radii go up to 50. Use 50 or "full".',
    ],
    [createElement("box", { position: "fixed" }), "Box position must be one of relative, absolute."],
    [
      createElement("box", { width: 1.5 }),
      "Box width must be a finite non-negative integer pixel number or a percentage.",
    ],
    [
      createElement("text", { left: -2 }, "x"),
      "Text left must be a finite non-negative integer pixel number.",
    ],
  ])("rejects values without an exact Framework class %#", (child, message) => {
    expect(() => renderToMarkup(createElement("screen", null, child))).toThrow(message);
  });

  it("warns about every prop it cannot express and leaves the markup alone", () => {
    const { html, warnings } = render(
      createElement(
        "screen",
        { justify: "space-between", overflow: "hidden" },
        createElement(
          "text",
          { letterSpacing: 2, lineHeight: 1.2, family: "Inter", gap: 4, overflow: "ellipsis" },
          "x",
        ),
        createElement("divider", { color: "black", thickness: 2 }),
        createElement("box", { width: "50%", borderColor: "black", borderWidth: 2 }),
      ),
    );

    expect({ html, warnings }).toEqual({
      html: `<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <span class="text--base">x</span>
  <div class="divider"></div>
  <div class="outline"></div>
</div>`,
      warnings: [
        "Screen justify=\"space-between\" is ignored on TRMNL: the Framework layout only justifies start, center, or end; put a Column with grow and this justify inside the Screen.",
        "Screen overflow is ignored on TRMNL: TRMNL has no overflow utility (Text can clamp with maxLines).",
        "Text letterSpacing is ignored on TRMNL: TRMNL sets letter spacing for each text size.",
        "Text lineHeight is ignored on TRMNL: TRMNL sets line height for each text size.",
        "Text family is ignored on TRMNL: TRMNL picks the font for each text size.",
        "Text gap is ignored on TRMNL: it has no children to space.",
        "Text overflow is ignored on TRMNL: TRMNL has no overflow utility (Text can clamp with maxLines).",
        "Divider color is ignored on TRMNL: TRMNL dividers draw in the ink their background calls for.",
        "Divider thickness is ignored on TRMNL: TRMNL dividers have one thickness.",
        'Box width="50%" is ignored on TRMNL: TRMNL sizes are pixels or "100%"; other percentages have no Framework class.',
        "Box borderWidth={2} is ignored on TRMNL: TRMNL borders are 1 px lines.",
      ],
    });
  });

  it("warns about a prop exactly when it changes nothing in the markup", async () => {
    const samples: Record<string, unknown> = {
      width: 64, height: 40, minWidth: 10, maxWidth: 100, minHeight: 10, maxHeight: 100,
      padding: 24, paddingX: 24, paddingY: 24, paddingTop: 24, paddingRight: 24, paddingBottom: 24, paddingLeft: 24,
      margin: 24, marginX: 24, marginY: 24, marginTop: 24, marginRight: 24, marginBottom: 24, marginLeft: 24,
      gap: 12, flex: true, grow: true, shrink: false, align: "center", justify: "end",
      position: "absolute", top: 8, right: 8, bottom: 8, left: 8,
      background: "light", borderColor: "black", borderWidth: 1, borderRadius: 8, overflow: "hidden",
      family: "Inter", size: "large", weight: 700, lineHeight: 1.2, letterSpacing: 2, textAlign: "center",
      maxLines: 2, color: "dark", thickness: 2, fit: "cover", invert: true, title: "T",
    };
    const wrap = (kind: string, props: Record<string, unknown>): ReactElement =>
      kind === "screen"
        ? createElement("screen", props, createElement("text", null, "a"))
        : createElement(
            "screen",
            null,
            createElement("text", null, "x"),
            kind === "text"
              ? createElement("text", props, "a")
              : kind === "image"
                ? createElement("image", { src: "a.png", ...props })
                : createElement(kind, props),
          );
    const mismatches: string[] = [];
    for (const kind of ["screen", "row", "column", "box", "text", "image", "divider"]) {
      const baseline = await renderToMarkup(wrap(kind, {}));
      for (const [prop, value] of Object.entries(samples)) {
        const warned: string[] = [];
        let html: string;
        try {
          html = await renderToMarkup(wrap(kind, { [prop]: value }), {
            onWarning: (warning) => warned.push(warning.prop),
          });
        } catch {
          continue;
        }
        if ((html === baseline) !== (warned.length > 0)) {
          mismatches.push(`${kind}.${prop}: ${html === baseline ? "unchanged" : "changed"}, ${warned.length > 0 ? "warned" : "not warned"}`);
        }
      }
    }
    expect(mismatches).toEqual([]);
  });

  it("leaves async output unchanged and reports warnings after it resolves", async () => {
    const warnings: MarkupWarning[] = [];
    async function Late() {
      return createElement("text", { letterSpacing: 1 }, "late");
    }
    const html = await renderToMarkup(
      createElement("screen", null, createElement(Late)),
      { onWarning: (warning) => warnings.push(warning) },
    );
    expect({ html, warnings }).toEqual({
      html: `<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <span class="text--base">late</span>
</div>`,
      warnings: [
        {
          component: "Text",
          prop: "letterSpacing",
          message: "Text letterSpacing is ignored on TRMNL: TRMNL sets letter spacing for each text size.",
        },
      ],
    });
  });
});
