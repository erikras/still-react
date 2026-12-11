import type { ChartAxis, ChartType, HostProps } from "@still-react/core";

export const CHART_TYPES: readonly ChartType[] = [
  "line",
  "area",
  "column",
  "bar",
  "pie",
  "scatter",
  "bubble",
  "gauge",
  "radar",
  "waterfall",
  "arearange",
  "columnrange",
  "boxplot",
];

/** How many values follow the x in each chart type's tuples. */
const TUPLE_VALUES: Record<ChartType, number> = {
  line: 1,
  area: 1,
  column: 1,
  bar: 1,
  pie: 1,
  scatter: 1,
  bubble: 2,
  gauge: 1,
  radar: 1,
  waterfall: 1,
  arearange: 2,
  columnrange: 2,
  boxplot: 5,
};

export interface PointModel {
  /** A time, a number, or a category index. */
  x: number;
  y: number | null;
  name?: string;
  low?: number;
  high?: number;
  q1?: number;
  median?: number;
  q3?: number;
  z?: number;
  isSum?: boolean;
}

export interface SeriesModel {
  name?: string;
  points: PointModel[];
}

export interface AxisModel {
  title?: string;
  min?: number;
  max?: number;
  ticks: number;
  format?: (value: number | Date) => string;
}

export interface ChartModel {
  type: ChartType;
  series: SeriesModel[];
  /** Category names, when x is categorical. */
  categories: string[];
  xKind: "category" | "datetime" | "linear";
  curve: boolean;
  stacked?: "normal" | "percent";
  labels: boolean;
  legend: boolean;
  xAxis: AxisModel;
  yAxis: AxisModel;
  gauge?: { value: number; min: number; max: number; label?: string };
  donut: number;
  timeZone?: string;
  format: (value: number) => string;
  /** Pixel sizes the chart was given, if any. */
  width?: number;
  height?: number;
}

/** Validates a Chart's props and normalizes its data. */
export function chartModel(props: HostProps): ChartModel {
  const type = props.type;
  if (typeof type !== "string" || !(CHART_TYPES as readonly string[]).includes(type)) {
    throw new Error(`Chart type must be one of ${CHART_TYPES.join(", ")}; got ${describe(type)}.`);
  }
  const chartType = type as ChartType;
  const model: ChartModel = {
    type: chartType,
    series: [],
    categories: [],
    xKind: "linear",
    curve: props.curve !== false,
    // Pies label their slices and gauges their scale unless told not to.
    labels: props.labels === undefined ? chartType === "pie" || chartType === "gauge" : booleanProp(props.labels, "Chart labels"),
    legend: props.legend === undefined ? false : booleanProp(props.legend, "Chart legend"),
    xAxis: axisModel(props.xAxis, "Chart xAxis"),
    yAxis: axisModel(props.yAxis, "Chart yAxis"),
    donut: 0,
    format: props.format === undefined ? formatValue : functionProp(props.format, "Chart format"),
  };

  if (typeof props.width === "number") model.width = props.width;
  if (typeof props.height === "number") model.height = props.height;
  for (const [name, value] of [["width", props.width], ["height", props.height]] as const) {
    if (typeof value === "number" && !(value > 0 && Number.isFinite(value))) {
      throw new Error(`Chart ${name} must be a positive number of pixels.`);
    }
  }

  if (props.stacked === true) {
    model.stacked = "normal";
  } else if (props.stacked === "percent") {
    model.stacked = "percent";
  } else if (props.stacked !== undefined && props.stacked !== false) {
    throw new Error('Chart stacked must be true, false, or "percent".');
  }

  if (props.donut !== undefined && props.donut !== false) {
    if (chartType !== "pie") {
      throw new Error("Chart donut is for pie charts.");
    }
    const donut = props.donut === true ? 0.6 : finiteNumber(props.donut, "Chart donut");
    if (donut <= 0 || donut >= 1) {
      throw new Error("Chart donut must be true or a fraction between 0 and 1, such as 0.6.");
    }
    model.donut = donut;
  }

  if (props.timeZone !== undefined) {
    const timeZone = stringProp(props.timeZone, "Chart timeZone");
    try {
      new Intl.DateTimeFormat("en-US", { timeZone });
    } catch {
      throw new Error(`Chart timeZone "${timeZone}" is not an IANA time zone, such as "Europe/Madrid".`);
    }
    model.timeZone = timeZone;
  }

  if (props.categories !== undefined) {
    if (!Array.isArray(props.categories) || !props.categories.every((name) => typeof name === "string")) {
      throw new Error("Chart categories must be an array of strings.");
    }
    model.categories = [...(props.categories as string[])];
    model.xKind = "category";
  }

  if (chartType === "gauge") {
    if (props.series !== undefined || props.data !== undefined) {
      throw new Error("A gauge chart takes value, not series or data.");
    }
    const min = props.min === undefined ? 0 : finiteNumber(props.min, "Gauge min");
    const max = props.max === undefined ? 100 : finiteNumber(props.max, "Gauge max");
    if (max <= min) {
      throw new Error("Gauge max must be greater than its min.");
    }
    model.gauge = { value: finiteNumber(props.value, "Gauge value"), min, max };
    if (props.label !== undefined) {
      model.gauge.label = stringProp(props.label, "Gauge label");
    }
    return model;
  }
  for (const name of ["value", "min", "max", "label"]) {
    if (props[name] !== undefined) {
      throw new Error(`Chart ${name} is for gauge charts; this chart is a ${chartType} chart.`);
    }
  }

  const seen = new Set<"category" | "datetime">();
  model.series = seriesModels(props, model, seen);
  if (seen.has("category") && seen.has("datetime")) {
    throw new Error("A chart's x values must all be times or all be category names.");
  }
  if (seen.has("datetime")) {
    model.xKind = "datetime";
  } else if (seen.has("category")) {
    model.xKind = "category";
  }
  if (model.series.every((series) => series.points.every((point) => point.y === null && point.low === undefined))) {
    throw new Error("A Chart needs at least one value to plot.");
  }
  return model;
}

type Seen = Set<"category" | "datetime">;

function seriesModels(props: HostProps, model: ChartModel, seen: Seen): SeriesModel[] {
  if (props.series !== undefined && props.data !== undefined) {
    throw new Error("Pass Chart series or data, not both.");
  }
  // label names the series; dataLabel names its data array in errors.
  const raw: { name?: unknown; data: unknown; label: string; dataLabel: string }[] =
    props.data !== undefined
      ? [{ data: props.data, label: "Chart data", dataLabel: "Chart data" }]
      : Array.isArray(props.series) && props.series.length > 0
        ? props.series.map((series: unknown, index) => {
            const label = `Chart series[${index}]`;
            if (typeof series !== "object" || series === null || Array.isArray(series)) {
              throw new Error(`${label} must be an object with a data array.`);
            }
            const { name, data } = series as { name?: unknown; data?: unknown };
            return { name, data, label, dataLabel: `${label}.data` };
          })
        : [];
  if (raw.length === 0) {
    throw new Error("A Chart needs data: pass series={[{ data: [...] }]} or data={[...]}.");
  }
  return raw.map(({ name, data, label, dataLabel }) => {
    if (!Array.isArray(data)) {
      throw new Error(`${dataLabel} must be an array.`);
    }
    const series: SeriesModel = {
      points: data.map((point: unknown, index) => pointModel(point, index, `${dataLabel}[${index}]`, model, seen)),
    };
    if (name !== undefined) {
      series.name = stringProp(name, `${label}.name`);
    }
    return series;
  });
}

function pointModel(point: unknown, index: number, label: string, model: ChartModel, seen: Seen): PointModel {
  const values = TUPLE_VALUES[model.type];
  if (point === null || point === undefined) {
    return { x: index, y: null };
  }
  if (typeof point === "number") {
    return { x: index, y: finiteOrNull(point) };
  }
  if (Array.isArray(point)) {
    const hasX = point.length === values + 1;
    if (!hasX && point.length !== values) {
      throw new Error(
        `${label} has ${point.length} entries; a ${model.type} point is ${values === 1 ? "[x, y]" : `[x, ${tupleNames(model.type)}] or [${tupleNames(model.type)}]`}.`,
      );
    }
    const out: PointModel = { x: hasX ? xValue(point[0], label, model, seen) : index, y: null };
    if (hasX && typeof point[0] === "string") {
      out.name = point[0];
    }
    const rest = (hasX ? point.slice(1) : point).map((value: unknown, i) =>
      value === null ? null : finiteNumber(value, `${label}[${hasX ? i + 1 : i}]`),
    );
    return assignValues(out, model.type, rest);
  }
  if (typeof point === "object") {
    const options = point as Record<string, unknown>;
    const out: PointModel = { x: index, y: null };
    if (options.name !== undefined) {
      out.name = stringProp(options.name, `${label}.name`);
    }
    if (options.x !== undefined) {
      out.x = xValue(options.x, `${label}.x`, model, seen);
    } else if (out.name !== undefined && model.type !== "pie") {
      out.x = categoryIndex(out.name, model, seen);
    }
    if (options.y !== undefined && options.y !== null) out.y = finiteNumber(options.y, `${label}.y`);
    for (const key of ["low", "high", "q1", "median", "q3", "z"] as const) {
      if (options[key] !== undefined) out[key] = finiteNumber(options[key], `${label}.${key}`);
    }
    if (options.isSum !== undefined) out.isSum = booleanProp(options.isSum, `${label}.isSum`);
    if (model.type === "bubble" && out.z === undefined) {
      throw new Error(`${label} needs a z (the bubble's size).`);
    }
    return out;
  }
  throw new Error(`${label} must be a number, a tuple, or point options; got ${describe(point)}.`);
}

function tupleNames(type: ChartType): string {
  switch (type) {
    case "bubble":
      return "y, size";
    case "arearange":
    case "columnrange":
      return "low, high";
    case "boxplot":
      return "low, q1, median, q3, high";
    default:
      return "y";
  }
}

function assignValues(out: PointModel, type: ChartType, values: (number | null)[]): PointModel {
  switch (type) {
    case "bubble":
      out.y = values[0] ?? null;
      if (values[1] !== null && values[1] !== undefined) out.z = values[1];
      return out;
    case "arearange":
    case "columnrange":
      if (values[0] !== null && values[0] !== undefined) out.low = values[0];
      if (values[1] !== null && values[1] !== undefined) out.high = values[1];
      out.y = out.high ?? null;
      return out;
    case "boxplot": {
      const [low, q1, median, q3, high] = values;
      if ([low, q1, median, q3, high].every((value) => typeof value === "number")) {
        Object.assign(out, { low, q1, median, q3, high, y: median });
      }
      return out;
    }
    default:
      out.y = values[0] ?? null;
      return out;
  }
}

function xValue(value: unknown, label: string, model: ChartModel, seen: Seen): number {
  if (value instanceof Date) {
    const time = value.getTime();
    if (Number.isNaN(time)) {
      throw new Error(`${label} is an invalid Date.`);
    }
    seen.add("datetime");
    return time;
  }
  if (typeof value === "string") {
    return categoryIndex(value, model, seen);
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  throw new Error(`${label} must be a number, a category name, or a Date; got ${describe(value)}.`);
}

/** A category name's index, adding it after any categories already named. */
function categoryIndex(name: string, model: ChartModel, seen: Seen): number {
  seen.add("category");
  const index = model.categories.indexOf(name);
  if (index !== -1) {
    return index;
  }
  model.categories.push(name);
  return model.categories.length - 1;
}

function axisModel(value: unknown, label: string): AxisModel {
  if (value === undefined) {
    return { ticks: 5 };
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${label} must be an object.`);
  }
  const axis = value as ChartAxis;
  const out: AxisModel = { ticks: 5 };
  if (axis.title !== undefined) out.title = stringProp(axis.title, `${label}.title`);
  if (axis.min !== undefined) out.min = finiteNumber(axis.min, `${label}.min`);
  if (axis.max !== undefined) out.max = finiteNumber(axis.max, `${label}.max`);
  if (out.min !== undefined && out.max !== undefined && out.max <= out.min) {
    throw new Error(`${label}.max must be greater than its min.`);
  }
  if (axis.ticks !== undefined) {
    const ticks = finiteNumber(axis.ticks, `${label}.ticks`);
    if (!Number.isInteger(ticks) || ticks < 2) {
      throw new Error(`${label}.ticks must be a whole number of at least 2.`);
    }
    out.ticks = ticks;
  }
  if (axis.format !== undefined) out.format = functionProp(axis.format, `${label}.format`);
  return out;
}

/** Values in labels: 5883 → "5,883", 2.5 → "2.5". */
export function formatValue(value: number): string {
  return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

function finiteOrNull(value: number): number | null {
  return Number.isFinite(value) ? value : null;
}

function finiteNumber(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${label} must be a finite number; got ${describe(value)}.`);
  }
  return value;
}

function stringProp(value: unknown, label: string): string {
  if (typeof value !== "string") {
    throw new Error(`${label} must be a string; got ${describe(value)}.`);
  }
  return value;
}

function booleanProp(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") {
    throw new Error(`${label} must be true or false; got ${describe(value)}.`);
  }
  return value;
}

function functionProp<F>(value: unknown, label: string): F {
  if (typeof value !== "function") {
    throw new Error(`${label} must be a function; got ${describe(value)}.`);
  }
  return value as F;
}

function describe(value: unknown): string {
  if (typeof value === "string") return `"${value}"`;
  if (Array.isArray(value)) return "an array";
  return String(value);
}
