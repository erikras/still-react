import { renderToMarkup } from "@react-trmnl/core";
import { describe, expect, it } from "vitest";
import HalfHorizontal from "./HalfHorizontal.js";
import HalfVertical from "./HalfVertical.js";
import Quadrant from "./Quadrant.js";

describe("starter dashboard mashup markup", () => {
  it("renders the half-horizontal entry as inner Framework HTML", () => {
    const html = renderToMarkup(<HalfHorizontal />);

    expect(html).toBe(`<div class="layout layout--row layout--stretch-y gap--medium p--[16px] bg--white">
  <div class="flex flex--col flex--between gap--[8px] grow">
    <div class="flex flex--row flex--center-y flex--between">
      <span class="text--large text--bold">REACT TRMNL</span>
      <span class="text--small">HALF HORIZONTAL</span>
    </div>
    <div class="divider"></div>
    <div class="flex flex--col flex--center-y gap--[4px] grow">
      <span class="text--xlarge text--bold">A focused dashboard band.</span>
      <span class="text--base text--gray-30">Compact status, readable at a glance.</span>
    </div>
  </div>
  <div class="divider--v"></div>
  <div class="flex flex--col flex--right flex--between">
    <span class="text--small">STARTER</span>
    <span class="text--large text--bold">800 x 240</span>
  </div>
</div>`);
    expectLegalMashupMarkup(html);
  });

  it("renders the half-vertical entry as inner Framework HTML", () => {
    const html = renderToMarkup(<HalfVertical />);

    expect(html).toBe(`<div class="layout layout--col gap--medium p--[20px] bg--white">
  <div class="flex flex--row flex--center-y flex--between">
    <span class="text--large text--bold">REACT TRMNL</span>
    <span class="text--small">HALF VERTICAL</span>
  </div>
  <div class="divider"></div>
  <div class="flex flex--col flex--center-y gap--[8px] grow">
    <span class="text--xxlarge text--bold">Your day, stacked clearly.</span>
    <span class="text--base text--gray-30">A narrow layout for one useful signal.</span>
    <div class="p--[12px] bg--gray-70 rounded--small">
      <div class="flex flex--row flex--center-y flex--between">
        <span class="text--base">FOCUS</span>
        <span class="text--xlarge text--bold">READY</span>
      </div>
    </div>
  </div>
  <div class="flex flex--row flex--between">
    <span class="text--small">STARTER</span>
    <span class="text--base text--bold">400 x 480</span>
  </div>
</div>`);
    expectLegalMashupMarkup(html);
  });

  it("renders the quadrant entry as inner Framework HTML", () => {
    const html = renderToMarkup(<Quadrant />);

    expect(html).toBe(`<div class="layout layout--col gap--[8px] p--[12px] bg--white">
  <div class="flex flex--row flex--center-y flex--between">
    <span class="text--base text--bold">REACT TRMNL</span>
    <span class="text--small">QUADRANT</span>
  </div>
  <div class="divider"></div>
  <div class="flex flex--row flex--stretch-y gap--[8px] grow">
    <div class="flex flex--col flex--center-y grow">
      <span class="text--small text--gray-30">STATUS</span>
      <span class="text--xlarge text--bold">READY</span>
    </div>
    <div class="p--[8px] bg--gray-70 rounded--small">
      <div class="flex flex--col flex--right flex--center-y">
        <span class="text--small">STARTER</span>
        <span class="text--base text--bold">400 x 240</span>
      </div>
    </div>
  </div>
</div>`);
    expectLegalMashupMarkup(html);
  });
});

function expectLegalMashupMarkup(html: string): void {
  const classTokens = [...html.matchAll(/class="([^"]*)"/gu)].flatMap(
    ([, value]) => (value as string).split(/\s+/u),
  );

  expect(classTokens.filter((token) => token === "layout")).toHaveLength(1);
  expect(classTokens).toContain("flex--row");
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
        token.startsWith("screen--") ||
        token === "title_bar",
    ),
  ).toEqual([]);
  expect([...html].every((character) => character.charCodeAt(0) <= 0x7f)).toBe(
    true,
  );
}
