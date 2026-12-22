import type {
  ColumnNode,
  ContainerChildNode,
  Gap,
  HostProps,
  Ink,
  RowNode,
  ScreenNode,
  Thickness,
} from "@still-react/core";
import { chartMarkup, Paints, swatchMarkup } from "./chart/index.js";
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

/**
 * Framework utilities are fixed scales, not arbitrary values (Framework 3.4).
 * Padding and margin are p--N = N * 4 px for these steps, with no bracket
 * classes such as p--[24px]. Sizes and insets use the same scale plus half
 * steps below 4. Sizes also have exact bracket classes from 0 to 128 px.
 */
const SCALE_STEP_PX = 4;
const SPACING_SCALE_STEPS: readonly number[] = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 20, 24, 28, 32, 36, 40,
  44, 48, 52, 56, 60, 64, 72, 80, 96,
];
const SIZE_SCALE_STEPS: readonly number[] = [
  0.5, 1.5, 2.5, 3.5, ...SPACING_SCALE_STEPS,
].sort((left, right) => left - right);
const SIZE_BRACKET_MAX_PX = 128;
const GAP_BRACKET_MAX_PX = 50;
const ROUNDED_BRACKET_MAX_PX = 50;

const SIZE_PROPERTIES = [
  ["width", "w--"],
  ["height", "h--"],
  ["minWidth", "w--min-"],
  ["maxWidth", "w--max-"],
  ["minHeight", "h--min-"],
  ["maxHeight", "h--max-"],
] as const;

const INSET_PROPERTIES = ["top", "right", "bottom", "left"] as const;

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

/** Props a lone top-level Row or Column hands to the layout it becomes. */
const LAYOUT_PROPS: ReadonlySet<string> = new Set([
  ...PADDING_PROPERTIES.map(([property]) => property),
  "gap",
  "align",
  "justify",
  "background",
  "borderColor",
  "borderWidth",
  "borderRadius",
]);

/** The chart series paints the markup being serialized uses. */
let paints: Paints | undefined;

export function serializeMarkup(tree: ScreenNode): string {
  paints = new Paints();
  try {
    return serializeScreen(tree, paints);
  } finally {
    paints = undefined;
  }
}

function serializeScreen(tree: ScreenNode, seriesPaints: Paints): string {
  const screenProps = tree.props ?? {};
  const unwrapped = unwrappableChild(tree);
  const direction: Direction = unwrapped?.kind === "row" ? "row" : "col";
  const props =
    unwrapped === undefined
      ? screenProps
      : { ...layoutProps(unwrapped.props ?? {}), ...definedProps(screenProps) };
  const classes = [
    "layout",
    `layout--${direction}`,
    ...layoutAlignmentClasses(props),
    ...gapClasses(props),
    ...paddingClasses(props, "Screen"),
    ...backgroundClasses(props, "Screen"),
    ...borderClasses(props, "Screen"),
    ...borderRadiusClasses(props, "Screen"),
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
  const markup = [
    layoutMarkup,
    ...(titleBarMarkup === undefined ? [] : [titleBarMarkup]),
    ...(seriesPaints.size === 0 ? [] : [seriesPaints.style()]),
  ].join("\n");
  validateFrameworkMarkup(markup);
  return markup;
}

/**
 * A Screen whose only child is a Row or Column emits one layout in that
 * direction instead of a layout holding one flex child. The child's props
 * move onto the layout, so this only happens when the layout can carry all
 * of them without overriding the Screen's.
 */
function unwrappableChild(tree: ScreenNode): RowNode | ColumnNode | undefined {
  const child = tree.children.length === 1 ? tree.children[0] : undefined;
  if (child?.kind !== "row" && child?.kind !== "column") {
    return undefined;
  }
  const screenProps = tree.props ?? {};
  const carried = Object.entries(child.props ?? {}).every(([prop, value]) => {
    if (value === undefined || fillsLayout(prop, value)) {
      return true;
    }
    if (!LAYOUT_PROPS.has(prop)) {
      return false;
    }
    // The layout only justifies start, center, or end.
    if (prop === "justify" && (value === "space-between" || value === "space-around")) {
      return false;
    }
    return screenProps[prop] === undefined || screenProps[prop] === value;
  });
  return carried ? child : undefined;
}

/** Props that ask a lone child to fill the screen, which the layout already does. */
function fillsLayout(prop: string, value: unknown): boolean {
  switch (prop) {
    case "width":
    case "height":
      return value === "100%";
    case "minWidth":
    case "minHeight":
      return value === 0;
    case "grow":
    case "flex":
      return value === true || value === 1;
    case "shrink":
      return true;
    default:
      return false;
  }
}

function layoutProps(props: HostProps): HostProps {
  return Object.fromEntries(
    Object.entries(props).filter(([prop]) => LAYOUT_PROPS.has(prop)),
  );
}

function definedProps(props: HostProps): HostProps {
  return Object.fromEntries(
    Object.entries(props).filter(([, value]) => value !== undefined),
  );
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
        ...paddingClasses(props, owner),
        ...sizeClasses(props, owner),
        ...positionClasses(props, owner),
        ...backgroundClasses(props, owner),
        ...borderClasses(props, owner),
        ...borderRadiusClasses(props, owner),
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
      // A Box stacks its children in normal flow; gap and alignment need a
      // flex container, so a Box that asks for them becomes a flex column.
      const flexBox =
        props.gap !== undefined ||
        props.align !== undefined ||
        props.justify !== undefined;
      const classes = [
        ...(flexBox
          ? ["flex", "flex--col", ...flexAlignmentClasses(props, "col"), ...gapClasses(props)]
          : []),
        ...paddingClasses(props, "Box"),
        ...marginClasses(props, "Box"),
        ...backgroundClasses(props, "Box"),
        ...borderClasses(props, "Box"),
        ...borderRadiusClasses(props, "Box"),
        ...itemClasses(props, "Box"),
      ];
      return serializeContainer("div", classes, node.children, "col", indent);
    }
    case "text":
      return [serializeText(node.text, node.props ?? {}, indent)];
    case "image":
      return [serializeImage(node.props ?? {}, indent)];
    case "chart":
      return [serializeChart(node.props ?? {}, parentDirection, indent)];
    case "swatch":
      return [serializeSwatch(node.props ?? {}, indent)];
    case "divider": {
      const props = node.props ?? {};
      const classes = [
        parentDirection === "row" ? "divider--v" : "divider",
        ...leafClasses(props, "Divider"),
      ];
      return [`${spaces(indent)}<div class="${classes.join(" ")}"></div>`];
    }
  }
}

/** Spacing, flex-item, size, position, and self-alignment for nodes without children. */
function leafClasses(props: HostProps, owner: string): string[] {
  return [
    ...paddingClasses(props, owner),
    ...marginClasses(props, owner),
    ...selfAlignmentClasses(props),
    ...itemClasses(props, owner),
  ];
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
  classes.push(...leafClasses(props, "Text"));
  // TRMNL's runtime clamps any element with data-clamp to that many lines.
  const clamp =
    props.maxLines === undefined
      ? ""
      : ` data-clamp="${positiveIntegerProp(props.maxLines, "Text maxLines")}"`;

  return `${spaces(indent)}<span class="${classes.join(" ")}"${clamp}>${escapeHtml(text)}</span>`;
}

/**
 * A chart Still draws itself (see chart/index.ts). Its pixel width and height
 * size it with inline styles, so they may be any number. Without a height the
 * chart fills the space it is given, so it grows by default.
 */
function serializeChart(props: HostProps, parentDirection: Direction, indent: number): string {
  if (paints === undefined) {
    throw new Error("A Chart can only be serialized inside serializeMarkup.");
  }
  const { width, height, ...layout } = props;
  const sized = props.flex !== undefined || props.grow !== undefined;
  const fill =
    height === undefined && !sized
      ? { flex: true, minHeight: 0, minWidth: 0 }
      : parentDirection === "row" && !sized && width === undefined
        ? { flex: true, minWidth: 0 }
        : {};
  const percent = (value: unknown, name: "width" | "height") => (value === "100%" ? { [name]: "100%" } : {});
  const classes = leafClasses({ ...fill, ...layout, ...percent(width, "width"), ...percent(height, "height") }, "Chart");
  return chartMarkup(props, classes, spaces(indent), paints);
}

/** A legend swatch, 56 × 6 px with round ends unless sized otherwise, as in TRMNL's chart examples. */
function serializeSwatch(props: HostProps, indent: number): string {
  if (paints === undefined) {
    throw new Error("A ChartSwatch can only be serialized inside serializeMarkup.");
  }
  const { series: _series, of: _of, rounded: _rounded, ...layout } = props;
  const classes = leafClasses({ width: 56, height: 6, ...layout }, "ChartSwatch");
  return swatchMarkup(props, classes, spaces(indent), paints);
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
  const classes = ["image", `image--${fit}`, ...leafClasses(props, "Image")];
  return `${spaces(indent)}<img class="${classes.join(" ")}" src="${escapeHtml(src)}">`;
}

/**
 * Unset align, justify, and gap behave as in CSS flexbox: children stretch
 * across, pack at the start, and touch. The Framework's own defaults center
 * children both ways and space them 10 px apart, so every container states
 * all three.
 */
function layoutAlignmentClasses(props: HostProps): string[] {
  const classes: string[] = [];
  switch (props.align ?? "stretch") {
    case "start":
    case "center":
    case "end":
      classes.push(`layout--align-${props.align}`);
      break;
    case "stretch":
      // Sets only align-self, so children keep their grow and shrink.
      classes.push("layout--stretch-cross");
      break;
  }
  switch (props.justify) {
    case "center":
    case "end":
      classes.push(`layout--justify-${props.justify}`);
      break;
    default:
      // space-between and space-around are reported as unsupported.
      classes.push("layout--justify-start");
      break;
  }
  return classes;
}

function flexAlignmentClasses(
  props: HostProps,
  direction: Direction,
): string[] {
  const row = direction === "row";
  const align = props.align ?? "stretch";
  const classes: string[] = [];
  switch (align) {
    case "start":
      classes.push(row ? "flex--top" : "flex--left");
      break;
    case "center":
      classes.push(row ? "flex--center-y" : "flex--center-x");
      break;
    case "end":
      classes.push(row ? "flex--bottom" : "flex--right");
      break;
    case "stretch":
      classes.push(row ? "flex--stretch-y" : "flex--stretch-x");
      break;
  }
  // flex--stretch-y also centers a row's children along it and wins over
  // flex--left and flex--right. The content-start and content-end classes
  // come after it in the Framework CSS and pack a one-line row the same way.
  const stretchedRow = row && align === "stretch";
  switch (props.justify ?? "start") {
    case "start":
      classes.push(
        row ? (stretchedRow ? "flex--content-start" : "flex--left") : "flex--top",
      );
      break;
    case "center":
      classes.push(row ? "flex--center-x" : "flex--center-y");
      break;
    case "end":
      classes.push(
        row ? (stretchedRow ? "flex--content-end" : "flex--right") : "flex--bottom",
      );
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
  const flex = flexFlag(props, "flex") === true;
  if (flexFlag(props, "grow") === true || flex) {
    classes.push("grow");
  }
  // flex grows from zero like CSS flex: 1, so siblings split the space
  // evenly; grow starts from the content's own size.
  if (flex) {
    classes.push("basis--0");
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
    return ["gap--none"];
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
    gap <= GAP_BRACKET_MAX_PX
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
      return [
        scaleClass(
          `${prefix}--`,
          value,
          SPACING_SCALE_STEPS,
          `${owner} ${property}`,
          'padding and margin come in 4 px steps. Use VALUES, or a named gap such as "small".',
        ),
      ];
    }
    throw new Error(
      `${owner} ${property} must be a named Framework gap or a finite non-negative integer pixel number.`,
    );
  });
}

/**
 * An exact Framework class for a pixel value on a 4 px scale, or an error
 * naming the nearest values that have one. Never snaps.
 */
function scaleClass(
  prefix: string,
  value: number,
  steps: readonly number[],
  owner: string,
  advice: string,
): string {
  const step = value / SCALE_STEP_PX;
  if (steps.includes(step)) {
    return `${prefix}${step}`;
  }
  throw offScaleError(
    owner,
    value,
    steps.map((candidate) => candidate * SCALE_STEP_PX),
    advice,
  );
}

function offScaleError(
  owner: string,
  value: number,
  allowedPx: readonly number[],
  advice: string,
): Error {
  const lower = allowedPx.filter((px) => px < value).at(-1);
  const upper = allowedPx.find((px) => px > value);
  const values = [lower, upper]
    .filter((px): px is number => px !== undefined)
    .join(" or ");
  return new Error(
    `${owner} ${value} has no TRMNL Framework class; ${advice.replace("VALUES", values)}`,
  );
}

function sizeClasses(props: HostProps, owner: string): string[] {
  return SIZE_PROPERTIES.flatMap(([property, prefix]) => {
    const value = props[property];
    if (value === undefined) {
      return [];
    }
    if (value === "100%") {
      return [`${prefix}full`];
    }
    if (typeof value === "string" && /^\d+(\.\d+)?%$/u.test(value)) {
      // No Framework class means "percent of the parent" except 100%; the
      // warning pass reports it.
      return [];
    }
    if (!isNonNegativeInteger(value)) {
      throw new Error(
        `${owner} ${property} must be a finite non-negative integer pixel number or a percentage.`,
      );
    }
    if (value <= SIZE_BRACKET_MAX_PX) {
      return [`${prefix}[${value}px]`];
    }
    return [
      scaleClass(
        prefix,
        value,
        SIZE_SCALE_STEPS,
        `${owner} ${property}`,
        `sizes are exact up to ${SIZE_BRACKET_MAX_PX} px and on a scale above that. Use VALUES, or "100%".`,
      ),
    ];
  });
}

function positionClasses(props: HostProps, owner: string): string[] {
  const classes: string[] = [];
  if (props.position !== undefined) {
    if (props.position !== "relative" && props.position !== "absolute") {
      throw new Error(`${owner} position must be one of relative, absolute.`);
    }
    classes.push(props.position);
  }
  for (const property of INSET_PROPERTIES) {
    const value = props[property];
    if (value === undefined) {
      continue;
    }
    if (!isNonNegativeInteger(value)) {
      throw new Error(
        `${owner} ${property} must be a finite non-negative integer pixel number.`,
      );
    }
    classes.push(
      scaleClass(
        `${property}--`,
        value,
        SIZE_SCALE_STEPS,
        `${owner} ${property}`,
        "offsets come in 2 px steps up to 14 px, then 4 px steps. Use VALUES.",
      ),
    );
  }
  return classes;
}

/** align on a node without children positions the node itself. */
function selfAlignmentClasses(props: HostProps): string[] {
  switch (props.align) {
    case "start":
    case "center":
    case "end":
    case "stretch":
      return [`self--${props.align}`];
    default:
      return [];
  }
}

/** The classes every child node accepts, after its own. */
function itemClasses(props: HostProps, owner: string): string[] {
  return [
    ...flexItemClasses(props),
    ...sizeClasses(props, owner),
    ...positionClasses(props, owner),
  ];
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

/**
 * The Framework's only four-sided border is outline, with 8 px corners:
 * dotted on 1-bit screens and solid on 2- and 4-bit ones. Its border--h and
 * border--v classes draw just the bottom and left edges. A rounded class
 * beside it no longer sets the corners, but still clips the content.
 */
function borderClasses(props: HostProps, owner: string): string[] {
  const borderWidth =
    props.borderWidth === undefined
      ? props.borderColor === undefined
        ? 0
        : 1
      : props.borderWidth;
  if (borderWidth !== 0 && !isThickness(borderWidth)) {
    throw new Error(`${owner} borderWidth must be one of 0, 1, 2, 4.`);
  }
  if (borderWidth === 0) {
    return [];
  }

  switch (inkToken(props.borderColor ?? "black", `${owner} borderColor`)) {
    case INK_TOKENS.black:
      return ["outline"];
    case INK_TOKENS.dark:
      return ["outline", "outline--muted"];
    default:
      // Outlines come in black and gray; the warning pass reports the rest.
      return [];
  }
}

function borderRadiusClasses(props: HostProps, owner: string): string[] {
  if (props.borderRadius === undefined) {
    return [];
  }
  const value = props.borderRadius;
  if (isNamedRounded(value)) {
    return [`rounded--${value}`];
  }
  if (isNonNegativeInteger(value)) {
    if (value > ROUNDED_BRACKET_MAX_PX) {
      throw new Error(
        `${owner} borderRadius ${value} has no TRMNL Framework class; pixel radii go up to ${ROUNDED_BRACKET_MAX_PX}. Use ${ROUNDED_BRACKET_MAX_PX} or "full".`,
      );
    }
    return [`rounded--[${value}px]`];
  }
  throw new Error(
    `${owner} borderRadius must be one of none, xsmall, small, base, medium, large, xlarge, xxlarge, full, or a finite non-negative integer pixel number.`,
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
    throw new Error(
      `Text size ${value} has no TRMNL Framework class; TRMNL sets type in named sizes tuned to its fonts. Use one of ${TEXT_SIZE_TOKENS.join(", ")}.`,
    );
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

// TRMNL parses markup as Liquid, so braces in content are escaped too.
function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
    .replaceAll("{", "&#123;")
    .replaceAll("}", "&#125;")
    .replace(
      /[^\x00-\x7f]/gu,
      (character) => `&#${character.codePointAt(0)};`,
    );
}

function spaces(indent: number): string {
  return "  ".repeat(indent);
}
