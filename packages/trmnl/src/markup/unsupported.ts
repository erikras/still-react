import type { ContainerChildNode, HostProps, ScreenNode } from "@still-react/core";

/** A prop the TRMNL target accepted but could not express, so ignored. */
export interface MarkupWarning {
  component: string;
  prop: string;
  message: string;
}

type NodeKind = ScreenNode["kind"] | ContainerChildNode["kind"];

const PADDING = [
  "padding",
  "paddingX",
  "paddingY",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
];
const MARGIN = [
  "margin",
  "marginX",
  "marginY",
  "marginTop",
  "marginRight",
  "marginBottom",
  "marginLeft",
];
const ITEM = [
  "flex",
  "grow",
  "shrink",
  "width",
  "height",
  "minWidth",
  "maxWidth",
  "minHeight",
  "maxHeight",
  "position",
  "top",
  "right",
  "bottom",
  "left",
];
const VISUAL = ["background", "borderColor", "borderWidth", "borderRadius"];
const CONTAINER = [...PADDING, ...MARGIN, ...ITEM, ...VISUAL, "gap", "align", "justify"];
const LEAF = [...PADDING, ...MARGIN, ...ITEM, "align"];

/** Props serializeMarkup turns into Framework markup, per host node kind. */
const EXPRESSED: Record<NodeKind, ReadonlySet<string>> = {
  screen: new Set([
    ...PADDING,
    ...VISUAL,
    "gap",
    "align",
    "justify",
    "invert",
    "title",
    "subtitle",
    "titleIcon",
  ]),
  row: new Set(CONTAINER),
  column: new Set(CONTAINER),
  box: new Set(CONTAINER),
  text: new Set([...LEAF, "size", "weight", "textAlign", "color", "maxLines"]),
  image: new Set([...LEAF, "src", "fit"]),
  divider: new Set(LEAF),
  chart: new Set([
    ...LEAF,
    "type",
    "series",
    "data",
    "categories",
    "curve",
    "stacked",
    "labels",
    "legend",
    "xAxis",
    "yAxis",
    "value",
    "min",
    "max",
    "label",
    "donut",
    "timeZone",
    "format",
  ]),
  swatch: new Set([...LEAF, "series", "of", "rounded"]),
};

const COMPONENT_NAMES: Record<NodeKind, string> = {
  screen: "Screen",
  row: "Row",
  column: "Column",
  box: "Box",
  text: "Text",
  image: "Image",
  divider: "Divider",
  chart: "Chart",
  swatch: "ChartSwatch",
};

const REASONS: Record<string, string> = {
  family: "TRMNL picks the font for each text size.",
  lineHeight: "TRMNL sets line height for each text size.",
  letterSpacing: "TRMNL sets letter spacing for each text size.",
  overflow: "TRMNL has no overflow utility (Text can clamp with maxLines).",
  color: "TRMNL dividers draw in the ink their background calls for.",
  thickness: "TRMNL dividers have one thickness.",
  gap: "it has no children to space.",
  justify: "it has no children to distribute.",
};

const SIZE_PROPS = new Set([
  "width",
  "height",
  "minWidth",
  "maxWidth",
  "minHeight",
  "maxHeight",
]);

/** Every prop in the tree that the TRMNL emitter ignores, in tree order. */
export function unsupportedProps(tree: ScreenNode): MarkupWarning[] {
  const warnings: MarkupWarning[] = [];
  visit(tree.kind, tree.props ?? {});
  for (const child of tree.children) {
    visitChild(child);
  }
  return warnings;

  function visitChild(node: ContainerChildNode): void {
    visit(node.kind, node.props ?? {});
    if ("children" in node) {
      for (const child of node.children) {
        visitChild(child);
      }
    }
  }

  function visit(kind: NodeKind, props: HostProps): void {
    const component = COMPONENT_NAMES[kind];
    const bordered =
      props.borderWidth === undefined
        ? props.borderColor !== undefined
        : props.borderWidth !== 0;
    for (const [prop, value] of Object.entries(props)) {
      if (value === undefined) {
        continue;
      }
      if (!EXPRESSED[kind].has(prop)) {
        warn(component, prop, REASONS[prop]);
      } else if (
        SIZE_PROPS.has(prop) &&
        typeof value === "string" &&
        value !== "100%"
      ) {
        warn(
          component,
          `${prop}="${value}"`,
          'TRMNL sizes are pixels or "100%"; other percentages have no Framework class.',
        );
      } else if (prop === "borderWidth" && (value === 2 || value === 4)) {
        warn(
          component,
          `borderWidth={${value}}`,
          "TRMNL borders are 1 px lines.",
        );
      } else if (
        bordered &&
        prop === "borderColor" &&
        (value === "light" || value === "white")
      ) {
        warn(
          component,
          `borderColor="${value}"`,
          "TRMNL outlines are black or dark gray.",
        );
      } else if (
        bordered &&
        prop === "borderRadius" &&
        value !== 8 &&
        props.borderColor !== "light" &&
        props.borderColor !== "white"
      ) {
        warn(
          component,
          typeof value === "number" ? `borderRadius={${value}}` : `borderRadius="${String(value)}"`,
          "TRMNL outlines have 8 px corners.",
        );
      } else if (
        kind === "screen" &&
        prop === "justify" &&
        (value === "space-between" || value === "space-around")
      ) {
        warn(
          component,
          `justify="${value}"`,
          "the Framework layout only justifies start, center, or end; put a Column with grow and this justify inside the Screen.",
        );
      }
    }
  }

  function warn(component: string, prop: string, reason: string | undefined): void {
    warnings.push({
      component,
      prop,
      message: `${component} ${prop} is ignored on TRMNL${reason === undefined ? "." : `: ${reason}`}`,
    });
  }
}
