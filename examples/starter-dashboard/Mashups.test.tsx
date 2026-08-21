import { renderToMarkup } from "@still/trmnl";
import { afterEach, describe, expect, it, vi } from "vitest";
import HalfHorizontal from "./HalfHorizontal.js";
import HalfVertical from "./HalfVertical.js";
import Quadrant from "./Quadrant.js";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function stubGitHubFetch(): void {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({
      ok: true,
      json: async () => ({
        stargazers_count: 12,
        pushed_at: "2026-08-21T00:00:00Z",
      }),
    })),
  );
}

describe("starter dashboard mashup markup", () => {
  it("renders the half-horizontal entry as inner Framework HTML", async () => {
    stubGitHubFetch();
    const html = await renderToMarkup(<HalfHorizontal />);

    expect(html).toBe(`<div class="layout layout--col gap--small p--[16px] bg--white">
  <div class="flex flex--row flex--center-y flex--between">
    <span class="text--base text--bold">NOW</span>
    <span class="text--small text--gray-30">HALF H</span>
  </div>
  <div class="divider"></div>
  <div class="flex flex--col flex--center-y gap--[6px] grow">
    <span class="text--large text--bold">Making @still packages packable (metadata plus dist; no registry upload).</span>
    <span class="text--small text--gray-30">Next: Consumer docs / package READMEs / changelog, then pack CI.</span>
  </div>
</div>
<div class="title_bar">
  <span class="title">Still</span>
</div>`);
    expectLegalMashupMarkup(html);
  });

  it("renders the half-vertical entry as inner Framework HTML", async () => {
    stubGitHubFetch();
    const html = await renderToMarkup(<HalfVertical />);

    expect(html).toBe(`<div class="layout layout--col gap--small p--[16px] bg--white">
  <span class="text--small text--gray-30 text--bold">NEXT</span>
  <div class="divider"></div>
  <div class="flex flex--col flex--center-y gap--[8px] grow">
    <span class="text--large text--bold">Consumer docs / package READMEs / changelog, then pack CI.</span>
    <span class="text--small text--gray-30">21 Aug 2026</span>
  </div>
</div>
<div class="title_bar">
  <span class="title">Still</span>
</div>`);
    expectLegalMashupMarkup(html);
  });

  it("renders the quadrant entry as inner Framework HTML", async () => {
    stubGitHubFetch();
    const html = await renderToMarkup(<Quadrant />);

    expect(html).toBe(`<div class="layout layout--col gap--small p--[12px] bg--white">
  <span class="text--small text--bold">NOW</span>
  <div class="divider"></div>
  <div class="flex flex--col flex--center-y grow">
    <span class="text--base text--bold">Making @still packages packable (metadata plus dist; no registry upload).</span>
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
