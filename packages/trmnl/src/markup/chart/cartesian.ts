import { box, escapeHtml, fill, hGrid, label, maskedLayer, pct, px, stroke, vGrid, type Paints } from "./html.js";
import type { ChartModel, PointModel } from "./model.js";
import { bandPath, linePath, type Point } from "./paths.js";
import { axisNumber, looseTicks, timeTicks, valueTicks, type Ticks } from "./scale.js";

/** Highcharts' chart spacing: top, right, bottom, left. */
export const SPACING = { top: 10, right: 10, bottom: 5, left: 10 };
/** TRMNL12 at text--small is close to 6.5 px a character. */
const CHAR_PX = 6.5;
/** x labels sit 25 px under the plot, as TRMNL's chart examples place them. */
const X_LABEL_CENTER = 19;
const X_LABEL_SPACE = 30;
const LEGEND_SPACE = 22;
const TITLE_SPACE = 18;
const NOMINAL_WIDTH = 720;
const VIEW = 1000;

interface Category {
  text: string;
}

/** Charts on an x and y axis. Returns the chart's inner markup lines. */
export function cartesianChart(model: ChartModel, paints: Paints): string[] {
  switch (model.type) {
    case "column":
    case "bar":
    case "waterfall":
    case "columnrange":
    case "boxplot":
      return slotChart(model, paints);
    default:
      return continuousChart(model, paints);
  }
}

// ── Value axis ─────────────────────────────────────────────────────────────

/** Every value the value axis must show, including stacks. */
function valueExtent(model: ChartModel): number[] {
  if (model.stacked === "percent") return [0, 100];
  const values: number[] = [];
  const threshold = ["area", "column", "bar", "waterfall"].includes(model.type);
  if (threshold) values.push(0);
  if (model.type === "waterfall") {
    let total = 0;
    for (const point of model.series[0]?.points ?? []) {
      if (point.isSum) {
        values.push(total);
      } else if (point.y !== null) {
        total += point.y;
        values.push(total);
      }
    }
    return values;
  }
  if (model.stacked) {
    for (const stack of stacks(model).values()) {
      values.push(stack.positive, stack.negative);
    }
    return values;
  }
  for (const series of model.series) {
    for (const point of series.points) {
      for (const value of [point.y, point.low, point.high]) {
        if (typeof value === "number") values.push(value);
      }
    }
  }
  return values;
}

function valueAxis(model: ChartModel): Ticks & { text: (value: number) => string } {
  const values = valueExtent(model);
  if (model.type === "bubble") {
    // Bubbles need room past the highest and lowest points.
    const pad = (Math.max(...values) - Math.min(...values)) * 0.1;
    values.push(Math.min(...values) - pad, Math.max(...values) + pad);
  }
  const ticks =
    model.stacked === "percent"
      ? valueTicks(0, 100, model.yAxis.ticks, { min: 0, max: 100 })
      : valueTicks(Math.min(...values), Math.max(...values), model.yAxis.ticks, {
          ...(model.yAxis.min === undefined ? {} : { min: model.yAxis.min }),
          ...(model.yAxis.max === undefined ? {} : { max: model.yAxis.max }),
        });
  const text = (value: number) =>
    model.yAxis.format?.(value) ?? (model.stacked === "percent" ? `${value}%` : axisNumber(value));
  return { ...ticks, text };
}

/** 0 at the axis minimum, 1 at its maximum. */
function along(ticks: Ticks, value: number): number {
  return (value - ticks.min) / (ticks.max - ticks.min);
}

function labelWidth(texts: readonly string[]): number {
  return Math.max(0, ...texts.map((text) => text.length)) * CHAR_PX;
}

// ── Stacks ──────────────────────────────────────────────────────────────────

interface Stack {
  positive: number;
  negative: number;
  total: number;
}

function stacks(model: ChartModel): Map<number, Stack> {
  const out = new Map<number, Stack>();
  for (const series of model.series) {
    for (const point of series.points) {
      if (point.y === null) continue;
      const stack = out.get(point.x) ?? { positive: 0, negative: 0, total: 0 };
      if (point.y >= 0) stack.positive += point.y;
      else stack.negative += point.y;
      stack.total += Math.abs(point.y);
      out.set(point.x, stack);
    }
  }
  return out;
}

/** Each point's [bottom, top] after stacking, by series. */
function stacked(model: ChartModel): [number, number][][] {
  const totals = stacks(model);
  const positive = new Map<number, number>();
  const negative = new Map<number, number>();
  return model.series.map((series) =>
    series.points.map((point) => {
      if (point.y === null) return [Number.NaN, Number.NaN];
      const scale = model.stacked === "percent" ? 100 / (totals.get(point.x)?.total || 1) : 1;
      const value = point.y * scale;
      const map = value >= 0 ? positive : negative;
      const base = map.get(point.x) ?? 0;
      map.set(point.x, base + value);
      return [base, base + value];
    }),
  );
}

// ── Frame ──────────────────────────────────────────────────────────────────

interface Frame {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

function plotBox(frame: Frame, body: readonly string[]): string[] {
  return box(`left:${px(frame.left)};right:${px(frame.right)};top:${px(frame.top)};bottom:${px(frame.bottom)}`, body);
}

export function legend(model: ChartModel, paints: Paints): string[] {
  if (!model.legend) return [];
  const count = model.series.length;
  const items = model.series.map((series, i) => {
    const name = series.name ?? `Series ${i + 1}`;
    return `<span style="display:inline-flex;align-items:center;gap:6px"><span class="${paints.series(i, count)}" style="display:inline-block;width:16px;height:6px;border-radius:3px"></span><span class="text--small">${escapeHtml(name)}</span></span>`;
  });
  return [
    `<div style="position:absolute;left:${px(SPACING.left)};right:${px(SPACING.right)};bottom:${px(SPACING.bottom)};display:flex;justify-content:center;gap:16px">`,
    ...items.map((item) => `  ${item}`),
    "</div>",
  ];
}

function axisTitles(model: ChartModel, frame: Frame, horizontal = false): string[] {
  const out: string[] = [];
  const [bottomTitle, sideTitle] = horizontal ? [model.yAxis.title, model.xAxis.title] : [model.xAxis.title, model.yAxis.title];
  if (sideTitle !== undefined) {
    out.push(
      `<span class="text--small" style="position:absolute;left:${px(SPACING.left)};top:calc(${px(frame.top)} + (100% - ${px(frame.top + frame.bottom)}) / 2);transform:translate(-50%,-50%) rotate(-90deg) translateY(50%);white-space:nowrap">${escapeHtml(sideTitle)}</span>`,
    );
  }
  if (bottomTitle !== undefined) {
    out.push(
      `<span class="text--small" style="position:absolute;left:calc(${px(frame.left)} + (100% - ${px(frame.left + frame.right)}) / 2);bottom:${px(SPACING.bottom + (model.legend ? LEGEND_SPACE : 0))};transform:translateX(-50%);white-space:nowrap">${escapeHtml(bottomTitle)}</span>`,
    );
  }
  return out;
}

function bottomSpace(model: ChartModel, title: string | undefined): number {
  return SPACING.bottom + X_LABEL_SPACE + (title === undefined ? 0 : TITLE_SPACE) + (model.legend ? LEGEND_SPACE : 0);
}

// ── Line, area, scatter, bubble, area range ────────────────────────────────

function continuousChart(model: ChartModel, paints: Paints): string[] {
  const y = valueAxis(model);
  const yTexts = y.ticks.map(y.text);
  const frame: Frame = {
    left: SPACING.left + labelWidth(yTexts) + 8 + (model.yAxis.title === undefined ? 0 : TITLE_SPACE),
    right: SPACING.right,
    top: SPACING.top,
    bottom: bottomSpace(model, model.xAxis.title),
  };
  const plotWidth = (model.width ?? NOMINAL_WIDTH) - frame.left - frame.right;
  const x = xAxis(model, plotWidth);
  const fy = (value: number) => 1 - along(y, value);
  const body: string[] = [];

  for (const [i, tick] of y.ticks.entries()) {
    body.push(hGrid(pct(fy(tick))));
    body.push(label(yTexts[i] as string, `right:calc(100% + 6px);top:${pct(fy(tick))}`, "right"));
  }
  for (const tick of x.ticks) {
    body.push(vGrid(pct(tick.at)));
    body.push(label(tick.text, `left:${pct(tick.at)};top:calc(100% + ${px(X_LABEL_CENTER)})`));
  }

  const count = model.series.length;
  const stackedValues = model.stacked ? stacked(model) : undefined;
  const view = `0 0 ${VIEW} ${VIEW}`;
  const toView = (fx: number, value: number): Point => ({ x: fx * VIEW, y: fy(value) * VIEW });
  const floor = Math.min(Math.max(0, y.min), y.max);

  // The first series draws on top, so paint from the last.
  for (let i = count - 1; i >= 0; i--) {
    const series = model.series[i]!;
    const paint = model.type === "arearange" ? paints.series(i + 1, count + 1) : paints.series(i, count);
    if (model.type === "scatter" || model.type === "bubble") {
      body.push(...markers(model, i, paint, x.at, fy));
      continue;
    }
    for (const segment of segments(series.points, i, stackedValues, model)) {
      const top = segment.map(({ point, top: value }) => toView(x.at(point.x), value));
      const bottom = segment.map(({ point, bottom: value }) => toView(x.at(point.x), value ?? floor));
      if (model.type === "line") {
        body.push(maskedLayer(paint, "inset:0", view, stroke(linePath(top, model.curve), i === 0 ? 4 : 5)));
      } else {
        // Areas and area ranges: the fill, then a 2 px ink edge on top (and under a range).
        body.push(maskedLayer(paint, "inset:0", view, fill(bandPath(top, bottom, model.curve))));
        const edges = [linePath(top, model.curve)];
        if (model.type === "arearange") edges.push(linePath(bottom, model.curve));
        body.push(maskedLayer(paints.series(0, 1), "inset:0", view, edges.map((d) => stroke(d, 2)).join("")));
      }
    }
    if (model.labels) {
      for (const point of series.points) {
        if (point.y === null) continue;
        body.push(label(model.format(point.y), `left:${pct(x.at(point.x))};top:calc(${pct(fy(point.y))} - 12px)`));
      }
    }
  }
  return [...plotBox(frame, body), ...axisTitles(model, frame), ...legend(model, paints)];
}

interface Placed {
  point: PointModel;
  top: number;
  bottom: number | undefined;
}

/** Runs of plotted points, broken at nulls as Highcharts breaks lines. */
function segments(points: readonly PointModel[], series: number, stackedValues: [number, number][][] | undefined, model: ChartModel): Placed[][] {
  const out: Placed[][] = [];
  let run: Placed[] = [];
  points.forEach((point, index) => {
    let placed: Placed | undefined;
    if (model.type === "arearange") {
      if (point.low !== undefined && point.high !== undefined) placed = { point, top: point.high, bottom: point.low };
    } else if (stackedValues) {
      const [bottom, top] = stackedValues[series]?.[index] ?? [Number.NaN, Number.NaN];
      if (!Number.isNaN(top)) placed = { point, top, bottom };
    } else if (point.y !== null) {
      placed = { point, top: point.y, bottom: undefined };
    }
    if (placed) {
      run.push(placed);
    } else if (run.length > 0) {
      out.push(run);
      run = [];
    }
  });
  if (run.length > 0) out.push(run);
  return out;
}

const SYMBOLS = ["circle", "square", "diamond", "triangle", "triangle-down"] as const;

/** Scatter markers keep a different shape per series; bubbles take their size from z. */
function markers(model: ChartModel, i: number, paint: string, at: (x: number) => number, fy: (value: number) => number): string[] {
  const points = model.series[i]!.points.filter((point) => point.y !== null);
  if (model.type === "bubble") {
    const zs = model.series.flatMap((series) => series.points.flatMap((point) => (point.z === undefined ? [] : [point.z])));
    const zMin = Math.min(...zs);
    const zMax = Math.max(...zs);
    return points.map((point) => {
      // Highcharts sizes bubbles by area, from 8 px to 20% of the plot.
      const share = zMax === zMin ? 1 : Math.sqrt(((point.z ?? zMin) - zMin) / (zMax - zMin));
      return `<div class="${paint}" style="position:absolute;left:${pct(at(point.x))};top:${pct(fy(point.y!))};height:${pct(0.2 * share)};min-height:8px;aspect-ratio:1/1;transform:translate(-50%,-50%);border-radius:50%;border:1px solid currentColor;box-sizing:border-box"></div>`;
    });
  }
  const symbol = SYMBOLS[i % SYMBOLS.length];
  const shape =
    symbol === "circle"
      ? "border-radius:50%"
      : symbol === "diamond"
        ? "transform:rotate(45deg) scale(0.8)"
        : symbol === "triangle"
          ? "clip-path:polygon(50% 0,100% 100%,0 100%)"
          : symbol === "triangle-down"
            ? "clip-path:polygon(0 0,100% 0,50% 100%)"
            : "";
  return points.map(
    (point) =>
      `<div class="${paint}" style="position:absolute;left:${pct(at(point.x))};top:${pct(fy(point.y!))};width:10px;height:10px;margin:-5px 0 0 -5px;${shape}"></div>`,
  );
}

interface XAxis {
  at: (x: number) => number;
  ticks: { at: number; text: string }[];
}

function xAxis(model: ChartModel, plotWidth: number): XAxis {
  if (model.xKind === "category") {
    const count = Math.max(model.categories.length, ...model.series.map((series) => series.points.length));
    const at = (x: number) => (x + 0.5) / count;
    return {
      at,
      ticks: model.categories.map((text, index) => ({ at: at(index), text: model.xAxis.format?.(index) ?? text })),
    };
  }
  const xs = model.series.flatMap((series) => series.points.map((point) => point.x));
  // Bubbles need room past the outermost points.
  const pad = model.type === "bubble" ? (Math.max(...xs) - Math.min(...xs)) * 0.1 : 0;
  const min = model.xAxis.min ?? Math.min(...xs) - pad;
  const max = model.xAxis.max ?? Math.max(...xs) + pad;
  const at = (x: number) => (max === min ? 0.5 : (x - min) / (max - min));
  const datetime = model.xKind === "datetime";
  const ticks = datetime
    ? timeTicks(min, max, plotWidth, model.timeZone)
    : looseTicks(min, max, plotWidth).map((value) => ({ value, text: axisNumber(value) }));
  return {
    at,
    ticks: ticks.map(({ value, text }) => ({
      at: at(value),
      text: model.xAxis.format?.(datetime ? new Date(value) : value) ?? text,
    })),
  };
}

// ── Columns, bars, waterfalls, column ranges, box plots ────────────────────

function slotChart(model: ChartModel, paints: Paints): string[] {
  const horizontal = model.type === "bar";
  const categories = slotCategories(model);
  const value = valueAxis(model);
  const valueTexts = value.ticks.map(value.text);
  const categoryTexts = categories.map((category) => category.text);

  const frame: Frame = horizontal
    ? {
        left: SPACING.left + labelWidth(categoryTexts) + 8 + (model.xAxis.title === undefined ? 0 : TITLE_SPACE),
        right: SPACING.right + labelWidth(valueTexts.slice(-1)) / 2,
        top: SPACING.top,
        bottom: bottomSpace(model, model.yAxis.title),
      }
    : {
        left: SPACING.left + labelWidth(valueTexts) + 8 + (model.yAxis.title === undefined ? 0 : TITLE_SPACE),
        right: SPACING.right,
        top: SPACING.top,
        bottom: bottomSpace(model, model.xAxis.title),
      };

  // Positions along each axis, as fractions of the plot box.
  const valueAt = (v: number) => along(value, v);
  const valueStyle = (from: number, to: number) => {
    const low = valueAt(Math.min(from, to));
    const high = valueAt(Math.max(from, to));
    return horizontal ? `left:${pct(low)};width:${pct(high - low)}` : `top:${pct(1 - high)};height:${pct(high - low)}`;
  };
  const slotStyle = (start: number, width: number) =>
    horizontal ? `top:${pct(start)};height:${pct(width)}` : `left:${pct(start)};width:${pct(width)}`;

  const body: string[] = [];
  for (const [i, tick] of value.ticks.entries()) {
    const at = valueAt(tick);
    body.push(horizontal ? vGrid(pct(at)) : hGrid(pct(1 - at)));
    body.push(
      horizontal
        ? label(valueTexts[i] as string, `left:${pct(at)};top:calc(100% + ${px(X_LABEL_CENTER)})`)
        : label(valueTexts[i] as string, `right:calc(100% + 6px);top:${pct(1 - at)}`, "right"),
    );
  }
  const slots = categories.length;
  for (let c = 0; c <= slots; c++) {
    body.push(horizontal ? hGrid(pct(c / slots)) : vGrid(pct(c / slots)));
  }
  for (const [c, category] of categories.entries()) {
    body.push(
      horizontal
        ? label(category.text, `right:calc(100% + 6px);top:${pct((c + 0.5) / slots)}`, "right")
        : label(category.text, `left:${pct((c + 0.5) / slots)};top:calc(100% + ${px(X_LABEL_CENTER)})`),
    );
  }

  const count = model.series.length;
  const single = model.stacked !== undefined || model.type === "waterfall";
  // Highcharts: groupPadding 0.1 of the slot on each side, pointPadding 0.05 of each point.
  const group = 0.8 / slots;
  const point = single ? group : group / count;
  const stackedValues = model.stacked ? stacked(model) : undefined;
  const ends = topSegments(stackedValues);
  const radius = (from: number, to: number, end: boolean) => {
    if (!end) return "";
    const up = to >= from;
    return horizontal
      ? `;border-radius:${up ? "0 3px 3px 0" : "3px 0 0 3px"}`
      : `;border-radius:${up ? "3px 3px 0 0" : "0 0 3px 3px"}`;
  };

  if (model.type === "waterfall") {
    let total = 0;
    const series = model.series[0]!;
    const bars: string[] = [];
    series.points.forEach((p, index) => {
      if (p.y === null && !p.isSum) return;
      const from = p.isSum ? 0 : total;
      const to = p.isSum ? total : total + (p.y ?? 0);
      const start = index / slots + 0.1 / slots + point * 0.05;
      const paint = paints.series(to >= from || p.isSum ? 0 : 1, 2);
      bars.push(`<div class="${paint}" style="position:absolute;${slotStyle(start, point * 0.9)};${valueStyle(from, to)}"></div>`);
      if (!p.isSum) total = to;
      // A 1 px connector from this bar's end to the next bar.
      if (index < series.points.length - 1) {
        const at = valueAt(total);
        const connector = horizontal
          ? `left:${pct(at)};width:1px;top:${pct(start + point * 0.9)};height:${pct(1 / slots - point * 0.9)}`
          : `top:${pct(1 - at)};height:1px;left:${pct(start + point * 0.9)};width:${pct(1 / slots - point * 0.9)}`;
        bars.push(`<div class="${paints.series(0, 1)}" style="position:absolute;${connector}"></div>`);
      }
      if (model.labels) bars.push(valueLabel(model.format(p.isSum ? total : (p.y ?? 0)), start + (point * 0.9) / 2, valueAt(to), horizontal));
    });
    body.push(...bars);
  } else {
    for (let i = count - 1; i >= 0; i--) {
      const series = model.series[i]!;
      const fillPaint = model.type === "boxplot" ? paints.series(i + 1, count + 1) : paints.series(i, count);
      series.points.forEach((p, index) => {
        const slot = slotIndex(model, p, index);
        const start = slot / slots + 0.1 / slots + (single ? 0 : point * i) + point * 0.05;
        const width = point * 0.9;
        if (model.type === "boxplot") {
          body.push(...boxplot(p, start, width, fillPaint, paints.series(0, 1), valueStyle, slotStyle, horizontal));
          return;
        }
        let from: number;
        let to: number;
        if (model.type === "columnrange") {
          if (p.low === undefined || p.high === undefined) return;
          [from, to] = [p.low, p.high];
        } else if (stackedValues) {
          [from, to] = stackedValues[i]?.[index] ?? [Number.NaN, Number.NaN];
          if (Number.isNaN(to)) return;
        } else {
          if (p.y === null) return;
          [from, to] = [0, p.y];
        }
        const end = model.type === "columnrange" || !stackedValues || ends.get(`${i}:${index}`) === true;
        const corners = model.type === "columnrange" ? ";border-radius:3px" : radius(from, to, end);
        body.push(`<div class="${fillPaint}" style="position:absolute;${slotStyle(start, width)};${valueStyle(from, to)}${corners}"></div>`);
        if (model.labels && p.y !== null) {
          body.push(valueLabel(model.format(p.y), start + width / 2, valueAt(to), horizontal));
        }
      });
    }
  }

  const titles = horizontal ? axisTitles(model, frame, true) : axisTitles(model, frame);
  return [...plotBox(frame, body), ...titles, ...legend(model, paints)];
}

/** A value just beyond a bar's end. */
function valueLabel(text: string, middle: number, end: number, horizontal: boolean): string {
  return horizontal
    ? label(text, `left:calc(${pct(end)} + 4px);top:${pct(middle)}`, "left")
    : label(text, `left:${pct(middle)};top:calc(${pct(1 - end)} - 10px)`);
}

/** Which stacked segment ends each stack, so only it gets round corners. */
function topSegments(stackedValues: [number, number][][] | undefined): Map<string, boolean> {
  const ends = new Map<string, boolean>();
  if (!stackedValues) return ends;
  const highest = new Map<string, { key: string; reach: number }>();
  stackedValues.forEach((series, i) =>
    series.forEach(([bottom, top], index) => {
      if (Number.isNaN(top)) return;
      const sign = top >= bottom ? "+" : "-";
      const slot = `${index}${sign}`;
      const reach = Math.abs(top);
      const best = highest.get(slot);
      if (!best || reach >= best.reach) highest.set(slot, { key: `${i}:${index}`, reach });
    }),
  );
  for (const { key } of highest.values()) ends.set(key, true);
  return ends;
}

function slotIndex(model: ChartModel, point: PointModel, index: number): number {
  return model.xKind === "category" ? point.x : index;
}

/** Category slots: named categories, or one slot per point labeled by its x. */
function slotCategories(model: ChartModel): Category[] {
  const count = Math.max(model.categories.length, ...model.series.map((series) => series.points.length));
  return Array.from({ length: count }, (_, index) => {
    const named = model.categories[index];
    const point = model.series[0]?.points[index];
    let text = named ?? point?.name ?? String(index + 1);
    if (named === undefined && point && model.xKind === "datetime") {
      text = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: model.timeZone ?? "UTC" }).format(point.x);
    } else if (named === undefined && point && model.xKind === "linear" && point.name === undefined) {
      text = axisNumber(point.x);
    }
    const formatted = model.xAxis.format?.(model.xKind === "datetime" && point ? new Date(point.x) : (point?.x ?? index));
    return { text: formatted ?? text };
  });
}

function boxplot(
  p: PointModel,
  start: number,
  width: number,
  fillPaint: string,
  ink: string,
  valueStyle: (from: number, to: number) => string,
  slotStyle: (start: number, width: number) => string,
  horizontal: boolean,
): string[] {
  if (p.low === undefined || p.q1 === undefined || p.median === undefined || p.q3 === undefined || p.high === undefined) {
    return [];
  }
  const middle = start + width / 2;
  const line = (from: number, to: number, at: number, thickness: number) =>
    horizontal
      ? `<div class="${ink}" style="position:absolute;${valueStyle(from, to)};top:calc(${pct(at)} - ${px(thickness / 2)});height:${px(thickness)}"></div>`
      : `<div class="${ink}" style="position:absolute;${valueStyle(from, to)};left:calc(${pct(at)} - ${px(thickness / 2)});width:${px(thickness)}"></div>`;
  const cap = (at: number, thickness: number, share: number) =>
    `<div class="${ink}" style="position:absolute;${slotStyle(middle - (width * share) / 2, width * share)};${valueStyle(at, at)};${horizontal ? `margin-left:${px(-thickness / 2)};width:${px(thickness)}` : `margin-top:${px(-thickness / 2)};height:${px(thickness)}`}"></div>`;
  return [
    line(p.low, p.q1, middle, 2),
    line(p.q3, p.high, middle, 2),
    cap(p.low, 2, 0.4),
    cap(p.high, 2, 0.4),
    `<div class="${fillPaint}" style="position:absolute;${slotStyle(start, width)};${valueStyle(p.q1, p.q3)};border:2px solid currentColor;box-sizing:border-box"></div>`,
    cap(p.median, 4, 1),
  ];
}

