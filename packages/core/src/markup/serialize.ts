import type {
  ContainerChildNode,
  HostProps,
  ScreenNode,
} from "../host/types.js";
import type { Ink } from "../ink.js";
import { isThickness } from "../thickness.js";

type Direction = "row" | "col";
type InkFamily = "bg" | "text";

const INK_TOKENS = {
  black: "black",
  dark: "30",
  light: "70",
  white: "white",
} as const satisfies Record<Ink, string>;

const TEXT_SIZES = [
  [12, "small"],
  [16, "base"],
  [21, "large"],
  [26, "xlarge"],
  [38, "xxlarge"],
  [58, "xxxlarge"],
  [74, "mega"],
  [96, "giga"],
  [128, "tera"],
  [170, "peta"],
] as const;

const SPACING_SIZES = [
  [0, "0"],
  [2, "0.5"],
  [4, "1"],
  [6, "1.5"],
  [8, "2"],
  [10, "2.5"],
  [12, "3"],
  [14, "3.5"],
  [16, "4"],
  [20, "5"],
  [24, "6"],
  [28, "7"],
  [32, "8"],
  [36, "9"],
  [40, "10"],
  [44, "11"],
  [48, "12"],
  [56, "14"],
  [64, "16"],
  [80, "20"],
  [96, "24"],
  [112, "28"],
  [128, "32"],
  [144, "36"],
  [160, "40"],
  [176, "44"],
  [192, "48"],
  [208, "52"],
  [224, "56"],
  [240, "60"],
  [256, "64"],
  [288, "72"],
  [320, "80"],
  [384, "96"],
] as const;

const NAMED_GAPS = [
  [0, "gap--none"],
  [5, "gap--xsmall"],
  [7, "gap--small"],
  [16, "gap--medium"],
  [20, "gap--large"],
  [30, "gap--xlarge"],
  [40, "gap--xxlarge"],
] as const;

export function serializeMarkup(tree: ScreenNode): string {
  const unwrapped =
    tree.children.length === 1 &&
    (tree.children[0]?.kind === "row" || tree.children[0]?.kind === "column")
      ? tree.children[0]
      : undefined;
  const direction: Direction = unwrapped?.kind === "row" ? "row" : "col";
  const props = tree.props ?? {};
  const classes = [
    "layout",
    `layout--${direction}`,
    ...layoutAlignmentClasses(props, direction),
    ...gapClasses(props),
    ...paddingClasses(props, "Screen"),
    ...backgroundClasses(props, "Screen"),
  ];

  if (screenInvert(props)) {
    classes.push("inverse");
  }

  const children = unwrapped?.children ?? tree.children;
  return serializeContainer("div", classes, children, direction, 0).join("\n");
}

function serializeChild(
  node: ContainerChildNode,
  parentDirection: Direction,
  indent: number,
): string[] {
  switch (node.kind) {
    case "row":
    case "column": {
      const direction: Direction = node.kind === "row" ? "row" : "col";
      const props = node.props ?? {};
      const classes = [
        "flex",
        `flex--${direction}`,
        ...flexAlignmentClasses(props, direction),
        ...gapClasses(props),
        ...flexItemClasses(props),
      ];
      return serializeContainer(
        "div",
        classes,
        node.children,
        direction,
        indent,
      );
    }
    case "box": {
      const props = node.props ?? {};
      const classes = [
        ...paddingClasses(props, "Box"),
        ...backgroundClasses(props, "Box"),
        ...borderClasses(props),
      ];
      return serializeContainer("div", classes, node.children, "col", indent);
    }
    case "text":
      return [serializeText(node.text, node.props ?? {}, indent)];
    case "image":
      return [serializeImage(node.props ?? {}, indent)];
    case "divider":
      return [
        `${spaces(indent)}<div class="${parentDirection === "row" ? "divider--v" : "divider"}"></div>`,
      ];
  }
}

function serializeContainer(
  tag: "div",
  classes: string[],
  children: ContainerChildNode[],
  direction: Direction,
  indent: number,
): string[] {
  const classAttribute =
    classes.length === 0 ? "" : ` class="${classes.join(" ")}"`;
  const opening = `${spaces(indent)}<${tag}${classAttribute}>`;
  if (children.length === 0) {
    return [`${opening}</${tag}>`];
  }

  return [
    opening,
    ...children.flatMap((child) => serializeChild(child, direction, indent + 1)),
    `${spaces(indent)}</${tag}>`,
  ];
}

function serializeText(text: string, props: HostProps, indent: number): string {
  const classes = [textSizeClass(props.size)];
  if (
    props.textAlign === "left" ||
    props.textAlign === "center" ||
    props.textAlign === "right"
  ) {
    classes.push(`text--${props.textAlign}`);
  }
  if (props.color !== undefined) {
    classes.push(inkClass(props.color, "text", "Text color"));
  }
  if (props.weight !== undefined) {
    const weight = numberProp(props, "weight", "Text", false);
    if (weight >= 600) {
      classes.push("text--bold");
    }
  }

  return `${spaces(indent)}<span class="${classes.join(" ")}">${escapeHtml(text)}</span>`;
}

function serializeImage(props: HostProps, indent: number): string {
  const src = props.src;
  if (typeof src !== "string" || src.trim().length === 0) {
    throw new Error("Image src must be a non-empty string.");
  }
  if (
    props.fit !== undefined &&
    props.fit !== "contain" &&
    props.fit !== "cover"
  ) {
    throw new Error("Image fit must be one of contain, cover.");
  }
  const fit = props.fit === "cover" ? "cover" : "contain";
  return `${spaces(indent)}<img class="image image--${fit}" src="${escapeHtml(src)}">`;
}

function layoutAlignmentClasses(
  props: HostProps,
  direction: Direction,
): string[] {
  const classes: string[] = [];
  switch (props.align) {
    case "start":
    case "center":
    case "end":
      classes.push(`layout--align-${props.align}`);
      break;
    case "stretch":
      classes.push(
        direction === "row" ? "layout--stretch-y" : "layout--stretch-x",
      );
      break;
  }
  switch (props.justify) {
    case "start":
    case "center":
    case "end":
      classes.push(`layout--justify-${props.justify}`);
      break;
  }
  return classes;
}

function flexAlignmentClasses(
  props: HostProps,
  direction: Direction,
): string[] {
  const classes: string[] = [];
  switch (props.align) {
    case "start":
      classes.push(direction === "row" ? "flex--top" : "flex--left");
      break;
    case "center":
      classes.push(direction === "row" ? "flex--center-y" : "flex--center-x");
      break;
    case "end":
      classes.push(direction === "row" ? "flex--bottom" : "flex--right");
      break;
    case "stretch":
      classes.push(
        direction === "row" ? "flex--stretch-y" : "flex--stretch-x",
      );
      break;
  }
  switch (props.justify) {
    case "start":
      classes.push(direction === "row" ? "flex--left" : "flex--top");
      break;
    case "center":
      classes.push(direction === "row" ? "flex--center-x" : "flex--center-y");
      break;
    case "end":
      classes.push(direction === "row" ? "flex--right" : "flex--bottom");
      break;
    case "space-between":
      classes.push("flex--between");
      break;
    case "space-around":
      classes.push("flex--around");
      break;
  }
  return classes;
}

function flexItemClasses(props: HostProps): string[] {
  const classes: string[] = [];
  if (
    (typeof props.grow === "number" && props.grow > 0) ||
    (typeof props.flex === "number" && props.flex > 0)
  ) {
    classes.push("grow");
  }
  if (props.shrink === 0) {
    classes.push("shrink-0");
  }
  return classes;
}

function gapClasses(props: HostProps): string[] {
  if (props.gap === undefined) {
    return [];
  }
  const gap = numberProp(props, "gap", "Container", true);
  const named = NAMED_GAPS.find(([pixels]) => pixels === gap);
  if (named !== undefined) {
    return [named[1]];
  }
  if (Number.isInteger(gap) && gap <= 50) {
    return [`gap--[${gap}px]`];
  }
  return [nearestToken(gap, NAMED_GAPS)];
}

function paddingClasses(props: HostProps, owner: string): string[] {
  const properties = [
    ["padding", "p"],
    ["paddingX", "px"],
    ["paddingY", "py"],
    ["paddingTop", "pt"],
    ["paddingRight", "pr"],
    ["paddingBottom", "pb"],
    ["paddingLeft", "pl"],
  ] as const;

  return properties.flatMap(([property, prefix]) => {
    if (props[property] === undefined) {
      return [];
    }
    const value = numberProp(props, property, owner, true);
    return [`${prefix}--${nearestToken(value, SPACING_SIZES)}`];
  });
}

function backgroundClasses(props: HostProps, owner: string): string[] {
  return props.background === undefined
    ? []
    : [inkClass(props.background, "bg", `${owner} background`)];
}

function borderClasses(props: HostProps): string[] {
  const borderWidth =
    props.borderWidth === undefined
      ? props.borderColor === undefined
        ? 0
        : 1
      : props.borderWidth;
  if (borderWidth !== 0 && !isThickness(borderWidth)) {
    throw new Error("Box borderWidth must be one of 0, 1, 2, 4.");
  }
  if (borderWidth === 0) {
    return [];
  }

  const token = inkToken(props.borderColor ?? "black", "Box borderColor");
  return [`border--h-${token}`, `border--v-${token}`];
}

function textSizeClass(value: unknown): string {
  if (value === undefined) {
    return "text--base";
  }
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new Error("Text size must be a finite positive number.");
  }
  return `text--${nearestToken(value, TEXT_SIZES)}`;
}

function inkClass(value: unknown, family: InkFamily, owner: string): string {
  const token = inkToken(value, owner);
  const colorToken = token === "30" || token === "70" ? `gray-${token}` : token;
  return `${family}--${colorToken}`;
}

function inkToken(value: unknown, owner: string): string {
  if (typeof value !== "string" || !Object.hasOwn(INK_TOKENS, value)) {
    throw new Error(`${owner} must be one of black, dark, light, white.`);
  }
  return INK_TOKENS[value as Ink];
}

function numberProp(
  props: HostProps,
  name: string,
  owner: string,
  nonNegative: boolean,
): number {
  const value = props[name];
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    (nonNegative && value < 0)
  ) {
    throw new Error(
      `${owner} ${name} must be a finite${nonNegative ? " non-negative" : ""} number.`,
    );
  }
  return value;
}

function screenInvert(props: HostProps): boolean {
  const value = props.invert;
  if (value === undefined) {
    return false;
  }
  if (typeof value !== "boolean") {
    throw new Error("Screen invert must be a boolean.");
  }
  return value;
}

function nearestToken(
  value: number,
  scale: ReadonlyArray<readonly [number, string]>,
): string {
  let nearest = scale[0];
  for (const entry of scale.slice(1)) {
    if (Math.abs(entry[0] - value) < Math.abs(nearest[0] - value)) {
      nearest = entry;
    }
  }
  return nearest[1];
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function spaces(indent: number): string {
  return "  ".repeat(indent);
}
