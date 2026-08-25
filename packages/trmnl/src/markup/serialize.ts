import type {
  ContainerChildNode,
  Gap,
  HostProps,
  Ink,
  ScreenNode,
  Thickness,
} from "@still-react/core";
import { validateFrameworkMarkup } from "./validate.js";

type Direction = "row" | "col";
type InkFamily = "bg" | "text";

const INK_TOKENS = {
  black: "black",
  dark: "30",
  light: "70",
  white: "white",
} as const satisfies Record<Ink, string>;

const TEXT_SIZE_TOKENS = [
  "small",
  "base",
  "large",
  "xlarge",
  "xxlarge",
  "xxxlarge",
  "mega",
  "giga",
  "tera",
  "peta",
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

const NAMED_ROUNDED_TOKENS = [
  "none",
  "xsmall",
  "small",
  "base",
  "medium",
  "large",
  "xlarge",
  "xxlarge",
  "full",
] as const;

const NUMERIC_FONT_WEIGHTS = [
  100, 200, 300, 400, 500, 600, 700, 800, 900,
] as const;

const PADDING_PROPERTIES = [
  ["padding", "p"],
  ["paddingX", "px"],
  ["paddingY", "py"],
  ["paddingTop", "pt"],
  ["paddingRight", "pr"],
  ["paddingBottom", "pb"],
  ["paddingLeft", "pl"],
] as const;

const MARGIN_PROPERTIES = [
  ["margin", "m"],
  ["marginX", "mx"],
  ["marginY", "my"],
  ["marginTop", "mt"],
  ["marginRight", "mr"],
  ["marginBottom", "mb"],
  ["marginLeft", "ml"],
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
  const layoutMarkup = serializeContainer(
    "div",
    classes,
    children,
    direction,
    0,
  ).join("\n");
  const titleBarMarkup = serializeTitleBar(props);
  const markup =
    titleBarMarkup === undefined
      ? layoutMarkup
      : `${layoutMarkup}\n${titleBarMarkup}`;
  validateFrameworkMarkup(markup);
  return markup;
}

function serializeTitleBar(props: HostProps): string | undefined {
  const title = screenStringProp(props, "title");
  const subtitle = screenStringProp(props, "subtitle");
  const titleIcon = screenStringProp(props, "titleIcon");

  if (
    title === undefined &&
    subtitle === undefined &&
    titleIcon === undefined
  ) {
    return undefined;
  }

  return [
    '<div class="title_bar">',
    ...(titleIcon === undefined
      ? []
      : [
          `  <img class="image image--adaptive" src="${escapeHtml(titleIcon)}">`,
        ]),
    ...(title === undefined
      ? []
      : [`  <span class="title">${escapeHtml(title)}</span>`]),
    ...(subtitle === undefined
      ? []
      : [`  <span class="instance">${escapeHtml(subtitle)}</span>`]),
    "</div>",
  ].join("\n");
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
      const owner = node.kind === "row" ? "Row" : "Column";
      const props = node.props ?? {};
      const classes = [
        "flex",
        `flex--${direction}`,
        ...flexAlignmentClasses(props, direction),
        ...gapClasses(props),
        ...flexItemClasses(props),
        ...marginClasses(props, owner),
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
        ...marginClasses(props, "Box"),
        ...backgroundClasses(props, "Box"),
        ...borderClasses(props),
        ...borderRadiusClasses(props),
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
  const weightClass = textWeightClass(props.weight);
  if (weightClass !== undefined) {
    classes.push(weightClass);
  }
  if (props.maxLines !== undefined) {
    positiveIntegerProp(props.maxLines, "Text maxLines");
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
  if (flexFlag(props, "grow") === true || flexFlag(props, "flex") === true) {
    classes.push("grow");
  }
  if (flexFlag(props, "shrink") === false) {
    classes.push("shrink-0");
  }
  return classes;
}

function flexFlag(props: HostProps, name: "grow" | "flex" | "shrink"): boolean | undefined {
  const value = props[name];
  if (value === undefined) {
    return undefined;
  }
  if (value === true || value === 1) {
    return true;
  }
  if (value === false || value === 0) {
    return false;
  }
  throw new Error(`Container ${name} must be a boolean, 0, or 1.`);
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
  return spacingClasses(props, owner, PADDING_PROPERTIES);
}

function marginClasses(props: HostProps, owner: string): string[] {
  return spacingClasses(props, owner, MARGIN_PROPERTIES);
}

function spacingClasses(
  props: HostProps,
  owner: string,
  properties: readonly (readonly [string, string])[],
): string[] {
  return properties.flatMap(([property, prefix]) => {
    if (props[property] === undefined) {
      return [];
    }
    const value = props[property];
    if (isNamedGap(value)) {
      return [`${prefix}--${NAMED_GAP_SIZE_TOKENS[value]}`];
    }
    if (isNonNegativeInteger(value)) {
      return [`${prefix}--[${value}px]`];
    }
    throw new Error(
      `${owner} ${property} must be a named Framework gap or a finite non-negative integer pixel number.`,
    );
  });
}

function isNamedGap(value: unknown): value is Exclude<Gap, number> {
  return (
    typeof value === "string" &&
    Object.hasOwn(NAMED_GAP_SIZE_TOKENS, value)
  );
}

function isNamedTextSize(
  value: unknown,
): value is (typeof TEXT_SIZE_TOKENS)[number] {
  return (
    typeof value === "string" &&
    (TEXT_SIZE_TOKENS as readonly string[]).includes(value)
  );
}

function isNamedRounded(
  value: unknown,
): value is (typeof NAMED_ROUNDED_TOKENS)[number] {
  return (
    typeof value === "string" &&
    (NAMED_ROUNDED_TOKENS as readonly string[]).includes(value)
  );
}

function isNonNegativeInteger(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    Number.isInteger(value) &&
    value >= 0
  );
}

function isThickness(value: unknown): value is Thickness {
  return value === 1 || value === 2 || value === 4;
}

function isNumericFontWeight(
  value: unknown,
): value is (typeof NUMERIC_FONT_WEIGHTS)[number] {
  return (
    typeof value === "number" &&
    (NUMERIC_FONT_WEIGHTS as readonly number[]).includes(value)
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

function borderRadiusClasses(props: HostProps): string[] {
  if (props.borderRadius === undefined) {
    return [];
  }
  const value = props.borderRadius;
  if (isNamedRounded(value)) {
    return [`rounded--${value}`];
  }
  if (isNonNegativeInteger(value)) {
    return [`rounded--[${value}px]`];
  }
  throw new Error(
    "Box borderRadius must be one of none, xsmall, small, base, medium, large, xlarge, xxlarge, full, or a finite non-negative integer pixel number.",
  );
}

function textSizeClass(value: unknown): string {
  if (value === undefined) {
    return "text--base";
  }
  if (isNamedTextSize(value)) {
    return `text--${value}`;
  }
  if (isNonNegativeInteger(value)) {
    return `text--[${value}px]`;
  }
  throw new Error(
    "Text size must be one of small, base, large, xlarge, xxlarge, xxxlarge, mega, giga, tera, peta, or a finite non-negative integer pixel number.",
  );
}

function textWeightClass(value: unknown): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (value === "bold" || (isNumericFontWeight(value) && value >= 600)) {
    return "text--bold";
  }
  if (value === "regular" || (isNumericFontWeight(value) && value <= 500)) {
    return undefined;
  }
  throw new Error(
    "Text weight must be one of regular, bold, 100, 200, 300, 400, 500, 600, 700, 800, 900.",
  );
}

function positiveIntegerProp(value: unknown, owner: string): number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    !Number.isInteger(value) ||
    value < 1
  ) {
    throw new Error(`${owner} must be a finite positive integer.`);
  }
  return value;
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

function screenStringProp(
  props: HostProps,
  name: "title" | "subtitle" | "titleIcon",
): string | undefined {
  const value = props[name];
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "string") {
    throw new Error(`Screen ${name} must be a string.`);
  }
  return value;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
    .replace(
      /[^\x00-\x7f]/gu,
      (character) => `&#${character.codePointAt(0)};`,
    );
}

function spaces(indent: number): string {
  return "  ".repeat(indent);
}
