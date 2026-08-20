import { BUNDLED_FONT_FAMILY } from "../font.js";
import type { Ink } from "../ink.js";
import type { HostProps } from "../host/types.js";
import { imagePropsFromHostProps } from "../image/props.js";
import type { EmbeddedImageAssets } from "../image/types.js";
import type {
  LaidOutContainerNode,
  LaidOutDividerNode,
  LaidOutHostNode,
  LaidOutImageNode,
  LaidOutScreenNode,
  LaidOutTextNode,
  LayoutRect,
} from "../layout/types.js";
import type { FontWeight, TextAlign } from "../text/types.js";
import { isThickness, type Thickness } from "../thickness.js";
import type { SvgFontFace, SvgRenderOptions } from "./types.js";

type SerializationContext = {
  clipDefinitions: string[];
  defaultScreenBackground: string;
  imageAssets: EmbeddedImageAssets;
  invert: boolean;
  usesImageGrayscaleFilter: boolean;
  nextClipId: number;
};

const IMAGE_GRAYSCALE_FILTER_ID = "image-grayscale";

type ResolvedContainerVisuals = {
  background?: string;
  borderColor: string;
  borderWidth: 0 | Thickness;
  borderRadius: number;
  overflow: "visible" | "hidden";
};

const FONT_WEIGHTS: readonly FontWeight[] = [
  100, 200, 300, 400, 500, 600, 700, 800, 900,
];

const INK_HEX: Record<Ink, string> = {
  black: "#000000",
  dark: "#555555",
  light: "#aaaaaa",
  white: "#ffffff",
};

/** Serializes a fully laid-out host tree without performing any layout in SVG. */
export function serializeSvg(
  root: LaidOutScreenNode,
  fontFaces: readonly SvgFontFace[],
  options: SvgRenderOptions = {},
  imageAssets: EmbeddedImageAssets = new Map(),
): string {
  assertLayoutRect(root.layout, "screen");
  const invert = screenInvertProp(root.props);
  const deviceBackground = options.device?.background ?? 255;
  const context: SerializationContext = {
    clipDefinitions: [],
    defaultScreenBackground: grayscaleColor(
      invert ? 255 - deviceBackground : deviceBackground,
    ),
    imageAssets,
    invert,
    usesImageGrayscaleFilter: false,
    nextClipId: 1,
  };
  const scene = serializeContainer(root, context, 1);
  const definitions = serializeDefinitions(
    fontFaces,
    context.clipDefinitions,
    context.usesImageGrayscaleFilter,
  );
  const debug = options.debug ? serializeDebugBounds(root) : [];

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${formatNumber(root.layout.width)}" height="${formatNumber(root.layout.height)}" viewBox="0 0 ${formatNumber(root.layout.width)} ${formatNumber(root.layout.height)}">`,
    ...definitions,
    ...scene,
    ...debug,
    "</svg>",
  ].join("\n");
}

function serializeDefinitions(
  fontFaces: readonly SvgFontFace[],
  clipDefinitions: readonly string[],
  includeImageGrayscaleFilter: boolean,
): string[] {
  if (
    fontFaces.length === 0 &&
    clipDefinitions.length === 0 &&
    !includeImageGrayscaleFilter
  ) {
    return [];
  }

  const definitions = ["  <defs>"];
  if (fontFaces.length > 0) {
    const rules = fontFaces.map((face) => {
      if (!face.dataUri.startsWith("data:")) {
        throw new Error("SVG font sources must be embedded data URIs.");
      }
      const fontFormat = face.dataUri.startsWith("data:font/otf")
        ? "opentype"
        : "truetype";
      return `@font-face{font-family:${cssString(face.family)};src:url(${cssString(face.dataUri)}) format(${cssString(fontFormat)});font-style:normal;font-weight:${formatNumber(face.weight)};}`;
    });
    definitions.push(`    <style>${escapeXmlText(rules.join(""))}</style>`);
  }
  if (includeImageGrayscaleFilter) {
    definitions.push(
      `    <filter id="${IMAGE_GRAYSCALE_FILTER_ID}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0.2126 0.7152 0.0722 0 0 0.2126 0.7152 0.0722 0 0 0.2126 0.7152 0.0722 0 0 0 0 0 1 0"/></filter>`,
    );
  }
  definitions.push(...clipDefinitions, "  </defs>");
  return definitions;
}

function serializeNode(
  node: Exclude<LaidOutHostNode, LaidOutScreenNode>,
  context: SerializationContext,
  indent: number,
): string[] {
  assertLayoutRect(node.layout, node.kind);
  switch (node.kind) {
    case "box":
    case "row":
    case "column":
      return serializeContainer(node, context, indent);
    case "text":
      return serializeText(node, context, indent);
    case "image":
      return serializeImage(node, context, indent);
    case "divider":
      return serializeDivider(node, context, indent);
  }
}

function serializeImage(
  node: LaidOutImageNode,
  context: SerializationContext,
  indent: number,
): string[] {
  const { src, fit } = imagePropsFromHostProps(node.props);
  const asset = context.imageAssets.get(src);
  if (asset === undefined) {
    throw new Error(
      `No embedded image asset was loaded for ${JSON.stringify(src)}.`,
    );
  }
  const expectedPrefix = `data:${asset.mimeType};base64,`;
  if (!asset.dataUri.startsWith(expectedPrefix)) {
    throw new Error(
      `Embedded image asset for ${JSON.stringify(src)} is invalid.`,
    );
  }
  if (node.layout.width === 0 || node.layout.height === 0) {
    return [];
  }

  const clipId = `clip-${context.nextClipId++}`;
  context.clipDefinitions.push(
    `    <clipPath id="${clipId}" clipPathUnits="userSpaceOnUse"><rect ${rectGeometry(node.layout, 0)}/></clipPath>`,
  );
  context.usesImageGrayscaleFilter = true;
  const preserveAspectRatio =
    fit === "contain" ? "xMidYMid meet" : "xMidYMid slice";
  return [
    `${spaces(indent)}<image ${rectGeometry(node.layout, 0)} href="${escapeXmlAttribute(asset.dataUri)}" preserveAspectRatio="${preserveAspectRatio}" clip-path="url(#${clipId})" filter="url(#${IMAGE_GRAYSCALE_FILTER_ID})"/>`,
  ];
}

function serializeContainer(
  node: LaidOutContainerNode,
  context: SerializationContext,
  indent: number,
): string[] {
  assertLayoutRect(node.layout, node.kind);
  const visuals = resolveContainerVisuals(
    node.props,
    node.kind === "screen",
    context,
  );
  const lines = serializeContainerBackground(node.layout, visuals, indent);
  const clipId =
    visuals.overflow === "hidden"
      ? `clip-${context.nextClipId++}`
      : undefined;
  if (clipId !== undefined) {
    context.clipDefinitions.push(
      `    <clipPath id="${clipId}" clipPathUnits="userSpaceOnUse"><rect ${rectGeometry(node.layout, visuals.borderRadius)}/></clipPath>`,
    );
  }
  const children = node.children.flatMap((child) =>
    serializeNode(child, context, indent + (clipId === undefined ? 0 : 1)),
  );

  if (clipId !== undefined) {
    lines.push(
      `${spaces(indent)}<g clip-path="url(#${clipId})">`,
      ...children,
      `${spaces(indent)}</g>`,
    );
  } else {
    lines.push(...children);
  }

  lines.push(...serializeContainerBorder(node.layout, visuals, indent));

  return lines;
}

function serializeContainerBackground(
  layout: LayoutRect,
  visuals: ResolvedContainerVisuals,
  indent: number,
): string[] {
  return visuals.background !== undefined &&
    layout.width > 0 &&
    layout.height > 0
    ? [
        `${spaces(indent)}<rect ${rectGeometry(layout, visuals.borderRadius)} fill="${escapeXmlAttribute(visuals.background)}"/>`,
      ]
    : [];
}

function serializeContainerBorder(
  layout: LayoutRect,
  visuals: ResolvedContainerVisuals,
  indent: number,
): string[] {
  if (visuals.borderWidth <= 0 || layout.width <= 0 || layout.height <= 0) {
    return [];
  }

  const strokeWidth = Math.min(
    visuals.borderWidth,
    layout.width,
    layout.height,
  );
  const inset = strokeWidth / 2;
  const borderRect: LayoutRect = {
    x: layout.x + inset,
    y: layout.y + inset,
    width: Math.max(0, layout.width - strokeWidth),
    height: Math.max(0, layout.height - strokeWidth),
  };
  const borderRadius = Math.max(0, visuals.borderRadius - inset);
  return [
    `${spaces(indent)}<rect ${rectGeometry(borderRect, borderRadius)} fill="none" stroke="${escapeXmlAttribute(visuals.borderColor)}" stroke-width="${formatNumber(strokeWidth)}"/>`,
  ];
}

function serializeText(
  node: LaidOutTextNode,
  context: SerializationContext,
  indent: number,
): string[] {
  const props = node.props ?? {};
  const color = inkProp(props, "color", "black", "Text", context);
  if (node.measurement.lines.length === 0) {
    return [];
  }

  const family = stringProp(props, "family", BUNDLED_FONT_FAMILY, "Text");
  const size = numberProp(props, "size", 16, "Text", true);
  const weight = fontWeightProp(props);
  const letterSpacing = numberProp(
    props,
    "letterSpacing",
    0,
    "Text",
    false,
  );
  const textAlign = enumProp(
    props,
    "textAlign",
    ["left", "center", "right"] as const,
    "left",
    "Text",
  ) as TextAlign;
  const lineHeight = node.measurement.height / node.measurement.lines.length;
  const x =
    textAlign === "left"
      ? node.layout.x
      : textAlign === "center"
        ? node.layout.x + node.layout.width / 2
        : node.layout.x + node.layout.width;
  const anchor =
    textAlign === "left" ? "start" : textAlign === "center" ? "middle" : "end";

  return node.measurement.lines.map((line, index) => {
    const y = node.layout.y + node.measurement.baseline + index * lineHeight;
    const letterSpacingAttribute =
      letterSpacing === 0
        ? ""
        : ` letter-spacing="${formatNumber(letterSpacing)}"`;
    return `${spaces(indent)}<text x="${formatNumber(x)}" y="${formatNumber(y)}" text-anchor="${anchor}" font-family="${escapeXmlAttribute(family)}" font-size="${formatNumber(size)}" font-weight="${formatNumber(weight)}" fill="${escapeXmlAttribute(color)}"${letterSpacingAttribute} xml:space="preserve">${escapeXmlText(line.text)}</text>`;
  });
}

function serializeDivider(
  node: LaidOutDividerNode,
  context: SerializationContext,
  indent: number,
): string[] {
  const props = node.props ?? {};
  const color = inkProp(props, "color", "black", "Divider", context);
  const thickness = props.thickness === undefined ? 1 : props.thickness;
  if (!isThickness(thickness)) {
    throw new Error("Divider thickness must be one of 1, 2, 4.");
  }
  if (node.layout.width <= 0) {
    return [];
  }
  const y = node.layout.y + node.layout.height / 2;
  return [
    `${spaces(indent)}<line x1="${formatNumber(node.layout.x)}" y1="${formatNumber(y)}" x2="${formatNumber(node.layout.x + node.layout.width)}" y2="${formatNumber(y)}" stroke="${escapeXmlAttribute(color)}" stroke-width="${formatNumber(thickness)}"/>`,
  ];
}

function resolveContainerVisuals(
  props: HostProps | undefined,
  isScreen: boolean,
  context: SerializationContext,
): ResolvedContainerVisuals {
  const values = props ?? {};
  const background =
    values.background === undefined
      ? isScreen
        ? context.defaultScreenBackground
        : undefined
      : inkProp(values, "background", "white", "Container", context);
  const borderWidth =
    values.borderWidth === undefined
      ? values.borderColor === undefined
        ? 0
        : 1
      : values.borderWidth;
  if (borderWidth !== 0 && !isThickness(borderWidth)) {
    throw new Error("Container borderWidth must be one of 0, 1, 2, 4.");
  }
  const borderRadius = numberProp(
    values,
    "borderRadius",
    0,
    "Container",
    false,
  );
  if (borderRadius < 0) {
    throw new Error("Container borderRadius must be non-negative.");
  }

  return {
    background,
    borderColor: inkProp(
      values,
      "borderColor",
      "black",
      "Container",
      context,
    ),
    borderWidth,
    borderRadius,
    overflow: enumProp(
      values,
      "overflow",
      ["visible", "hidden"] as const,
      "visible",
      "Container",
    ),
  };
}

function grayscaleColor(luminance: number): string {
  const channel = Math.round(luminance).toString(16).padStart(2, "0");
  return `#${channel}${channel}${channel}`;
}

function serializeDebugBounds(root: LaidOutScreenNode): string[] {
  const lines = [
    '  <g id="debug-bounds" fill="none" stroke="#ff00ff" stroke-width="1" stroke-dasharray="4 2" pointer-events="none">',
  ];
  visitDebugNode(root, lines);
  lines.push("  </g>");
  return lines;
}

function visitDebugNode(node: LaidOutHostNode, lines: string[]): void {
  lines.push(
    `    <rect data-debug-kind="${node.kind}" ${rectGeometry(node.layout, 0)}/>`,
  );
  if (
    node.kind === "screen" ||
    node.kind === "box" ||
    node.kind === "row" ||
    node.kind === "column"
  ) {
    for (const child of node.children) {
      visitDebugNode(child, lines);
    }
  }
}

function rectGeometry(layout: LayoutRect, radius: number): string {
  const rounded = radius > 0 ? ` rx="${formatNumber(radius)}"` : "";
  return `x="${formatNumber(layout.x)}" y="${formatNumber(layout.y)}" width="${formatNumber(layout.width)}" height="${formatNumber(layout.height)}"${rounded}`;
}

function assertLayoutRect(layout: LayoutRect, kind: string): void {
  for (const [name, value] of Object.entries(layout)) {
    if (
      !Number.isFinite(value) ||
      ((name === "width" || name === "height") && value < 0)
    ) {
      throw new Error(
        `Cannot serialize ${kind} with invalid layout ${name} ${String(value)}.`,
      );
    }
  }
}

function inkProp(
  props: HostProps,
  name: string,
  fallback: Ink,
  owner: string,
  context: SerializationContext,
): string {
  const value = props[name] === undefined ? fallback : props[name];
  if (typeof value !== "string" || !Object.hasOwn(INK_HEX, value)) {
    throw new Error(
      `${owner} ${name} must be one of black, dark, light, white.`,
    );
  }
  const ink = value as Ink;
  return INK_HEX[context.invert ? invertInk(ink) : ink];
}

function invertInk(ink: Ink): Ink {
  switch (ink) {
    case "black":
      return "white";
    case "dark":
      return "light";
    case "light":
      return "dark";
    case "white":
      return "black";
  }
}

function screenInvertProp(props: HostProps | undefined): boolean {
  const value = props?.invert;
  if (value === undefined) {
    return false;
  }
  if (typeof value !== "boolean") {
    throw new Error("Screen invert must be a boolean.");
  }
  return value;
}

function stringProp(
  props: HostProps,
  name: string,
  fallback: string,
  owner: string,
): string {
  const value = props[name] ?? fallback;
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${owner} ${name} must be a non-empty string.`);
  }
  return value;
}

function numberProp(
  props: HostProps,
  name: string,
  fallback: number,
  owner: string,
  positive: boolean,
): number {
  const value = props[name] ?? fallback;
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    (positive && value <= 0)
  ) {
    const requirement = positive
      ? "a finite number greater than zero"
      : "a finite number";
    throw new Error(`${owner} ${name} must be ${requirement}.`);
  }
  return value;
}

function fontWeightProp(props: HostProps): FontWeight {
  const value = numberProp(props, "weight", 400, "Text", true);
  if (!FONT_WEIGHTS.includes(value as FontWeight)) {
    throw new Error(`Text weight must be one of ${FONT_WEIGHTS.join(", ")}.`);
  }
  return value as FontWeight;
}

function enumProp<const Value extends string>(
  props: HostProps,
  name: string,
  allowed: readonly Value[],
  fallback: Value,
  owner: string,
): Value {
  const value = props[name] ?? fallback;
  if (typeof value !== "string" || !allowed.includes(value as Value)) {
    throw new Error(
      `${owner} ${name} must be one of ${allowed.join(", ")}.`,
    );
  }
  return value as Value;
}

function formatNumber(value: number): string {
  if (!Number.isFinite(value)) {
    throw new Error(`Cannot serialize non-finite SVG number ${String(value)}.`);
  }
  const rounded = Math.round(value * 1_000_000) / 1_000_000;
  return String(Object.is(rounded, -0) ? 0 : rounded);
}

function cssString(value: string): string {
  return JSON.stringify(value);
}

function escapeXmlText(value: string): string {
  assertXmlCharacters(value);
  return value.replace(/[&<>]/gu, (character) => {
    switch (character) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      default:
        return "&gt;";
    }
  });
}

function assertXmlCharacters(value: string): void {
  for (const character of value) {
    const codePoint = character.codePointAt(0) as number;
    const isInvalidControl =
      codePoint < 0x20 &&
      codePoint !== 0x09 &&
      codePoint !== 0x0a &&
      codePoint !== 0x0d;
    const isSurrogate = codePoint >= 0xd800 && codePoint <= 0xdfff;
    const isNonCharacter =
      (codePoint & 0xffff) === 0xfffe || (codePoint & 0xffff) === 0xffff;
    if (isInvalidControl || isSurrogate || isNonCharacter) {
      throw new Error(
        `SVG values cannot contain XML-invalid character U+${codePoint.toString(16).toUpperCase().padStart(4, "0")}.`,
      );
    }
  }
}

function escapeXmlAttribute(value: string): string {
  return escapeXmlText(value).replace(/["']/gu, (character) =>
    character === '"' ? "&quot;" : "&apos;",
  );
}

function spaces(count: number): string {
  return "  ".repeat(count);
}
