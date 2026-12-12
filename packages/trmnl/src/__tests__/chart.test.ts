import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { renderToMarkup } from "../index.js";
import { axisNumber, timeTicks, valueTicks } from "../markup/chart/scale.js";
import { unsupportedProps } from "../markup/unsupported.js";
import { renderToTree } from "@still-react/core";

const day = (date: string) => new Date(`${date}T00:00:00Z`);

/** TRMNL's multi-series line chart example data. */
const current = [3500, 4200, 3800, 5100, 4800, 3600, 2900, 4300, 5200, 6100, 5700, 4900, 5300, 5800, 6500].map(
  (value, i) => [day(`2024-07-${String(i + 1).padStart(2, "0")}`), value] as const,
);
const previous = [2800, 3100, 3400, 3900, 4500, 4100, 3700, 3300, 4200, 4800, 5100, 4700, 5400, 5800, 5600].map(
  (value, i) => [day(`2024-07-${String(i + 1).padStart(2, "0")}`), value] as const,
);

function chart(props: Record<string, unknown>): string {
  return renderToMarkup(createElement("screen", null, createElement("chart", props))) as string;
}

describe("Chart", () => {
  it("draws TRMNL's line chart example with Highcharts' ticks and the Framework's paint", () => {
    const html = chart({
      type: "line",
      series: [
        { name: "Current", data: current },
        { name: "Previous", data: previous },
      ],
    });

    // Highcharts' tickAmount: 5 lands on 2.4k to 7.2k for this data.
    for (const tick of ["2.4k", "3.6k", "4.8k", "6k", "7.2k"]) {
      expect(html).toContain(`>${tick}</span>`);
    }
    for (const tick of ["Jul 2", "Jul 4", "Jul 14"]) {
      expect(html).toContain(`>${tick}</span>`);
    }
    expect(html).toContain('class="border--h-65"');
    expect(html).toContain('class="border--v-65"');
    expect(html).toContain('class="text--small"');
    // Each line is a layer in its series paint, masked to the line.
    expect(html).toMatch(/<div class="still-series-0-of-2" style="position:absolute;inset:0;-webkit-mask:url\('data:image\/svg\+xml,/u);
    expect(html).toContain('class="still-series-1-of-2"');
    expect(html).toContain("vector-effect%3D%22non-scaling-stroke%22");
    // Series i of n takes the Framework's ramp slot, as TRMNLPaint.series() does.
    expect(html).toContain(
      ".still-series-1-of-2{background-color:var(--framework-chart-series-11-color);background-image:var(--framework-chart-series-11-image)}",
    );
    expect(html).toContain(
      ".screen--color-full .still-series-1-of-2{background-color:var(--framework-chart-series-7-color);background-image:var(--framework-chart-series-7-image)}",
    );
    expect(html).not.toContain("<script");
  });

  it("emits one style block for every chart and swatch on the screen", () => {
    const html = renderToMarkup(
      createElement(
        "screen",
        null,
        createElement("swatch", { series: 3, of: 4 }),
        createElement("chart", { type: "column", data: [1, 2, 3] }),
        createElement("chart", { type: "pie", data: [["A", 1], ["B", 2]] }),
      ),
    ) as string;

    expect(html.match(/<style>/gu)).toHaveLength(1);
    expect(html).toContain(".still-series-3-of-4{");
    expect(html).toContain(".still-series-0-of-1{");
    expect(html).toContain(".still-series-1-of-2{");
    expect(html.trimEnd().endsWith("</style>")).toBe(true);
  });

  it("stays out of Liquid's way", () => {
    const html = chart({
      type: "column",
      categories: ["{{ secret }}", "{% raw %}"],
      data: [1, 2],
    });

    expect(html).not.toContain("{{");
    expect(html).not.toContain("{%");
  });

  it("fills its parent unless given a height, and takes any pixel size inline", () => {
    expect(chart({ type: "line", data: [1, 2, 3] })).toContain(
      '<div class="grow basis--0 w--min-[0px] h--min-[0px]" style="position:relative">',
    );
    expect(chart({ type: "line", data: [1, 2, 3], height: 203 })).toContain(
      '<div style="position:relative;height:203px">',
    );
    expect(chart({ type: "line", data: [1, 2, 3], width: 300, height: 140 })).toContain(
      'style="position:relative;width:300px;height:140px"',
    );
  });

  it("ends value and category labels 6 px left of the plot, inside the space it leaves for them", () => {
    const yLabel = '<span class="text--small" style="position:absolute;left:-6px;top:0%;transform:translate(-100%,-50%);white-space:nowrap">';
    expect(chart({ type: "line", data: [1, 2, 3] })).toContain(yLabel);
    expect(chart({ type: "bar", categories: ["Lisbon"], data: [22] })).toContain(
      '<span class="text--small" style="position:absolute;left:-6px;top:50%;transform:translate(-100%,-50%);white-space:nowrap">Lisbon</span>',
    );
  });

  it("rounds only the end of each stack", () => {
    const html = chart({
      type: "column",
      stacked: true,
      categories: ["Mon", "Tue"],
      series: [
        { name: "A", data: [1, 2] },
        { name: "B", data: [3, 4] },
      ],
    });

    expect(html.match(/border-radius:3px 3px 0 0/gu)).toHaveLength(2);
    expect(html).toContain('class="still-series-1-of-2"');
  });

  it("draws a gauge like TRMNL's: two bands, the value role, and a caption", () => {
    const html = chart({ type: "gauge", value: 82, label: "Good" });

    expect(html).toContain('class="still-series-0-of-2"');
    expect(html).toContain('class="still-series-1-of-2"');
    expect(html).toContain('<span class="value"');
    expect(html).toContain(">82</span>");
    expect(html).toContain(">Good</span>");
    expect(html).toContain(">100</span>");
  });

  it("labels pie slices with their names and seams them in the surface color", () => {
    const html = chart({ type: "pie", donut: true, data: [["Rent", 1200], ["Food", 400], ["Fun", 200]] });

    for (const name of ["Rent", "Food", "Fun"]) {
      expect(html).toContain(`>${name}</span>`);
    }
    expect(html.match(/class="bg--surface"/gu)).toHaveLength(3);
    expect(html).toContain('class="still-series-2-of-3"');
  });

  it("formats values and axis labels with plain functions", () => {
    const html = chart({
      type: "bar",
      labels: true,
      categories: ["Lisbon", "Madrid"],
      data: [22, 19],
      format: (value: number) => `${value}°`,
      yAxis: { format: (value: number | Date) => `${String(value)} deg` },
    });

    expect(html).toContain(">22°</span>");
    expect(html).toContain(">0 deg</span>");
  });

  it("refuses props it cannot draw", () => {
    expect(() => chart({ type: "sankey", data: [1] })).toThrow(/Chart type must be one of line, area/u);
    expect(() => chart({ type: "gauge" })).toThrow("Gauge value must be a finite number; got undefined.");
    expect(() => chart({ type: "line", data: [1], series: [{ data: [1] }] })).toThrow("Pass Chart series or data, not both.");
    expect(() => chart({ type: "line" })).toThrow(/A Chart needs data/u);
    expect(() => chart({ type: "arearange", data: [[1, 2, 3, 4]] })).toThrow(
      "Chart data[0] has 4 entries; a arearange point is [x, low, high] or [low, high].",
    );
    expect(() => chart({ type: "column", donut: true, data: [1] })).toThrow("Chart donut is for pie charts.");
    expect(() => chart({ type: "line", data: [1], timeZone: "Mars/Olympus" })).toThrow(/is not an IANA time zone/u);
    expect(() => chart({ type: "line", data: [1], format: "{value}%" })).toThrow("Chart format must be a function; got \"{value}%\".");
    expect(() => chart({ type: "line", data: [[day("2024-07-01"), 1], ["Mon", 2]] })).toThrow(
      "A chart's x values must all be times or all be category names.",
    );
  });

  it("reports layout props a chart ignores", () => {
    const tree = renderToTree(createElement("screen", null, createElement("chart", { type: "line", data: [1], padding: 8, gap: 4 })));
    expect(unsupportedProps(tree as never).map((warning) => warning.prop)).toEqual(["gap"]);
  });
});

describe("ChartSwatch", () => {
  it("paints a 56 × 6 px marker in series paint, like TRMNL's examples", () => {
    const html = renderToMarkup(createElement("screen", null, createElement("swatch", { series: 1, of: 4 }))) as string;

    expect(html).toContain('<div class="still-series-1-of-4 w--[56px] h--[6px] rounded--full"></div>');
  });

  it("refuses a series outside the chart", () => {
    expect(() => renderToMarkup(createElement("screen", null, createElement("swatch", { series: 4, of: 4 })))).toThrow(
      "ChartSwatch series must be a whole number from 0 to 3.",
    );
  });
});

describe("chart scales", () => {
  it("lands on Highcharts' ticks", () => {
    expect(valueTicks(2800, 6500, 5).ticks).toEqual([2400, 3600, 4800, 6000, 7200]);
    expect(valueTicks(0, 6320, 5).ticks).toEqual([0, 2000, 4000, 6000, 8000]);
    expect(valueTicks(0, 1, 5, { min: 0, max: 100 }).ticks).toEqual([0, 25, 50, 75, 100]);
    expect([6000, 7200, 950, 2_500_000].map(axisNumber)).toEqual(["6k", "7.2k", "950", "2.5M"]);
  });

  it("puts day ticks on midnights in the chart's time zone", () => {
    const start = Date.UTC(2024, 6, 1, 6);
    const ticks = timeTicks(start, start + 6 * 86_400_000, 720, "America/New_York");

    expect(ticks[0]?.text).toBe("Jul 2");
    // Midnight in New York in July is 04:00 UTC.
    expect(new Date(ticks[0]!.value).getUTCHours()).toBe(4);
  });
});
