import type { Gray } from "../gray.js";
import type { LayoutProps } from "../layout/types.js";

export type FontWeight = 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900;
export type TextAlign = "left" | "center" | "right";
export type TextOverflow = "clip" | "ellipsis";

export interface TextStyle {
  family?: string;
  size?: number;
  weight?: FontWeight;
  lineHeight?: number;
  letterSpacing?: number;
  textAlign?: TextAlign;
  maxLines?: number;
  overflow?: TextOverflow;
}

export interface TextProps extends LayoutProps, TextStyle {
  color?: Gray;
}

export interface TextLine {
  text: string;
  width: number;
}

export interface TextMeasurement {
  width: number;
  height: number;
  lines: TextLine[];
  baseline: number;
}

export interface ResolvedTextStyle {
  family: string;
  size: number;
  weight: FontWeight;
  lineHeight?: number;
  letterSpacing: number;
  textAlign: TextAlign;
  maxLines?: number;
  overflow: TextOverflow;
}
