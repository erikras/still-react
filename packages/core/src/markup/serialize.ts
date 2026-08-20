import type {
  ContainerChildNode,
  HostProps,
  ScreenNode,
} from "../host/types.js";
import type { Gap } from "../gap.js";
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

const SIZE_TOKENS = [
  [0, "0"],
  [0.5, "0.5"],
  [1, "1"],
  [1.5, "1.5"],
  [2, "2"],
  [2.5, "2.5"],
  [3, "3"],
  [3.5, "3.5"],
  [4, "4"],
  [5, "5"],
  [6, "6"],
  [7, "7"],
  [8, "8"],
  [9, "9"],
  [10, "10"],
  [11, "11"],
  [12, "12"],
  [14, "14"],
  [16, "16"],
  [20, "20"],
  [24, "24"],
  [28, "28"],
  [32, "32"],
  [36, "36"],
  [40, "40"],
  [44, "44"],
  [48, "48"],
  [52, "52"],
  [56, "56"],
  [60, "60"],
  [64, "64"],
  [72, "72"],
  [80, "80"],
  [96, "96"],
] as const;

const NAMED_GAP_SIZE_TOKENS = {
  none: "0",
  xsmall: "1",
  small: "2",
  base: "3",
  medium: "4",
  large: "5",
  xlarge: "8",
  xxlarge: "10",
} as const satisfies Record<Exclude<Gap, number>, string>;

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
  const gap = props.gap;
  if (isNamedGap(gap)) {
    return [`gap--${gap}`];
  }
  if (
    typeof gap === "number" &&
    Number.isFinite(gap) &&
    Number.isInteger(gap) &&
    gap >= 0 &&
    gap <= 50
  ) {
    return [`gap--[${gap}px]`];
  }
  throw new Error(
    "Container gap must be one of none, xsmall, small, base, medium, large, xlarge, xxlarge, or an integer from 0 to 50 pixels.",
  );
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
    const value = props[property];
    let token: string;
    if (isNamedGap(value)) {
      token = NAMED_GAP_SIZE_TOKENS[value];
    } else if (typeof value === "number" && Number.isFinite(value)) {
      token = nearestToken(value, SIZE_TOKENS);
    } else {
      throw new Error(
        `${owner} ${property} must be a named Framework gap or a finite Size token number.`,
      );
    }
    return [`${prefix}--${token}`];
  });
}

function isNamedGap(value: unknown): value is Exclude<Gap, number> {
  return (
    typeof value === "string" &&
    Object.hasOwn(NAMED_GAP_SIZE_TOKENS, value)
  );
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
  if (
    typeof value === "string" &&
    TEXT_SIZES.some(([, token]) => token === value)
  ) {
    return `text--${value}`;
  }
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new Error(
      "Text size must be one of small, base, large, xlarge, xxlarge, xxxlarge, mega, giga, tera, peta, or a finite positive pixel number.",
    );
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
