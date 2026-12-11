import type { LayoutProps } from "../props.js";

/** The charts Still draws. */
export type ChartType =
  | "line"
  | "area"
  | "column"
  | "bar"
  | "pie"
  | "scatter"
  | "bubble"
  | "gauge"
  | "radar"
  | "waterfall"
  | "arearange"
  | "columnrange"
  | "boxplot";

/** An x value: a number, a category name, or a time. */
export type ChartX = number | string | Date;

/** A point with a name or an x, such as `{ name: "Rent", y: 1200 }`. */
export interface ChartPointOptions {
  name?: string;
  x?: ChartX;
  y?: number | null;
  /** A range or box plot point's values. */
  low?: number;
  high?: number;
  q1?: number;
  median?: number;
  q3?: number;
  /** A bubble's size. */
  z?: number;
  /** A waterfall bar that shows the running total instead of a change. */
  isSum?: boolean;
}

/**
 * One data point: a y value, an `[x, y]` pair, a longer tuple for range,
 * bubble, and box plot charts (`[x, low, high]`, `[x, y, size]`,
 * `[x, low, q1, median, q3, high]`), or point options. A tuple without an x
 * (`[low, high]`) takes its position from its index.
 */
export type ChartPoint =
  | number
  | null
  | readonly [ChartX, ...(number | null)[]]
  | readonly (number | null)[]
  | ChartPointOptions;

export interface ChartSeries {
  name?: string;
  data: readonly ChartPoint[];
}

export interface ChartAxis {
  title?: string;
  min?: number;
  max?: number;
  /** How many value ticks to draw; 5 when unset. */
  ticks?: number;
  /** Label text for a tick. Times arrive as Dates. */
  format?: (value: number | Date) => string;
}

export interface ChartProps extends Omit<LayoutProps, "gap" | "justify"> {
  type: ChartType;
  /** The plotted series. A chart with one series can pass `data` instead. */
  series?: readonly ChartSeries[];
  /** Shorthand for one unnamed series. */
  data?: readonly ChartPoint[];
  /** Names for the x positions, in order. */
  categories?: readonly string[];
  /** Smooth lines and areas. On unless set to false. */
  curve?: boolean;
  /** Stack series on each other, or stack them to 100%. */
  stacked?: boolean | "percent";
  /** Label each point with its value. On for pie charts. */
  labels?: boolean;
  /** Show each series' swatch and name under the chart. */
  legend?: boolean;
  xAxis?: ChartAxis;
  yAxis?: ChartAxis;
  /** A gauge's reading. */
  value?: number;
  /** A gauge's scale; 0 to 100 when unset. */
  min?: number;
  max?: number;
  /** A gauge's caption. */
  label?: string;
  /** Cut a hole in a pie: true, or the hole's share of the pie's size, such as 0.6. */
  donut?: boolean | number;
  /** The IANA time zone for time labels, such as "Europe/Madrid"; UTC when unset. */
  timeZone?: string;
  /** Text for a value in labels, a pie's slices, and a gauge's reading. */
  format?: (value: number) => string;
}

/** A legend marker painted like series `series` of `of`, as in TRMNL's chart screens. */
export interface ChartSwatchProps extends Pick<
  LayoutProps,
  | "width"
  | "height"
  | "margin"
  | "marginX"
  | "marginY"
  | "marginTop"
  | "marginRight"
  | "marginBottom"
  | "marginLeft"
  | "align"
  | "shrink"
> {
  /** The series index, from 0. */
  series: number;
  /** How many series the chart has. */
  of: number;
  /** Round the ends. On unless set to false. */
  rounded?: boolean;
}
