import type {
  ChartProps as CoreChartProps,
  ChartSwatchProps as CoreChartSwatchProps,
  ChartType,
} from "@still-react/core";
import { createElement, type ReactElement } from "react";

export type ChartProps = CoreChartProps;
export type ChartSwatchProps = CoreChartSwatchProps;

/** Props for a chart whose component names its type. */
export type TypedChartProps = Omit<ChartProps, "type">;

/**
 * A chart Still draws when it renders, painted with the Framework's chart
 * colors so it looks like TRMNL's own charts: dither patterns on 1- and 2-bit
 * screens, flat colors on color ones. TRMNL's renderer runs no JavaScript for
 * it. Without a height, it fills the space its parent gives it.
 */
export function Chart(props: ChartProps): ReactElement {
  return createElement("chart", props);
}

function typed(type: ChartType, props: TypedChartProps): ReactElement {
  return createElement("chart", { ...props, type });
}

export function LineChart(props: TypedChartProps): ReactElement {
  return typed("line", props);
}

export function AreaChart(props: TypedChartProps): ReactElement {
  return typed("area", props);
}

/** Vertical bars. */
export function ColumnChart(props: TypedChartProps): ReactElement {
  return typed("column", props);
}

/** Horizontal bars. */
export function BarChart(props: TypedChartProps): ReactElement {
  return typed("bar", props);
}

/** A pie, or a donut with `donut`. */
export function PieChart(props: TypedChartProps): ReactElement {
  return typed("pie", props);
}

export function ScatterChart(props: TypedChartProps): ReactElement {
  return typed("scatter", props);
}

/** Points sized by a third value: `[x, y, size]`. */
export function BubbleChart(props: TypedChartProps): ReactElement {
  return typed("bubble", props);
}

/** One reading on a 300° arc, like TRMNL's gauge example: `value`, `min`, `max`, `label`. */
export function GaugeChart(props: TypedChartProps): ReactElement {
  return typed("gauge", props);
}

/** A spider chart: one axis per category, around a circle. */
export function RadarChart(props: TypedChartProps): ReactElement {
  return typed("radar", props);
}

/** Running totals: each bar starts where the last ended. `{ isSum: true }` draws the total. */
export function WaterfallChart(props: TypedChartProps): ReactElement {
  return typed("waterfall", props);
}

/**
 * A legend marker painted like series `series` of `of`, for the stat tiles
 * beside a chart, as in TRMNL's chart examples.
 */
export function ChartSwatch(props: ChartSwatchProps): ReactElement {
  return createElement("swatch", props);
}
