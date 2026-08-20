import {
  Fragment,
  createContext,
  createElement,
  useContext,
  type ReactElement,
} from "react";
import { describe, expect, it } from "vitest";
import { renderToTree } from "../render.js";
import { createTreeRenderer } from "../reconciler/renderer.js";

describe("Milestone 1 host tree", () => {
  it("preserves composition, conditions, arrays, fragments, and custom components", () => {
    const SuffixContext = createContext("?");

    function Metric({ label, value }: { label: string; value: number }): ReactElement {
      const suffix = useContext(SuffixContext);
      return createElement(
        "row",
        null,
        createElement("text", null, label),
        createElement("text", null, value, suffix),
      );
    }

    const metrics = [
      { id: "temperature", label: "Temperature", value: 21 },
      { id: "humidity", label: "Humidity", value: 40 },
    ];

    const tree = renderToTree(
      createElement(
        SuffixContext.Provider,
        { value: "%" },
        createElement(
          "screen",
          null,
          createElement(
            Fragment,
            null,
            false && createElement("text", null, "Hidden"),
            createElement(
              "box",
              null,
              createElement(
                "column",
                null,
                metrics.map((metric) =>
                  createElement(Metric, { ...metric, key: metric.id }),
                ),
                null,
                undefined,
              ),
            ),
          ),
        ),
      ),
    );

    expect(tree).toEqual({
      kind: "screen",
      children: [
        {
          kind: "box",
          children: [
            {
              kind: "column",
              children: [
                {
                  kind: "row",
                  children: [
                    { kind: "text", text: "Temperature" },
                    { kind: "text", text: "21%" },
                  ],
                },
                {
                  kind: "row",
                  children: [
                    { kind: "text", text: "Humidity" },
                    { kind: "text", text: "40%" },
                  ],
                },
              ],
            },
          ],
        },
      ],
    });
  });

  it("replaces props and applies keyed insertion, movement, and removal", () => {
    const renderer = createTreeRenderer();
    const frame = (props: Record<string, unknown>, labels: string[]) =>
      createElement(
        "screen",
        null,
        createElement(
          "row",
          props,
          labels.map((label) => createElement("text", { key: label }, label)),
        ),
      );

    expect(
      renderer.render(frame({ status: "initial", obsolete: true }, ["A", "B", "C"])),
    ).toEqual({
      kind: "screen",
      children: [
        {
          kind: "row",
          props: { status: "initial", obsolete: true },
          children: [
            { kind: "text", text: "A" },
            { kind: "text", text: "B" },
            { kind: "text", text: "C" },
          ],
        },
      ],
    });

    expect(renderer.render(frame({ status: "updated" }, ["C", "D", "A"]))).toEqual({
      kind: "screen",
      children: [
        {
          kind: "row",
          props: { status: "updated" },
          children: [
            { kind: "text", text: "C" },
            { kind: "text", text: "D" },
            { kind: "text", text: "A" },
          ],
        },
      ],
    });
  });

  it("commits updates to an existing raw text instance", () => {
    const renderer = createTreeRenderer();
    const frame = (value: string) =>
      createElement("screen", null, createElement("text", null, value));

    renderer.render(frame("before"));

    expect(renderer.render(frame("after"))).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "after" }],
    });
  });

  it("rejects raw text outside Text", () => {
    expect(() => renderToTree(createElement("screen", null, "unwrapped"))).toThrow(
      "Raw text must be wrapped in <Text>.",
    );
  });

  it("rejects children inside Divider", () => {
    expect(() =>
      renderToTree(
        createElement(
          "screen",
          null,
          createElement("divider", null, createElement("text", null, "No")),
        ),
      ),
    ).toThrow("A <Divider> cannot contain children.");
  });

  it("rejects children inside Image", () => {
    expect(() =>
      renderToTree(
        createElement(
          "screen",
          null,
          createElement(
            "image",
            { src: "avatar.png" },
            createElement("text", null, "No"),
          ),
        ),
      ),
    ).toThrow("An <Image> cannot contain children.");
  });
});
