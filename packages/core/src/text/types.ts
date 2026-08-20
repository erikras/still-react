import type { Ink } from "../ink.js";
import type { LayoutProps } from "../props.js";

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
  color?: Ink;
}
