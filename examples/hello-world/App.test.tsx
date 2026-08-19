import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { renderToTree } from "@react-trmnl/core";
import App from "./App.js";

describe("hello-world example", () => {
  it("renders the public Screen and Text primitives through the custom reconciler", () => {
    expect(renderToTree(createElement(App))).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "Hello TRMNL" }],
    });
  });
});
