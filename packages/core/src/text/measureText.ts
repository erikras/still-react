import { BUNDLED_FONT_FAMILY, getRegisteredFont } from "../font.js";
import type { HostProps } from "../host/types.js";
import type {
  ResolvedTextStyle,
  TextLine,
  TextMeasurement,
  TextStyle,
} from "./types.js";

const ELLIPSIS = "…";

export function measureText(
  text: string,
  style: TextStyle = {},
  maxWidth?: number,
): TextMeasurement {
  if (typeof text !== "string") {
    throw new Error("Text to measure must be a string.");
  }
  if (maxWidth !== undefined && (!Number.isFinite(maxWidth) || maxWidth < 0)) {
    throw new Error("Text maxWidth must be a finite, non-negative number.");
  }

  const resolvedStyle = resolveTextStyle(style);
  const font = getRegisteredFont(resolvedStyle.family, resolvedStyle.weight);
  const scale = resolvedStyle.size / font.unitsPerEm;
  const naturalLineHeight =
    (font.ascent - font.descent + font.lineGap) * scale;
  const lineHeight = resolvedStyle.lineHeight ?? naturalLineHeight;
  const baseline =
    (lineHeight - (font.ascent - font.descent) * scale) / 2 +
    font.ascent * scale;
  const widthCache = new Map<string, number>();
  const widthOf = (value: string): number => {
    const cached = widthCache.get(value);
    if (cached !== undefined) {
      return cached;
    }

    const run = font.layout(value);
    const width = Math.max(
      0,
      run.advanceWidth * scale +
        Math.max(0, run.glyphs.length - 1) * resolvedStyle.letterSpacing,
    );
    widthCache.set(value, width);
    return width;
  };

  const lineTexts = wrapText(text, maxWidth, widthOf);
  const didTruncate =
    resolvedStyle.maxLines !== undefined &&
    lineTexts.length > resolvedStyle.maxLines;
  const visibleLineTexts =
    resolvedStyle.maxLines === undefined
      ? lineTexts
      : lineTexts.slice(0, resolvedStyle.maxLines);

  if (
    didTruncate &&
    resolvedStyle.overflow === "ellipsis" &&
    visibleLineTexts.length > 0
  ) {
    const lastIndex = visibleLineTexts.length - 1;
    visibleLineTexts[lastIndex] = ellipsize(
      visibleLineTexts[lastIndex] ?? "",
      maxWidth,
      widthOf,
    );
  }

  const lines: TextLine[] = visibleLineTexts.map((line) => ({
    text: line,
    width: widthOf(line),
  }));

  return {
    width: lines.reduce((widest, line) => Math.max(widest, line.width), 0),
    height: lines.length * lineHeight,
    lines,
    baseline: lines.length === 0 ? 0 : baseline,
  };
}

export function textStyleFromHostProps(
  hostProps: HostProps | undefined,
): TextStyle {
  const props = hostProps ?? {};
  return {
    family: props.family as TextStyle["family"],
    size: props.size as TextStyle["size"],
    weight: props.weight as TextStyle["weight"],
    lineHeight: props.lineHeight as TextStyle["lineHeight"],
    letterSpacing: props.letterSpacing as TextStyle["letterSpacing"],
    textAlign: props.textAlign as TextStyle["textAlign"],
    maxLines: props.maxLines as TextStyle["maxLines"],
    overflow: props.overflow as TextStyle["overflow"],
  };
}

function resolveTextStyle(style: TextStyle): ResolvedTextStyle {
  if (typeof style !== "object" || style === null) {
    throw new Error("Text style must be an object.");
  }

  const resolved: ResolvedTextStyle = {
    family: style.family ?? BUNDLED_FONT_FAMILY,
    size: style.size ?? 16,
    weight: style.weight ?? 400,
    lineHeight: style.lineHeight,
    letterSpacing: style.letterSpacing ?? 0,
    textAlign: style.textAlign ?? "left",
    maxLines: style.maxLines,
    overflow: style.overflow ?? "clip",
  };

  if (
    typeof resolved.family !== "string" ||
    resolved.family.trim().length === 0
  ) {
    throw new Error("Text family must be a non-empty string.");
  }
  assertPositiveFinite("size", resolved.size);
  if (resolved.lineHeight !== undefined) {
    assertPositiveFinite("lineHeight", resolved.lineHeight);
  }
  if (!Number.isFinite(resolved.letterSpacing)) {
    throw new Error("Text letterSpacing must be a finite number.");
  }
  if (
    resolved.maxLines !== undefined &&
    (!Number.isInteger(resolved.maxLines) || resolved.maxLines < 1)
  ) {
    throw new Error("Text maxLines must be a positive integer.");
  }
  if (
    !([100, 200, 300, 400, 500, 600, 700, 800, 900] as const).includes(
      resolved.weight,
    )
  ) {
    throw new Error(`Unsupported text weight ${String(resolved.weight)}.`);
  }
  if (!(["left", "center", "right"] as const).includes(resolved.textAlign)) {
    throw new Error(`Unsupported text alignment "${String(resolved.textAlign)}".`);
  }
  if (!(["clip", "ellipsis"] as const).includes(resolved.overflow)) {
    throw new Error(`Unsupported text overflow "${String(resolved.overflow)}".`);
  }

  return resolved;
}

function wrapText(
  text: string,
  maxWidth: number | undefined,
  widthOf: (value: string) => number,
): string[] {
  if (text.length === 0) {
    return [];
  }

  const paragraphs = text.split(/\r\n?|\n/u);
  if (maxWidth === undefined) {
    return paragraphs;
  }

  return paragraphs.flatMap((paragraph) =>
    wrapParagraph(paragraph, maxWidth, widthOf),
  );
}

function wrapParagraph(
  paragraph: string,
  maxWidth: number,
  widthOf: (value: string) => number,
): string[] {
  const characters = Array.from(paragraph);
  if (characters.length === 0) {
    return [""];
  }

  const lines: string[] = [];
  let start = 0;
  while (start < characters.length) {
    if (lines.length > 0) {
      while (
        start < characters.length &&
        isWrappingWhitespace(characters[start])
      ) {
        start += 1;
      }
      if (start === characters.length) {
        break;
      }
    }

    const fitLength = longestFittingPrefix(
      characters,
      start,
      maxWidth,
      widthOf,
    );
    if (start + fitLength >= characters.length) {
      lines.push(characters.slice(start).join(""));
      break;
    }

    if (fitLength === 0) {
      lines.push(characters[start] ?? "");
      start += 1;
      continue;
    }

    const breakIndex = lastWhitespaceIndex(
      characters,
      start,
      start + fitLength,
    );
    if (breakIndex > start) {
      lines.push(
        trimWrappingWhitespaceEnd(
          characters.slice(start, breakIndex).join(""),
        ),
      );
      start = breakIndex + 1;
      while (
        start < characters.length &&
        isWrappingWhitespace(characters[start])
      ) {
        start += 1;
      }
      continue;
    }

    lines.push(characters.slice(start, start + fitLength).join(""));
    start += fitLength;
  }

  return lines;
}

function longestFittingPrefix(
  characters: string[],
  start: number,
  maxWidth: number,
  widthOf: (value: string) => number,
): number {
  const remaining = characters.length - start;
  let low = 0;
  let high = Math.min(1, remaining);

  while (high < remaining && prefixFits(high)) {
    low = high;
    high = Math.min(high * 2, remaining);
  }
  if (prefixFits(high)) {
    return high;
  }

  while (low < high) {
    const length = Math.ceil((low + high) / 2);
    if (prefixFits(length)) {
      low = length;
    } else {
      high = length - 1;
    }
  }
  return low;

  function prefixFits(length: number): boolean {
    const candidate = characters.slice(start, start + length).join("");
    return widthOf(candidate) <= maxWidth;
  }
}

function lastWhitespaceIndex(
  characters: string[],
  start: number,
  end: number,
): number {
  for (let index = end - 1; index >= start; index -= 1) {
    if (isWrappingWhitespace(characters[index])) {
      return index;
    }
  }
  return -1;
}

function isWrappingWhitespace(value: string | undefined): boolean {
  return value === " " || value === "\t";
}

function trimWrappingWhitespaceEnd(value: string): string {
  return value.replace(/[ \t]+$/u, "");
}

function ellipsize(
  line: string,
  maxWidth: number | undefined,
  widthOf: (value: string) => number,
): string {
  const trimmedLine = trimWrappingWhitespaceEnd(line);
  if (maxWidth === undefined) {
    return `${trimmedLine}${ELLIPSIS}`;
  }
  if (widthOf(ELLIPSIS) > maxWidth) {
    return "";
  }

  const characters = Array.from(trimmedLine);
  let low = 0;
  let high = characters.length;
  while (low < high) {
    const length = Math.ceil((low + high) / 2);
    const candidate = `${characters.slice(0, length).join("")}${ELLIPSIS}`;
    if (widthOf(candidate) <= maxWidth) {
      low = length;
    } else {
      high = length - 1;
    }
  }
  const visibleText = trimWrappingWhitespaceEnd(
    characters.slice(0, low).join(""),
  );
  return `${visibleText}${ELLIPSIS}`;
}

function assertPositiveFinite(name: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`Text ${name} must be a finite number greater than zero.`);
  }
}
