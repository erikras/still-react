import type { HostProps } from "@still-react/core";
import { cartesianChart } from "./cartesian.js";
import { Paints } from "./html.js";
import { chartModel } from "./model.js";
import { polarChart } from "./polar.js";

export { Paints };

/**
 * A chart as Framework markup, drawn by Still at render time: TRMNL's renderer
 * runs no JavaScript for it. Geometry is in percentages of the chart's box, so
 * the chart fills whatever space the layout gives it; paint, grid lines, and
 * labels come from the Framework's own CSS. Pixel width and height, when
 * given, size the box and tune tick spacing.
 */
export function chartMarkup(props: HostProps, classes: readonly string[], indent: string, paints: Paints): string {
  const model = chartModel(props);
  const inner =
    model.type === "pie" || model.type === "gauge" || model.type === "radar"
      ? polarChart(model, paints)
      : cartesianChart(model, paints);
  const size = [
    ...(model.width === undefined ? [] : [`width:${model.width}px`]),
    ...(model.height === undefined ? [] : [`height:${model.height}px`]),
  ];
  const classAttribute = classes.length === 0 ? "" : ` class="${classes.join(" ")}"`;
  return [
    `${indent}<div${classAttribute} style="${["position:relative", ...size].join(";")}">`,
    ...inner.map((line) => `${indent}  ${line}`),
    `${indent}</div>`,
  ].join("\n");
}

/** A legend swatch in series paint, like the markers beside TRMNL's chart values. */
export function swatchMarkup(props: HostProps, classes: readonly string[], indent: string, paints: Paints): string {
  const { series, of } = props;
  if (typeof of !== "number" || !Number.isInteger(of) || of < 1) {
    throw new Error("ChartSwatch of must be the chart's series count, a whole number of at least 1.");
  }
  if (typeof series !== "number" || !Number.isInteger(series) || series < 0 || series >= of) {
    throw new Error(`ChartSwatch series must be a whole number from 0 to ${of - 1}.`);
  }
  const all = [paints.series(series, of), ...classes, ...(props.rounded === false ? [] : ["rounded--full"])];
  return `${indent}<div class="${all.join(" ")}"></div>`;
}
