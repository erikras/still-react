# Charts

Still draws charts when it renders. A chart is plain Framework markup (divs, masks, and labels), so TRMNL's renderer runs no JavaScript for it and the screen is never captured half drawn. The paint is the Framework's own: series take its chart colors and dither patterns, grid lines its dotted hairlines, and labels its chart-label type, so charts look like TRMNL's [Highcharts examples](https://trmnl.com/framework/docs/3.4/chart) and follow the device, bit depth, dark mode, and theme.

```tsx
import { LineChart, Screen } from "@still-react/react";

export default function Sales({ current, previous }) {
  return (
    <Screen title="Sales">
      <LineChart
        series={[
          { name: "Current", data: current }, // [[new Date(...), 3500], ...]
          { name: "Previous", data: previous },
        ]}
      />
    </Screen>
  );
}
```

[`docs/charts`](charts) has TRMNL's line and bar chart examples in Still, and a gallery of every type: `pnpm exec still dev docs/charts/Gallery1.tsx`.

## Types

| Component | `type` | Data |
| --- | --- | --- |
| `LineChart` | `line` | `y`, `[x, y]`, or `{ x, y }` |
| `AreaChart` | `area` | as line; `stacked` stacks the areas |
| `ColumnChart` | `column` | as line; vertical bars |
| `BarChart` | `bar` | as line; horizontal bars |
| `PieChart` | `pie` | `[name, y]` or `{ name, y }`; `donut` cuts a hole |
| `ScatterChart` | `scatter` | `[x, y]` |
| `BubbleChart` | `bubble` | `[x, y, size]` |
| `GaugeChart` | `gauge` | `value`, with `min`, `max`, and `label` |
| `RadarChart` | `radar` | one `y` per category |
| `WaterfallChart` | `waterfall` | changes, and `{ isSum: true }` for a total |
| `Chart` | `arearange`, `columnrange` | `[x, low, high]` or `[low, high]` |
| `Chart` | `boxplot` | `[x, low, q1, median, q3, high]` or the five values |

An `x` is a number, a category name, or a `Date`. Pass `data` for one series or `series={[{ name, data }]}` for several; `categories` names the x positions in order.

## Props

- `height`, `width`: pixels, any number. Without a height the chart fills the space its parent gives it, like `flex`. A width or height also tunes how many ticks fit; otherwise ticks assume a typical size.
- `curve`: smooth lines and areas. On unless `false`.
- `stacked`: `true` stacks series; `"percent"` stacks them to 100%.
- `labels`: print each value. On for pies (slice names) and gauges (the scale).
- `legend`: each series' swatch and name under the chart.
- `xAxis`, `yAxis`: `{ title, min, max, ticks, format }`. `ticks` is the number of value ticks, 5 by default.
- `format`: text for values in labels, slices, and a gauge's reading.
- `timeZone`: the IANA zone for time labels and their midnights; UTC by default.

Formatters are plain functions; they run while Still renders:

```tsx
<ColumnChart
  categories={["Mon", "Tue", "Wed"]}
  data={[1200, 900, 1500]}
  labels
  format={(value) => `$${value.toLocaleString("en-US")}`}
  yAxis={{ format: (value) => `$${Number(value) / 1000}k` }}
/>
```

## Swatches

TRMNL's chart screens mark each series beside its numbers instead of with a legend. `ChartSwatch` paints that marker, 56 × 6 px with round ends by default:

```tsx
<Column>
  <ChartSwatch series={1} of={2} />
  <Text size="large" weight={700}>Jun 15 - Jun 30</Text>
  <Text size="small">Previous</Text>
</Column>
```

## How it looks like TRMNL's charts

Series *i* of *n* takes the Framework's chart ramp slot `round(i × span / (n − 1))`, as `TRMNLPaint.series()` does: the span is 11 on grayscale screens and 7 on full-color ones. Still emits one small `<style>` block mapping each series it used to `--framework-chart-series-<slot>-color` and `-image`, so the Framework decides the actual paint for each device and theme. Shapes are SVG masks over that paint, stretched to the chart's box with strokes that keep their width. Ticks follow Highcharts' rules: a fixed count on the value axis (`2.4k` … `7.2k` for TRMNL's example), about one x label every 120 px on whole days, months, or years, and Highcharts' spline curve.
