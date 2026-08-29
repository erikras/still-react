import { renderToMarkup } from "@still-react/trmnl";
import { describe, expect, it } from "vitest";
import HalfHorizontal from "./HalfHorizontal.js";
import HalfVertical from "./HalfVertical.js";
import Quadrant from "./Quadrant.js";

describe("starter dashboard mashup markup", () => {
  it("renders the half-horizontal entry as inner Framework HTML", async () => {
    const html = await renderToMarkup(<HalfHorizontal />);
    expect(html).toContain("Good morning");
    expect(html).toContain("HALF H");
    expect(html).toContain("18 C");
    expect(html).toContain("CLOUDY");
    expectLegalMashupMarkup(html);
  });

  it("renders the half-vertical entry as inner Framework HTML", async () => {
    const html = await renderToMarkup(<HalfVertical />);
    expect(html).toContain("WEATHER");
    expect(html).toContain("18 C");
    expect(html).toContain("High 21 C / Low 14 C");
    expectLegalMashupMarkup(html);
  });

  it("renders the quadrant entry as inner Framework HTML", async () => {
    const html = await renderToMarkup(<Quadrant />);
    expect(html).toContain("NOW");
    expect(html).toContain("18 C");
    expectLegalMashupMarkup(html);
  });
});

function expectLegalMashupMarkup(html: string): void {
  const classTokens = [...html.matchAll(/class="([^"]*)"/gu)].flatMap(
    ([, value]) => (value as string).split(/\s+/u),
  );

  expect(classTokens.filter((token) => token === "layout")).toHaveLength(1);
  expect(classTokens).toContain("flex--col");
  expect(
    classTokens.filter(
      (token) =>
        token === "view" ||
        token.startsWith("view--") ||
        token === "mashup" ||
        token.startsWith("mashup--") ||
        token === "mashup-cell" ||
        token === "screen" ||
        token.startsWith("screen--"),
    ),
  ).toEqual([]);
  expect([...html].every((character) => character.charCodeAt(0) <= 0x7f)).toBe(
    true,
  );
}
