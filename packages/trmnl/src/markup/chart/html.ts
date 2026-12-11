import { n } from "./paths.js";

/**
 * Series paint comes from the Framework's own chart ramp, so charts follow the
 * device, its bit depth, dark mode, and theme with no JavaScript. Series i of
 * count takes ramp slot round(i * span / (count - 1)), as TRMNLPaint.series()
 * does; the span is 11 on grayscale screens and 7 on full-color ones.
 */
const GRAYSCALE_SPAN = 11;
const COLOR_SPAN = 7;

export class Paints {
  private readonly used = new Set<string>();

  /** The class that paints series i of count, recorded for the style block. */
  series(i: number, count: number): string {
    this.used.add(`${i}-${count}`);
    return seriesClass(i, count);
  }

  get size(): number {
    return this.used.size;
  }

  /** One rule per series paint used, for grayscale and full-color screens. */
  style(): string {
    const rules = [...this.used].sort().flatMap((key) => {
      const [i, count] = key.split("-").map(Number) as [number, number];
      const cls = seriesClass(i, count);
      return [
        `.${cls}{${slotPaint(slot(i, count, GRAYSCALE_SPAN))}}`,
        `.screen--color-full .${cls}{${slotPaint(slot(i, count, COLOR_SPAN))}}`,
      ];
    });
    return `<style>\n${rules.join("\n")}\n</style>`;
  }
}

function seriesClass(i: number, count: number): string {
  return `still-series-${i}-of-${count}`;
}

function slot(i: number, count: number, span: number): number {
  return count <= 1 ? 0 : Math.round((i * span) / (count - 1));
}

function slotPaint(k: number): string {
  return `background-color:var(--framework-chart-series-${k}-color);background-image:var(--framework-chart-series-${k}-image)`;
}

/** A percentage of the parent box. */
export function pct(fraction: number): string {
  return `${n(fraction * 100)}%`;
}

export function px(value: number): string {
  return `${n(value)}px`;
}

/**
 * A layer painted with series paint, visible only where the SVG draws. The SVG
 * stretches over the layer's box; strokes keep their width with
 * non-scaling-stroke, so the layer can be any size.
 */
export function maskedLayer(paint: string, box: string, viewBox: string, body: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" preserveAspectRatio="none">${body}</svg>`;
  return `<div class="${paint}" style="position:absolute;${box};-webkit-mask:url('data:image/svg+xml,${encodeURIComponent(svg)}') 0 0/100% 100% no-repeat"></div>`;
}

export function stroke(d: string, width: number, extra = ""): string {
  return `<path d="${d}" fill="none" stroke="#000" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"${extra}/>`;
}

export function fill(d: string): string {
  return `<path d="${d}" fill="#000"/>`;
}

/** A label in the Framework's chart-label role (text--small), placed by its center. */
export function label(text: string, position: string, anchor: "center" | "left" | "right" = "center"): string {
  const shift = anchor === "center" ? "-50%" : anchor === "right" ? "-100%" : "0";
  return `<span class="text--small" style="position:absolute;${position};transform:translate(${shift},-50%);white-space:nowrap">${escapeHtml(text)}</span>`;
}

/** A dotted grid line in the Framework's muted border paint, as TRMNLCharts.grid() uses. */
export function hGrid(top: string): string {
  return `<div class="border--h-65" style="position:absolute;left:0;right:0;top:${top};height:1px"></div>`;
}

export function vGrid(left: string): string {
  return `<div class="border--v-65" style="position:absolute;top:0;bottom:0;left:${left};width:1px"></div>`;
}

export function box(style: string, body: readonly string[]): string[] {
  return [`<div style="position:absolute;${style}">`, ...body.map((line) => `  ${line}`), "</div>"];
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
    .replaceAll("{", "&#123;")
    .replaceAll("}", "&#125;");
}
