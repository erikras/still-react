import type { DeviceProfile } from "../device.js";
import type { Gray } from "../gray.js";
import type { FontWeight } from "../text/types.js";
import type { Thickness } from "../thickness.js";

/** Visual properties supported by SVG-backed container primitives. */
export interface ContainerVisualProps {
  background?: Gray;
  borderColor?: Gray;
  borderWidth?: 0 | Thickness;
  borderRadius?: number;
  overflow?: "visible" | "hidden";
}

export interface DividerVisualProps {
  color?: Gray;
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
