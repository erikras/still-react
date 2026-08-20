import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { renderToMarkup } from "../index.js";

describe("TRMNL Framework markup backend", () => {
  it("renders inner Private Plugin markup", () => {
    const html = renderToMarkup(
      createElement(
        "screen",
        null,
        createElement("text", null, "Hello TRMNL"),
      ),
    );

    expect(html).toBe(`<div class="layout layout--col">
  <span class="text--base">Hello TRMNL</span>
</div>`);
  });

  it("unwraps a top-level Row into the single layout", () => {
    const html = renderToMarkup(
      createElement(
        "screen",
        null,
        createElement(
          "row",
          null,
          createElement("text", null, "Left"),
          createElement("text", null, "Right"),
        ),
      ),
    );

    expect(html).toBe(`<div class="layout layout--row">
  <span class="text--base">Left</span>
  <span class="text--base">Right</span>
</div>`);
  });

  it("unwraps a top-level Column into the single layout", () => {
    const html = renderToMarkup(
      createElement(
        "screen",
        null,
        createElement(
          "column",
          null,
          createElement("text", null, "Top"),
          createElement("text", null, "Bottom"),
        ),
      ),
    );

    expect(html).toBe(`<div class="layout layout--col">
  <span class="text--base">Top</span>
  <span class="text--base">Bottom</span>
</div>`);
  });

  it("uses flex for a Row nested inside a Column", () => {
    const html = renderToMarkup(
      createElement(
        "screen",
        null,
        createElement(
          "column",
          null,
          createElement("text", null, "Heading"),
          createElement(
            "row",
            {
              align: "center",
              justify: "space-between",
              gap: "xsmall",
              grow: 1,
              shrink: 0,
            },
            createElement("text", null, "A"),
            createElement("text", null, "B"),
          ),
        ),
      ),
    );

    expect(html).toBe(`<div class="layout layout--col">
  <span class="text--base">Heading</span>
  <div class="flex flex--row flex--center-y flex--between gap--xsmall grow shrink-0">
    <span class="text--base">A</span>
    <span class="text--base">B</span>
  </div>
</div>`);
    expect(html.match(/class="layout\b/gu)).toHaveLength(1);
  });

  it("maps Box paint, spacing, border rails, and child text ink", () => {
    const html = renderToMarkup(
      createElement(
        "screen",
        null,
        createElement(
          "box",
          {
            background: "light",
            borderColor: "black",
            borderWidth: 2,
            padding: 8,
          },
          createElement("text", { color: "dark" }, "Card"),
        ),
      ),
    );

    expect(html).toBe(`<div class="layout layout--col">
  <div class="p--[8px] bg--gray-70 border--h-black border--v-black">
    <span class="text--base text--gray-30">Card</span>
  </div>
</div>`);
  });

  it("maps Screen invert only to inverse on the layout", () => {
    const inverted = renderToMarkup(
      createElement(
        "screen",
        { invert: true },
        createElement("text", null, "On"),
      ),
    );
    const normal = renderToMarkup(
      createElement("screen", null, createElement("text", null, "Off")),
    );

    expect(inverted).toBe(`<div class="layout layout--col inverse">
  <span class="text--base">On</span>
</div>`);
    expect(normal).toBe(`<div class="layout layout--col">
  <span class="text--base">Off</span>
</div>`);
  });

  it("rejects a non-boolean Screen invert", () => {
    expect(() =>
      renderToMarkup(createElement("screen", { invert: "yes" })),
    ).toThrow("Screen invert must be a boolean.");
  });

  it("orients Divider from its parent arrangement", () => {
    const column = renderToMarkup(
      createElement(
        "screen",
        null,
        createElement("column", null, createElement("divider")),
      ),
    );
    const row = renderToMarkup(
      createElement(
        "screen",
        null,
        createElement("row", null, createElement("divider")),
      ),
    );

    expect(column).toBe(`<div class="layout layout--col">
  <div class="divider"></div>
</div>`);
    expect(row).toBe(`<div class="layout layout--row">
  <div class="divider--v"></div>
</div>`);
  });

  it("passes an Image source through and maps cover fit", () => {
    const html = renderToMarkup(
      createElement(
        "screen",
        null,
        createElement("image", { src: "fixtures/photo.png", fit: "cover" }),
      ),
    );

    expect(html).toBe(`<div class="layout layout--col">
  <img class="image image--cover" src="fixtures/photo.png">
</div>`);
  });

  it("maps every Ink for Text and Box backgrounds", () => {
    const inks = ["black", "dark", "light", "white"] as const;
    const html = renderToMarkup(
      createElement(
        "screen",
        null,
        ...inks.flatMap((ink) => [
          createElement("text", { key: `text-${ink}`, color: ink }, ink),
          createElement("box", { key: `box-${ink}`, background: ink }),
        ]),
      ),
    );

    expect(html).toBe(`<div class="layout layout--col">
  <span class="text--base text--black">black</span>
  <div class="bg--black"></div>
  <span class="text--base text--gray-30">dark</span>
  <div class="bg--gray-30"></div>
  <span class="text--base text--gray-70">light</span>
  <div class="bg--gray-70"></div>
  <span class="text--base text--white">white</span>
  <div class="bg--white"></div>
</div>`);
  });

  it("maps documented layout, gap, padding, and text utilities", () => {
    const html = renderToMarkup(
      createElement(
        "screen",
        {
          align: "end",
          justify: "center",
          gap: 12,
          paddingX: 10,
          background: "dark",
        },
        createElement(
          "text",
          {
            size: 20,
            weight: 600,
            textAlign: "right",
            color: "white",
          },
          "Status",
        ),
      ),
    );

    expect(html).toBe(`<div class="layout layout--col layout--align-end layout--justify-center gap--[12px] px--[10px] bg--gray-30">
  <span class="text--[20px] text--right text--white text--bold">Status</span>
</div>`);
  });

  it("emits the explicit base gap class", () => {
    const html = renderToMarkup(
      createElement(
        "screen",
        { gap: "base" },
        createElement("text", { size: "mega" }, "Status"),
      ),
    );

    expect(html).toBe(`<div class="layout layout--col gap--base">
  <span class="text--mega">Status</span>
</div>`);
  });

  it.each([51, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects invalid numeric gap %s",
    (gap) => {
      expect(() => renderToMarkup(createElement("screen", { gap }))).toThrow(
        "Container gap must be one of none, xsmall, small, base, medium, large, xlarge, xxlarge, or an integer from 0 to 50 pixels.",
      );
    },
  );

  it("emits exact pixel padding instead of snapping to Size tokens", () => {
    const html = renderToMarkup(
      createElement("screen", {
        padding: 250,
        paddingX: 22,
        paddingY: 0,
        paddingTop: 32,
      }),
    );

    expect(html).toBe(
      `<div class="layout layout--col p--[250px] px--[22px] py--[0px] pt--[32px]"></div>`,
    );
  });

  it("emits exact pixel text size instead of snapping to named sizes", () => {
    const html = renderToMarkup(
      createElement(
        "screen",
        null,
        createElement("text", { size: 54 }, "Hero"),
      ),
    );

    expect(html).toBe(`<div class="layout layout--col">
  <span class="text--[54px]">Hero</span>
</div>`);
    expect(html).not.toContain("text--xxxlarge");
  });

  it("maps named padding values onto documented Size tokens", () => {
    const html = renderToMarkup(
      createElement(
        "screen",
        {
          padding: "none",
          paddingX: "xsmall",
          paddingY: "small",
          paddingTop: "base",
          paddingRight: "medium",
          paddingBottom: "large",
          paddingLeft: "xlarge",
        },
        createElement("box", { padding: "xxlarge" }),
      ),
    );

    expect(html).toBe(`<div class="layout layout--col p--0 px--1 py--2 pt--3 pr--4 pb--5 pl--8">
  <div class="p--10"></div>
</div>`);
  });

  it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects invalid numeric text size %s",
    (size) => {
      expect(() =>
        renderToMarkup(
          createElement("screen", null, createElement("text", { size }, "x")),
        ),
      ).toThrow(
        "Text size must be one of small, base, large, xlarge, xxlarge, xxxlarge, mega, giga, tera, peta, or a finite non-negative integer pixel number.",
      );
    },
  );

  it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects invalid numeric padding %s",
    (padding) => {
      expect(() =>
        renderToMarkup(createElement("screen", { padding })),
      ).toThrow(
        "Screen padding must be a named Framework gap or a finite non-negative integer pixel number.",
      );
    },
  );

  it("escapes text content and Image attribute values", () => {
    const html = renderToMarkup(
      createElement(
        "screen",
        null,
        createElement("text", null, `A & <B> "'`),
        createElement("image", { src: `fixtures/a&"b.png` }),
      ),
    );

    expect(html).toBe(`<div class="layout layout--col">
  <span class="text--base">A &amp; &lt;B&gt; &quot;&#39;</span>
  <img class="image image--contain" src="fixtures/a&amp;&quot;b.png">
</div>`);
  });
});
