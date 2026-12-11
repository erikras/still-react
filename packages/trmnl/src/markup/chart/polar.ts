import { SPACING, legend } from "./cartesian.js";
import { escapeHtml, fill, label, maskedLayer, pct, px, stroke, type Paints } from "./html.js";
import type { ChartModel } from "./model.js";
import { arcPath, n, slicePath } from "./paths.js";
import { axisNumber, nearest, valueTicks } from "./scale.js";

const NOMINAL_WIDTH = 720;
const NOMINAL_HEIGHT = 300;
const LEGEND_SPACE = 22;

/** Pie, gauge, and radar charts, drawn in the largest square that fits. */
export function polarChart(model: ChartModel, paints: Paints): string[] {
  const body = model.type === "pie" ? pie(model, paints) : model.type === "gauge" ? gauge(model, paints) : radar(model, paints);
  const bottom = SPACING.bottom + (model.legend ? LEGEND_SPACE : 0);
  return [
    `<div style="position:absolute;left:${px(SPACING.left)};right:${px(SPACING.right)};top:${px(SPACING.top)};bottom:${px(bottom)};display:flex;align-items:center;justify-content:center">`,
    `  <div style="position:relative;height:100%;max-width:100%;aspect-ratio:1/1;min-width:0;min-height:0">`,
    ...body.map((line) => `    ${line}`),
    "  </div>",
    "</div>",
    ...legend(model, paints),
  ];
}

/** The square's side in pixels at the chart's own size, or a typical one. */
function nominalSide(model: ChartModel): number {
  const width = (model.width ?? NOMINAL_WIDTH) - SPACING.left - SPACING.right;
  // Gauges usually sit in a tile, so assume a smaller one.
  const typical = model.type === "gauge" ? 180 : NOMINAL_HEIGHT;
  const height = (model.height ?? typical) - SPACING.top - SPACING.bottom - (model.legend ? LEGEND_SPACE : 0);
  return Math.max(40, Math.min(width, height));
}

/** A point at `radius` (percent of the square) plus `extra` pixels out, at `angle`. */
function polarPosition(angle: number, radius: number, extra: number, along = 0): string {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return `left:calc(${n(50 + cos * radius)}% + ${px(cos * extra + along)});top:calc(${n(50 + sin * radius)}% + ${px(sin * extra)})`;
}

const VIEW = "0 0 100 100";

// ── Pie ─────────────────────────────────────────────────────────────────────

function pie(model: ChartModel, paints: Paints): string[] {
  const points = (model.series[0]?.points ?? []).filter((point) => point.y !== null && point.y > 0);
  const total = points.reduce((sum, point) => sum + (point.y ?? 0), 0);
  const count = points.length;
  const side = nominalSide(model);
  // Highcharts shrinks a labeled pie to leave room for its labels.
  const room = model.labels ? (34 / side) * 100 : 2;
  const r = 50 - room;
  const inner = r * model.donut;
  const out: string[] = [];
  const seams: string[] = [];
  const labels: string[] = [];
  let angle = -Math.PI / 2;
  points.forEach((point, i) => {
    const end = angle + ((point.y ?? 0) / total) * Math.PI * 2;
    out.push(maskedLayer(paints.series(i, count), "inset:0", VIEW, fill(slicePath(50, 50, r, inner, angle, end))));
    if (count > 1) {
      // A 2 px seam in the screen's surface color, as Highcharts' slice border.
      seams.push(
        `<div class="bg--surface" style="position:absolute;${polarPosition(angle, inner, 0)};width:${pct((r - inner + 1) / 100)};height:2px;margin-top:-1px;transform-origin:0 50%;transform:rotate(${n(angle)}rad)"></div>`,
      );
    }
    if (model.labels) {
      const mid = (angle + end) / 2;
      const right = Math.cos(mid) >= 0;
      const text = point.name ?? model.categories[point.x] ?? model.format(point.y ?? 0);
      const ink = paints.series(0, 1);
      labels.push(
        `<div class="${ink}" style="position:absolute;${polarPosition(mid, r, 0)};width:12px;height:1px;transform-origin:0 50%;transform:rotate(${n(mid)}rad)"></div>`,
        `<div class="${ink}" style="position:absolute;${polarPosition(mid, r, 12, right ? 0 : -10)};width:10px;height:1px"></div>`,
        label(text, polarPosition(mid, r, 12, right ? 14 : -14), right ? "left" : "right"),
      );
    }
    angle = end;
  });
  return [...out, ...seams, ...labels];
}

// ── Gauge ───────────────────────────────────────────────────────────────────

/**
 * TRMNL's gauge: a 300° arc, 18% of the radius thick, the reading in the
 * first series paint and the rest in the second, the value in the Framework's
 * value role and the caption above it.
 */
function gauge(model: ChartModel, paints: Paints): string[] {
  const { min, max, value: reading, label: caption } = model.gauge!;
  const value = Math.min(Math.max(reading, min), max);
  const compact = model.height !== undefined && model.height < 150;
  const showLabels = !compact && model.labels !== false;
  const r = 42.5;
  const thickness = r * 0.18;
  const startDeg = -150;
  const endDeg = 150;
  const toAngle = (v: number) => ((startDeg + ((v - min) / (max - min)) * (endDeg - startDeg) - 90) * Math.PI) / 180;
  // Highcharts rounds a band inside its own extent, so pull the round caps in.
  const cap = thickness / 2 / (r - thickness / 2);
  const band = (from: number, to: number) => {
    const start = toAngle(from) + cap;
    const end = Math.max(start, toAngle(to) - cap);
    return `<path d="${arcPath(50, 50, r - thickness / 2, start, end)}" fill="none" stroke="#000" stroke-width="${n(thickness)}" stroke-linecap="round"/>`;
  };
  const out: string[] = [];
  const gap = (max - min) / 100;
  if (value + gap < max) out.push(maskedLayer(paints.series(1, 2), "inset:0", VIEW, band(value + gap, max)));
  if (value > min) out.push(maskedLayer(paints.series(0, 2), "inset:0", VIEW, band(min, value)));
  if (showLabels) {
    // About one label every 40 px along the arc.
    const arc = ((nominalSide(model) * r) / 100) * ((endDeg - startDeg) * Math.PI) / 180;
    const rough = (max - min) / Math.max(1, arc / 40);
    const magnitude = 10 ** Math.floor(Math.log10(rough));
    const step = nearest(rough / magnitude, [1, 2, 2.5, 5, 10]) * magnitude;
    for (let v = min; v <= max + step / 1000; v += step) {
      out.push(label(model.xAxis.format?.(v) ?? axisNumber(+v.toPrecision(12)), polarPosition(toAngle(v), r, 15)));
    }
  }
  out.push(
    `<span class="${compact ? "text--small" : "value"}" style="position:absolute;left:50%;top:${n(50 + r * 0.38)}%;transform:translate(-50%,-50%);white-space:nowrap">${escapeHtml(model.format(reading))}</span>`,
  );
  if (caption !== undefined) {
    out.push(label(caption, `left:50%;top:${n(50 - r * 0.45)}%`));
  }
  return out;
}

// ── Radar ───────────────────────────────────────────────────────────────────

function radar(model: ChartModel, paints: Paints): string[] {
  const k = Math.max(model.categories.length, ...model.series.map((series) => series.points.length));
  const r = 40;
  const values = model.series.flatMap((series) => series.points.flatMap((point) => (point.y === null ? [] : [point.y])));
  const ticks = valueTicks(0, Math.max(...values), model.yAxis.ticks, {
    min: model.yAxis.min ?? 0,
    ...(model.yAxis.max === undefined ? {} : { max: model.yAxis.max }),
  });
  const angle = (j: number) => -Math.PI / 2 + (j / k) * Math.PI * 2;
  const vertex = (j: number, value: number) => {
    const radius = ((value - ticks.min) / (ticks.max - ticks.min)) * r;
    return { x: 50 + Math.cos(angle(j)) * radius, y: 50 + Math.sin(angle(j)) * radius };
  };
  const polygon = (points: { x: number; y: number }[]) =>
    `${points.map((p, i) => `${i === 0 ? "M" : "L"}${n(p.x)} ${n(p.y)}`).join(" ")} Z`;
  const ink = paints.series(0, 1);

  // Dotted rings at each tick and spokes to each category, like the Framework's grid.
  const dotted = ` stroke-dasharray="1 5"`;
  const grid = [
    ...ticks.ticks.slice(1).map((tick) => stroke(polygon(Array.from({ length: k }, (_, j) => vertex(j, tick))), 1, dotted)),
    ...Array.from({ length: k }, (_, j) => {
      const end = vertex(j, ticks.max);
      return stroke(`M50 50 L${n(end.x)} ${n(end.y)}`, 1, dotted);
    }),
  ];
  const out = [maskedLayer(ink, "inset:0", VIEW, grid.join(""))];
  for (let j = 0; j < k; j++) {
    const a = angle(j);
    const cos = Math.cos(a);
    const anchor = Math.abs(cos) < 0.2 ? "center" : cos > 0 ? "left" : "right";
    const name = model.xAxis.format?.(j) ?? model.categories[j] ?? String(j + 1);
    out.push(label(name, polarPosition(a, r, 14), anchor));
  }
  const count = model.series.length;
  for (let i = count - 1; i >= 0; i--) {
    const points = model.series[i]!.points.flatMap((point, j) => (point.y === null ? [] : [vertex(j, point.y)]));
    out.push(maskedLayer(paints.series(i, count), "inset:0", VIEW, stroke(polygon(points), i === 0 ? 4 : 5)));
  }
  return out;
}
