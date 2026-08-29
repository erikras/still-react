import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { renderToMarkup } from "@still-react/trmnl";
import Dashboard from "./Dashboard.js";
import { sampleDashboardData } from "./data.js";

describe("starter dashboard docs example", () => {
  it("renders greeting, weather, agenda, and notes from props", async () => {
    const html = await renderToMarkup(createElement(Dashboard));

    expect(html).toContain("Good morning");
    expect(html).toContain("CLOUDY");
    expect(html).toContain("18 C");
    expect(html).toContain("TODAY");
    expect(html).toContain("Write the morning note");
    expect(html).toContain("NOTES");
    expect(html).toContain("Water the herbs");
    expect(html).toContain("STARTER");
    expect(html.match(/class="layout(?: |")/gu)).toHaveLength(1);
    expect([...html].every((character) => character.charCodeAt(0) <= 0x7f)).toBe(true);
  });

  it("uses caller-provided props instead of the sample object", async () => {
    const html = await renderToMarkup(
      createElement(Dashboard, {
        data: {
          ...sampleDashboardData,
          greeting: "Good evening",
          weather: {
            ...sampleDashboardData.weather,
            temperature: "9 C",
            condition: "CLEAR",
          },
        },
      }),
    );

    expect(html).toContain("Good evening");
    expect(html).toContain("CLEAR");
    expect(html).toContain("9 C");
    expect(html).not.toContain("Good morning");
  });
});
