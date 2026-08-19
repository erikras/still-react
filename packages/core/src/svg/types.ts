import type { FontWeight } from "../text/types.js";

/** Visual properties supported by SVG-backed container primitives. */
export interface ContainerVisualProps {
  background?: string;
  borderColor?: string;
  borderWidth?: number;
  borderRadius?: number;
  overflow?: "visible" | "hidden";
}

export interface DividerVisualProps {
  color?: string;
  thickness?: number;
}

export interface SvgRenderOptions {
  debug?: boolean;
}

export interface SvgFontFace {
  family: string;
  weight: FontWeight;
  dataUri: string;
}
