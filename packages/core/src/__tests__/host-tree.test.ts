import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToTree } from "../render.js";

describe("host tree", () => {
  it("has a Screen root with a Text child containing Hello TRMNL", () => {
    const tree = renderToTree(
      createElement("screen", null, createElement("text", null, "Hello TRMNL")),
    );
    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "Hello TRMNL" }],
    });
  });
});
