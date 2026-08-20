import type { DeviceProfile } from "../device.js";
import type { Ink } from "../ink.js";
import type { FontWeight } from "../text/types.js";
import type { Thickness } from "../thickness.js";

/** Visual properties supported by SVG-backed container primitives. */
export interface ContainerVisualProps {
  background?: Ink;
  borderColor?: Ink;
  borderWidth?: 0 | Thickness;
  borderRadius?: number;
  overflow?: "visible" | "hidden";
}

export interface ScreenVisualProps extends ContainerVisualProps {
  invert?: boolean;
}

export interface DividerVisualProps {
  color?: Ink;
  thickness?: Thickness;
}

export interface SvgRenderOptions {
  debug?: boolean;
  /** Target dimensions and default screen background. */
  device?: DeviceProfile;
}

export interface SvgFontFace {
  family: string;
  weight: FontWeight;
  dataUri: string;
}
