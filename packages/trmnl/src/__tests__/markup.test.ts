import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { renderToMarkup } from "../index.js";
import { serializeMarkup } from "../markup/serialize.js";

describe("TRMNL Framework markup backend", () => {
  it("keeps the single-layout emit when Screen has no title props", () => {
    const html = renderToMarkup(
      createElement(
        "screen",
        null,
        createElement("text", null, "Hello TRMNL"),
      ),
    );

    expect(html).toBe(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <span class="text--base">Hello TRMNL</span>
</div>`);
  });

  it("emits Screen title chrome after the layout while nested containers stay flex", async () => {
    const html = await renderToMarkup(
      createElement(
        "screen",
        { title: "System status" },
        createElement(
          "column",
          null,
          createElement("text", null, "Overview"),
          createElement(
            "row",
            null,
            createElement("text", null, "Online"),
            createElement(
              "column",
              null,
              createElement("text", null, "Updated"),
            ),
          ),
        ),
      ),
    );

    expect(html).toBe(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <span class="text--base">Overview</span>
  <div class="flex flex--row flex--stretch-y flex--content-start gap--none">
    <span class="text--base">Online</span>
    <div class="flex flex--col flex--stretch-x flex--top gap--none">
      <span class="text--base">Updated</span>
    </div>
  </div>
</div>
<div class="title_bar">
  <span class="title">System status</span>
</div>`);
    expect(html.match(/class="layout\b/gu)).toHaveLength(1);
    expect(html).not.toMatch(/class="(?:view|mashup|mashup-cell|screen)\b/gu);
  });

  it("matches Framework title, instance, and adaptive icon markup", async () => {
    const html = await renderToMarkup(
      createElement("screen", {
        title: "Caf\u00e9 & <Alerts>",
        subtitle: `M\u00e1laga "North"`,
        titleIcon: "icons/rocket\ud83d\ude80&.svg",
      }),
    );

    expect(html).toBe(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none"></div>
<div class="title_bar">
  <img class="image image--adaptive" src="icons/rocket&#128640;&amp;.svg">
  <span class="title">Caf&#233; &amp; &lt;Alerts&gt;</span>
  <span class="instance">M&#225;laga &quot;North&quot;</span>
</div>`);
    expect(
      [...html].every((character) => character.charCodeAt(0) <= 0x7f),
    ).toBe(true);
  });

  it.each([
    [
      "subtitle",
      "Production",
      `<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none"></div>
<div class="title_bar">
  <span class="instance">Production</span>
</div>`,
    ],
    [
      "titleIcon",
      "icons/plugin.svg",
      `<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none"></div>
<div class="title_bar">
  <img class="image image--adaptive" src="icons/plugin.svg">
</div>`,
    ],
  ] as const)(
    "emits title_bar when only Screen %s is set",
    (name, value, expected) => {
      expect(
        renderToMarkup(createElement("screen", { [name]: value })),
      ).toBe(expected);
    },
  );

  it.each([
    ["title", 42],
    ["subtitle", false],
    ["titleIcon", null],
  ] as const)("rejects a non-string Screen %s", (name, value) => {
    expect(() =>
      renderToMarkup(createElement("screen", { [name]: value })),
    ).toThrow(`Screen ${name} must be a string.`);
  });

  it("shows Liquid in content as written instead of handing it to TRMNL", async () => {
    const html = await renderToMarkup(
      createElement(
        "screen",
        {
          title: "{{ title }}",
          subtitle: "{% subtitle %}",
          titleIcon: "https://still.test/{{icon}}.png",
        },
        createElement("text", null, "Standup {{ user.email }} {%- raw -%}"),
        createElement("image", { src: "https://still.test/{{a}}.png" }),
      ),
    );

    expect(html).not.toMatch(/\{[{%]/u);
    expect(html).toContain(
      "Standup &#123;&#123; user.email &#125;&#125; &#123;%- raw -%&#125;",
    );
    expect(html).toContain(
      'src="https://still.test/&#123;&#123;a&#125;&#125;.png"',
    );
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

    expect(html).toBe(`<div class="layout layout--row layout--stretch-cross layout--justify-start gap--none">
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

    expect(html).toBe(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <span class="text--base">Top</span>
  <span class="text--base">Bottom</span>
</div>`);
  });

  it("uses flex for a Row nested inside a Column", async () => {
    const html = await renderToMarkup(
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

    expect(html).toBe(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <span class="text--base">Heading</span>
  <div class="flex flex--row flex--center-y flex--between gap--xsmall grow shrink-0">
    <span class="text--base">A</span>
    <span class="text--base">B</span>
  </div>
</div>`);
    expect(html.match(/class="layout\b/gu)).toHaveLength(1);
  });

  it("maps layout and nested flex alignment in both directions", () => {
    const columnLayout = renderToMarkup(
      createElement(
        "screen",
        { align: "stretch", justify: "start" },
        createElement("text", null, "Alignment matrix"),
        createElement(
          "row",
          { align: "start", justify: "start" },
          createElement("text", null, "Row start"),
        ),
        createElement(
          "row",
          { align: "end", justify: "end" },
          createElement("text", null, "Row end"),
        ),
        createElement(
          "row",
          { align: "stretch", justify: "center" },
          createElement("text", null, "Row stretch"),
        ),
        createElement(
          "column",
          { align: "start", justify: "start" },
          createElement("text", null, "Column start"),
        ),
        createElement(
          "column",
          { align: "center", justify: "center" },
          createElement("text", null, "Column center"),
        ),
        createElement(
          "column",
          { align: "end", justify: "end" },
          createElement("text", null, "Column end"),
        ),
        createElement(
          "column",
          { align: "stretch", justify: "space-around" },
          createElement("text", null, "Column stretch"),
        ),
      ),
    );
    const rowLayout = renderToMarkup(
      createElement(
        "screen",
        { align: "stretch", justify: "end" },
        createElement(
          "row",
          null,
          createElement("text", null, "Left"),
          createElement("text", null, "Right"),
        ),
      ),
    );

    expect(columnLayout).toBe(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <span class="text--base">Alignment matrix</span>
  <div class="flex flex--row flex--top flex--left gap--none">
    <span class="text--base">Row start</span>
  </div>
  <div class="flex flex--row flex--bottom flex--right gap--none">
    <span class="text--base">Row end</span>
  </div>
  <div class="flex flex--row flex--stretch-y flex--center-x gap--none">
    <span class="text--base">Row stretch</span>
  </div>
  <div class="flex flex--col flex--left flex--top gap--none">
    <span class="text--base">Column start</span>
  </div>
  <div class="flex flex--col flex--center-x flex--center-y gap--none">
    <span class="text--base">Column center</span>
  </div>
  <div class="flex flex--col flex--right flex--bottom gap--none">
    <span class="text--base">Column end</span>
  </div>
  <div class="flex flex--col flex--stretch-x flex--around gap--none">
    <span class="text--base">Column stretch</span>
  </div>
</div>`);
    expect(rowLayout).toBe(`<div class="layout layout--row layout--stretch-cross layout--justify-end gap--none">
  <span class="text--base">Left</span>
  <span class="text--base">Right</span>
</div>`);
  });

  it("maps start and center alignment on the outer layout", () => {
    expect({
      start: renderToMarkup(createElement("screen", { align: "start" })),
      center: renderToMarkup(createElement("screen", { align: "center" })),
    }).toEqual({
      start: '<div class="layout layout--col layout--align-start layout--justify-start gap--none"></div>',
      center: '<div class="layout layout--col layout--align-center layout--justify-start gap--none"></div>',
    });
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

    expect(html).toBe(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <div class="p--2 bg--gray-70 outline">
    <span class="text--base text--gray-30">Card</span>
  </div>
</div>`);
  });

  it("maps border defaults and every named radius into exact HTML", () => {
    const html = renderToMarkup(
      createElement(
        "screen",
        null,
        createElement("box", { borderColor: "dark", borderRadius: "xsmall" }),
        createElement("box", { borderWidth: 1, borderRadius: "medium" }),
        createElement("box", {
          borderColor: "white",
          borderWidth: 0,
          borderRadius: "large",
        }),
        createElement("box", {
          borderColor: "light",
          borderWidth: 4,
          borderRadius: "xlarge",
        }),
        createElement("box", { borderRadius: "xxlarge" }),
        createElement("image", { src: "fixtures/photo.png", fit: "contain" }),
      ),
    );

    expect(html).toBe(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <div class="outline outline--muted rounded--xsmall"></div>
  <div class="outline rounded--medium"></div>
  <div class="rounded--large"></div>
  <div class="rounded--xlarge"></div>
  <div class="rounded--xxlarge"></div>
  <img class="image image--contain" src="fixtures/photo.png">
</div>`);
  });

  it.each([undefined, "", "   ", 42])("rejects invalid Image src %#", (src) => {
    expect(() =>
      renderToMarkup(createElement("screen", null, createElement("image", { src }))),
    ).toThrow("Image src must be a non-empty string.");
  });

  it.each(["fill", 1])("rejects invalid Image fit %#", (fit) => {
    expect(() =>
      renderToMarkup(
        createElement(
          "screen",
          null,
          createElement("image", { src: "fixtures/photo.png", fit }),
        ),
      ),
    ).toThrow("Image fit must be one of contain, cover.");
  });

  it.each([3, -1, "2"])("rejects invalid Box borderWidth %#", (borderWidth) => {
    expect(() =>
      renderToMarkup(
        createElement("screen", null, createElement("box", { borderWidth })),
      ),
    ).toThrow("Box borderWidth must be one of 0, 1, 2, 4.");
  });

  it.each([
    ["screen", "background", "Screen background"],
    ["box", "background", "Box background"],
    ["box", "borderColor", "Box borderColor"],
    ["text", "color", "Text color"],
  ] as const)("rejects invalid %s %s", (kind, property, owner) => {
    expect(() =>
      renderToMarkup(
        kind === "screen"
          ? createElement("screen", { [property]: "gray" })
          : createElement(
              "screen",
              null,
              createElement(
                kind,
                { [property]: "gray" },
                kind === "text" ? "Invalid ink" : undefined,
              ),
            ),
      ),
    ).toThrow(`${owner} must be one of black, dark, light, white.`);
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

    expect(inverted).toBe(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none inverse">
  <span class="text--base">On</span>
</div>`);
    expect(normal).toBe(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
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

    expect(column).toBe(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <div class="divider"></div>
</div>`);
    expect(row).toBe(`<div class="layout layout--row layout--stretch-cross layout--justify-start gap--none">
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

    expect(html).toBe(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <img class="image image--cover" src="fixtures/photo.png">
</div>`);
  });

  it("serializes direct Box and Image nodes with absent or explicit props", () => {
    expect(
      serializeMarkup({
        kind: "screen",
        children: [
          { kind: "box", children: [] },
          { kind: "box", children: [], props: {} },
          { kind: "image", props: { src: "fixtures/direct.png" } },
        ],
      }),
    ).toBe(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <div></div>
  <div></div>
  <img class="image image--contain" src="fixtures/direct.png">
</div>`);

    expect(() =>
      serializeMarkup({
        kind: "screen",
        children: [{ kind: "image" }],
      }),
    ).toThrow("Image src must be a non-empty string.");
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

    expect(html).toBe(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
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
          paddingX: 12,
          background: "dark",
        },
        createElement(
          "text",
          {
            size: "large",
            weight: 600,
            textAlign: "right",
            color: "white",
          },
          "Status",
        ),
      ),
    );

    expect(html).toBe(`<div class="layout layout--col layout--align-end layout--justify-center gap--[12px] px--3 bg--gray-30">
  <span class="text--large text--right text--white text--bold">Status</span>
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

    expect(html).toBe(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--base">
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

  it("maps exact pixel padding onto the Framework's 4 px spacing scale", () => {
    const html = renderToMarkup(
      createElement("screen", {
        padding: 384,
        paddingX: 24,
        paddingY: 0,
        paddingTop: 32,
      }),
    );

    expect(html).toBe(
      `<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none p--96 px--6 py--0 pt--8"></div>`,
    );
  });

  it.each([
    [{ padding: 10 }, 'Screen padding 10 has no TRMNL Framework class; padding and margin come in 4 px steps. Use 8 or 12, or a named gap such as "small".'],
    [{ paddingX: 52 }, 'Screen paddingX 52 has no TRMNL Framework class; padding and margin come in 4 px steps. Use 48 or 56, or a named gap such as "small".'],
    [{ padding: 400 }, 'Screen padding 400 has no TRMNL Framework class; padding and margin come in 4 px steps. Use 384, or a named gap such as "small".'],
  ])("rejects padding off the Framework scale instead of snapping %#", (props, message) => {
    expect(() =>
      renderToMarkup(createElement("screen", props as Record<string, number>)),
    ).toThrow(message);
  });

  it("rejects numeric text sizes, which have no Framework class", () => {
    expect(() =>
      renderToMarkup(
        createElement("screen", null, createElement("text", { size: 54 }, "Hero")),
      ),
    ).toThrow(
      "Text size 54 has no TRMNL Framework class; TRMNL sets type in named sizes tuned to its fonts. Use one of small, base, large, xlarge, xxlarge, xxxlarge, mega, giga, tera, peta.",
    );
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

    expect(html).toBe(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none p--0 px--1 py--2 pt--3 pr--4 pb--5 pl--8">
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

    expect(html).toBe(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <span class="text--base">A &amp; &lt;B&gt; &quot;&#39;</span>
  <img class="image image--contain" src="fixtures/a&amp;&quot;b.png">
</div>`);
  });

  it("maps boolean and 0/1 grow, shrink, and flex onto grow, basis--0, and shrink-0", () => {
    const numeric = renderToMarkup(
      createElement(
        "screen",
        null,
        createElement(
          "column",
          null,
          createElement(
            "row",
            { grow: 1, shrink: 0 },
            createElement("text", null, "Numeric"),
          ),
        ),
      ),
    );
    const flags = renderToMarkup(
      createElement(
        "screen",
        null,
        createElement(
          "column",
          null,
          createElement(
            "row",
            { grow: true, shrink: false, flex: true },
            createElement("text", null, "Flags"),
          ),
          createElement(
            "row",
            { grow: false, shrink: true, flex: 0 },
            createElement("text", null, "Off"),
          ),
        ),
      ),
    );

    expect(numeric).toBe(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <div class="flex flex--row flex--stretch-y flex--content-start gap--none grow shrink-0">
    <span class="text--base">Numeric</span>
  </div>
</div>`);
    expect(flags).toBe(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <div class="flex flex--row flex--stretch-y flex--content-start gap--none grow basis--0 shrink-0">
    <span class="text--base">Flags</span>
  </div>
  <div class="flex flex--row flex--stretch-y flex--content-start gap--none">
    <span class="text--base">Off</span>
  </div>
</div>`);
  });

  it.each([2, -1, 0.5, "yes"])("rejects invalid grow %s", (grow) => {
    expect(() =>
      renderToMarkup(
        createElement(
          "screen",
          null,
          createElement(
            "column",
            null,
            createElement("row", { grow }, createElement("text", null, "x")),
          ),
        ),
      ),
    ).toThrow("Container grow must be a boolean, 0, or 1.");
  });

  it("maps named and numeric margin onto Size-scale and exact pixel classes", () => {
    const html = renderToMarkup(
      createElement(
        "screen",
        null,
        createElement("text", null, "Keep"),
        createElement(
          "column",
          {
            margin: "none",
            marginX: "xsmall",
            marginY: "small",
            marginTop: "base",
            marginRight: "medium",
            marginBottom: "large",
            marginLeft: "xlarge",
          },
          createElement("box", { margin: "xxlarge", marginTop: 12 }),
        ),
      ),
    );

    expect(html).toBe(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <span class="text--base">Keep</span>
  <div class="flex flex--col flex--stretch-x flex--top gap--none m--0 mx--1 my--2 mt--3 mr--4 mb--5 ml--8">
    <div class="m--10 mt--3"></div>
  </div>
</div>`);
  });

  it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects invalid numeric margin %s",
    (margin) => {
      expect(() =>
        renderToMarkup(
          createElement("screen", null, createElement("box", { margin })),
        ),
      ).toThrow(
        "Box margin must be a named Framework gap or a finite non-negative integer pixel number.",
      );
    },
  );

  it("maps named and numeric borderRadius onto Framework rounded classes", () => {
    const html = renderToMarkup(
      createElement(
        "screen",
        null,
        createElement("box", { borderRadius: "none" }),
        createElement("box", { borderRadius: "small" }),
        createElement("box", { borderRadius: "base" }),
        createElement("box", { borderRadius: "full" }),
        createElement("box", { borderRadius: 6 }),
      ),
    );

    expect(html).toBe(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <div class="rounded--none"></div>
  <div class="rounded--small"></div>
  <div class="rounded--base"></div>
  <div class="rounded--full"></div>
  <div class="rounded--[6px]"></div>
</div>`);
  });

  it("rejects an invented borderRadius name", () => {
    expect(() =>
      renderToMarkup(
        createElement("screen", null, createElement("box", { borderRadius: "tiny" })),
      ),
    ).toThrow(
      "Box borderRadius must be one of none, xsmall, small, base, medium, large, xlarge, xxlarge, full, or a finite non-negative integer pixel number.",
    );
  });

  it("maps named and numeric font weights onto text--bold only when bold", () => {
    const html = renderToMarkup(
      createElement(
        "screen",
        null,
        createElement("text", { weight: "bold" }, "Bold"),
        createElement("text", { weight: "regular" }, "Regular"),
        createElement("text", { weight: 400 }, "Book"),
        createElement("text", { weight: 600 }, "Semibold"),
      ),
    );

    expect(html).toBe(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <span class="text--base text--bold">Bold</span>
  <span class="text--base">Regular</span>
  <span class="text--base">Book</span>
  <span class="text--base text--bold">Semibold</span>
</div>`);
  });

  it.each(["semibold", 550, 1000, true])("rejects invalid text weight %s", (weight) => {
    expect(() =>
      renderToMarkup(
        createElement("screen", null, createElement("text", { weight }, "x")),
      ),
    ).toThrow(
      "Text weight must be one of regular, bold, 100, 200, 300, 400, 500, 600, 700, 800, 900.",
    );
  });

  it("rejects a non-positive maxLines without inventing a class", () => {
    expect(() =>
      renderToMarkup(
        createElement("screen", null, createElement("text", { maxLines: 0 }, "x")),
      ),
    ).toThrow("Text maxLines must be a finite positive integer.");
  });
});
