import {
  createContext,
  createElement,
  useContext,
  type ReactElement,
} from "react";
import { describe, expect, it } from "vitest";
import { renderToTree } from "../render.js";

const LabelContext = createContext("default-label");
const ThemeContext = createContext("default-theme");

function textScreen(value: string): ReactElement {
  return createElement("screen", null, createElement("text", null, value));
}

describe("pre-walker context stack", () => {
  it("lets an async child read a wrapping Provider", async () => {
    async function Metric() {
      const label = useContext(LabelContext);
      const data = await Promise.resolve({ value: 21 });
      return createElement("text", null, `${data.value}${label}`);
    }

    const tree = await renderToTree(
      createElement(
        LabelContext.Provider,
        { value: "°C" },
        createElement("screen", null, createElement(Metric)),
      ),
    );

    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "21°C" }],
    });
  });

  it("uses the default context value when no Provider is present", async () => {
    async function Metric() {
      const label = useContext(LabelContext);
      await Promise.resolve();
      return createElement("text", null, label);
    }

    const tree = await renderToTree(
      createElement("screen", null, createElement(Metric)),
    );

    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "default-label" }],
    });
  });

  it("lets the innermost nested Provider win", async () => {
    async function Metric() {
      const label = useContext(LabelContext);
      await Promise.resolve();
      return createElement("text", null, label);
    }

    const tree = await renderToTree(
      createElement(
        LabelContext.Provider,
        { value: "outer" },
        createElement(
          "screen",
          null,
          createElement(
            LabelContext.Provider,
            { value: "inner" },
            createElement(Metric),
          ),
        ),
      ),
    );

    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "inner" }],
    });
  });

  it("lets a root sync function read context under a Provider", () => {
    function Page() {
      const label = useContext(LabelContext);
      return textScreen(label);
    }

    const tree = renderToTree(
      createElement(LabelContext.Provider, { value: "Still" }, createElement(Page)),
    );

    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "Still" }],
    });
  });

  it("lets a root sync function call useContext with the default value", () => {
    function Page() {
      const label = useContext(LabelContext);
      return textScreen(label);
    }

    expect(renderToTree(createElement(Page))).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "default-label" }],
    });
  });

  it("keeps sibling async consumers on their own Provider frames", async () => {
    async function ThemeLabel() {
      const theme = useContext(ThemeContext);
      await Promise.resolve();
      return createElement("text", { key: "theme" }, theme);
    }

    async function UnitLabel() {
      const label = useContext(LabelContext);
      await Promise.resolve();
      return createElement("text", { key: "unit" }, label);
    }

    const tree = await renderToTree(
      createElement(
        ThemeContext.Provider,
        { value: "dark" },
        createElement(
          "screen",
          null,
          createElement(
            "column",
            null,
            createElement(ThemeLabel),
            createElement(
              LabelContext.Provider,
              { value: "%" },
              createElement(UnitLabel),
            ),
          ),
        ),
      ),
    );

    expect(tree).toEqual({
      kind: "screen",
      children: [
        {
          kind: "column",
          children: [
            { kind: "text", text: "dark" },
            { kind: "text", text: "%" },
          ],
        },
      ],
    });
  });

  it("keeps a Provider available across an extra async hop", async () => {
    async function Inner() {
      const label = useContext(LabelContext);
      await Promise.resolve();
      return createElement("text", null, label);
    }

    async function Bridge() {
      useContext(LabelContext);
      await Promise.resolve();
      return createElement(Inner);
    }

    const tree = await renderToTree(
      createElement(
        LabelContext.Provider,
        { value: "hop" },
        createElement("screen", null, createElement(Bridge)),
      ),
    );

    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "hop" }],
    });
  });
});
