import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToTree } from "../render.js";

describe("host tree", () => {
  it("has a Screen root with a Text child containing Hello Still", () => {
    const tree = renderToTree(
      createElement("screen", null, createElement("text", null, "Hello Still")),
    );
    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "Hello Still" }],
    });
  });

  it("keeps Liquid and Framework class names out of the host tree", () => {
    const tree = renderToTree(
      createElement(
        "screen",
        { padding: "medium", background: "white", title: "Status" },
        createElement(
          "column",
          { gap: "small" },
          createElement(
            "box",
            { borderRadius: "base" },
            createElement(
              "text",
              { size: "mega", color: "dark" },
              "Ready",
            ),
          ),
        ),
      ),
    );

    expect(tree).toEqual({
      kind: "screen",
      props: { padding: "medium", background: "white", title: "Status" },
      children: [
        {
          kind: "column",
          props: { gap: "small" },
          children: [
            {
              kind: "box",
              props: { borderRadius: "base" },
              children: [
                {
                  kind: "text",
                  text: "Ready",
                  props: { size: "mega", color: "dark" },
                },
              ],
            },
          ],
        },
      ],
    });

    const serializedTree = JSON.stringify(tree);
    for (const targetSyntax of [
      "{{",
      "{%",
      "layout--col",
      "title_bar",
      "text--base",
    ]) {
      expect(serializedTree).not.toContain(targetSyntax);
    }
  });
});
