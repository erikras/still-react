import { renderToMarkup } from "@react-trmnl/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import Dashboard from "./Dashboard.js";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("starter dashboard GitHub fetch", () => {
  it("renders GitHub stars from a nested async child", async () => {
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

    const html = await renderToMarkup(<Dashboard />);

    expect(html).toBe(`<div class="layout layout--col gap--medium p--[24px] bg--white">
  <div class="flex flex--row flex--center-y flex--between">
    <span class="text--large text--bold">PROJECT STATUS</span>
    <span class="text--base text--gray-30">800 x 480</span>
  </div>
  <div class="divider"></div>
  <div class="flex flex--row gap--large grow">
    <div class="flex flex--col gap--small grow">
      <span class="text--small text--gray-30 text--bold">NOW</span>
      <span class="text--xlarge text--bold">validate runs structural / device / layout checks with CI exit codes.</span>
    </div>
    <div class="divider--v"></div>
    <div class="flex flex--col gap--small grow">
      <span class="text--small text--gray-30 text--bold">NEXT</span>
      <span class="text--xlarge text--bold">react-trmnl doctor: Node / packages / config / env.</span>
    </div>
  </div>
  <div class="divider"></div>
  <div class="flex flex--col gap--[6px]">
    <span class="text--small text--gray-30 text--bold">LATER</span>
    <span class="text--base text--gray-30">keep Cloud as a later repo; typed variable nodes only if a plugin needs TRMNL-side merge.</span>
  </div>
  <div class="flex flex--row flex--between gap--small">
    <span class="text--small text--gray-30">JSX to Framework HTML, no PNG or SVG</span>
    <span class="text--small text--gray-30">dev uploads compiled Liquid to the plugin</span>
    <span class="text--small text--gray-30">Physical OG shows this markup</span>
    <span class="text--small text--gray-30">100% unit coverage</span>
  </div>
  <div class="flex flex--row">
    <span class="text--small text--gray-30">github: 12 stars  pushed 2026-08-21</span>
  </div>
</div>
<div class="title_bar">
  <span class="title">react-trmnl</span>
  <span class="instance">21 Aug 2026</span>
</div>`);
    expect([...html].every((character) => character.charCodeAt(0) <= 0x7f)).toBe(true);
    expect(html.match(/class="layout(?: |")/gu)).toHaveLength(1);
  });

  it("keeps the status screen when GitHub is offline", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("network down");
      }),
    );

    const html = await renderToMarkup(<Dashboard />);

    expect(html).toContain(
      "validate runs structural / device / layout checks with CI exit codes.",
    );
    expect(html).toContain(
      "react-trmnl doctor: Node / packages / config / env.",
    );
    expect(html).toContain("github: offline");
    expect(html).toContain("PROJECT STATUS");
    expect([...html].every((character) => character.charCodeAt(0) <= 0x7f)).toBe(true);
  });

  it("falls back when GitHub returns a non-OK status", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        json: async () => ({ message: "nope" }),
      })),
    );

    const html = await renderToMarkup(<Dashboard />);
    expect(html).toContain("github: offline");
    expect(html).toContain("NOW");
  });

  it("falls back when GitHub JSON is incomplete", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({ stargazers_count: "nope" }),
      })),
    );

    const html = await renderToMarkup(<Dashboard />);
    expect(html).toContain("github: offline");
    expect(html).toContain("PROJECT STATUS");
  });
});
