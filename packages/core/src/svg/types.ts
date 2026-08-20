import type { DeviceProfile } from "../device.js";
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
  /** Target dimensions and default screen background. */
  device?: DeviceProfile;
}

export interface SvgFontFace {
  family: string;
  weight: FontWeight;
  dataUri: string;
}
