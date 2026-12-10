import { createContext, createElement, useContext } from "react";
import { renderToTree } from "@still-react/core";
import { Box, Screen, Text } from "@still-react/react";
import { describe, expect, it } from "vitest";
import { renderToMarkup } from "../render.js";

const LabelContext = createContext("default-label");

describe("renderToMarkup context", () => {
  it("serializes an async child that reads a wrapping Provider", async () => {
    async function Metric() {
      const label = useContext(LabelContext);
      const data = await Promise.resolve({ value: 40 });
      return createElement("text", null, `${data.value}${label}`);
    }

    const element = createElement(
      LabelContext.Provider,
      { value: "%" },
      createElement("screen", null, createElement(Metric)),
    );

    const markup = await renderToMarkup(element);

    expect(markup).toContain("40%");
    expect(markup).toMatchInlineSnapshot(`
      "<div class=\"layout layout--col layout--stretch-cross layout--justify-start gap--none\">
        <span class=\"text--base\">40%</span>
      </div>"
    `);
    expect(markup.match(/class="layout(?: |")/gu)).toHaveLength(1);
    expect(/^[\x00-\x7f]*$/u.test(markup)).toBe(true);
  });

  it("keeps @still-react/react wrappers and context as host-only IR", async () => {
    async function Status() {
      const label = useContext(LabelContext);
      await Promise.resolve();
      return createElement(Text, null, label);
    }

    const element = createElement(
      LabelContext.Provider,
      { value: "Ready" },
      createElement(
        Screen,
        null,
        createElement(Box, null, createElement(Status)),
      ),
    );

    const tree = await renderToTree(element);
    const markup = await renderToMarkup(element);
    const serializedTree = JSON.stringify(tree);

    expect(tree).toEqual({
      kind: "screen",
      children: [
        {
          kind: "box",
          children: [{ kind: "text", text: "Ready" }],
        },
      ],
    });
    expect(serializedTree).not.toContain("{{");
    expect(serializedTree).not.toContain("{%");
    expect(serializedTree).not.toContain("layout--col");
    expect(serializedTree).not.toContain("title_bar");
    expect(serializedTree).not.toContain("text--base");
    expect(markup).toContain("Ready");
    expect(markup.match(/class="layout(?: |")/gu)).toHaveLength(1);
  });
});
