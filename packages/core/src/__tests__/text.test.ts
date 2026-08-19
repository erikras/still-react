import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import {
  BUNDLED_FONT_FAMILY,
  layoutTree,
  measureText,
  registerFont,
} from "../index.js";
import type { ScreenNode } from "../host/types.js";

describe("Milestone 3 deterministic text", () => {
  it("uses exact glyph and vertical metrics from the bundled Inter font", () => {
    expect(BUNDLED_FONT_FAMILY).toBe("Inter");
    expect(measureText("Hello TRMNL", { size: 16 })).toEqual({
      width: 99.2421875,
      height: 19.359375,
      lines: [{ text: "Hello TRMNL", width: 99.2421875 }],
      baseline: 15.5,
    });
    expect(measureText("")).toEqual({
      width: 0,
      height: 0,
      lines: [],
      baseline: 0,
    });
  });

  it("wraps greedily at word boundaries and splits words that cannot fit", () => {
    expect(
      measureText(
        "Deterministic text wraps the same everywhere.",
        { size: 20, lineHeight: 24 },
        150,
      ),
    ).toEqual({
      width: 134.619140625,
      height: 96,
      lines: [
        { text: "Deterministic", width: 124.3359375 },
        { text: "text wraps the", width: 134.619140625 },
        { text: "same", width: 50.966796875 },
        { text: "everywhere.", width: 117.333984375 },
      ],
      baseline: 19.275390625,
    });

    const wordWidth = Math.max(
      measureText("hello").width,
      measureText("world").width,
    );
    expect(
      measureText("hello world", {}, wordWidth).lines.map(lineText),
    ).toEqual(["hello", "world"]);
    expect(measureText("abcdefgh", {}, 20).lines.map(lineText)).toEqual([
      "ab",
      "cd",
      "ef",
      "gh",
    ]);

    expect(
      measureText(
        "A paragraph constrained to 300px wraps identically across developer machines and CI.",
        { size: 20, lineHeight: 24 },
        300,
      ).lines,
    ).toEqual([
      { text: "A paragraph constrained to", width: 258.203125 },
      { text: "300px wraps identically across", width: 293.896484375 },
      { text: "developer machines and CI.", width: 263.0859375 },
    ]);
  });

  it("limits lines and fits an ellipsis within the available width", () => {
    expect(
      measureText(
        "Deterministic text wraps the same everywhere.",
        {
          size: 20,
          lineHeight: 24,
          maxLines: 2,
          overflow: "ellipsis",
        },
        150,
      ),
    ).toEqual({
      width: 140.244140625,
      height: 48,
      lines: [
        { text: "Deterministic", width: 124.3359375 },
        { text: "text wraps th…", width: 140.244140625 },
      ],
      baseline: 19.275390625,
    });
  });

  it("accounts for letter spacing and registered family/weight pairs", () => {
    const normal = measureText("AVA", { size: 20 });
    const spaced = measureText("AVA", { size: 20, letterSpacing: 2 });
    expect(spaced.width - normal.width).toBe(4);

    const require = createRequire(import.meta.url);
    registerFont({
      family: "Test Inter",
      src: require.resolve(
        "@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf",
      ),
      weight: 700,
    });
    expect(measureText("Heavy", { family: "Test Inter", weight: 700 }).width).toBe(
      measureText("Heavy", { weight: 700 }).width,
    );
    expect(() => measureText("Missing", { family: "Not Registered" })).toThrow(
      'font "Not Registered" weight 400 has not been registered',
    );
    expect(() =>
      registerFont({
        family: "Broken",
        src: "/definitely/not/a/font.ttf",
      }),
    ).toThrow('could not load font "Broken" weight 400');
  });

  it("uses measureText as Yoga's leaf measure callback", () => {
    const tree: ScreenNode = {
      kind: "screen",
      children: [
        {
          kind: "text",
          text: "Deterministic text wraps the same everywhere.",
          props: {
            width: 150,
            size: 20,
            lineHeight: 24,
            maxLines: 2,
            overflow: "ellipsis",
          },
        },
      ],
    };

    expect(layoutTree(tree, { width: 300, height: 200 }).children[0]).toEqual({
      ...tree.children[0],
      layout: { x: 0, y: 0, width: 150, height: 48 },
      measurement: {
        width: 140.244140625,
        height: 48,
        lines: [
          { text: "Deterministic", width: 124.3359375 },
          { text: "text wraps th…", width: 140.244140625 },
        ],
        baseline: 19.275390625,
      },
    });
  });

  it("rejects invalid text constraints instead of producing unstable layout", () => {
    expect(() => measureText("text", {}, Number.NaN)).toThrow(
      "Text maxWidth must be a finite, non-negative number.",
    );
    expect(() => measureText("text", { maxLines: 0 })).toThrow(
      "Text maxLines must be a positive integer.",
    );
    expect(() => measureText("text", { lineHeight: -1 })).toThrow(
      "Text lineHeight must be a finite number greater than zero.",
    );
    expect(() =>
      measureText("text", { family: 42 as unknown as string }),
    ).toThrow("Text family must be a non-empty string.");
  });
});

function lineText(line: { text: string }): string {
  return line.text;
}
