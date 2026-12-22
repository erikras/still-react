import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToMarkup } from "@still-react/trmnl";
import Dashboard from "./Dashboard.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("README quickstart", () => {
  it("shows the code that made its screenshot", async () => {
    const read = (path: string) => readFile(new URL(path, import.meta.url), "utf8");
    expect(await read("../../README.md")).toContain(
      `\`\`\`tsx\n${await read("./Dashboard.tsx")}\`\`\``,
    );
  });

  it("renders the forecast it fetches", async () => {
    const hours = Array.from({ length: 24 }, (_, hour) => hour);
    vi.stubGlobal("fetch", async () =>
      Response.json({
        current: { temperature_2m: 21.4 },
        hourly: {
          time: hours.map((hour) => `2026-06-01T${String(hour).padStart(2, "0")}:00`),
          temperature_2m: hours.map((hour) => 12 + (hour % 15)),
        },
      }),
    );
    const text = (await renderToMarkup(createElement(Dashboard))).replace(/&#176;/gu, "°");
    expect(text).toContain(">21°<");
    expect(text).toContain(">High 26°<");
    expect(text).toContain(">Low 12°<");
  });
});
