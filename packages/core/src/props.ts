import type { Gap } from "./gap.js";
import type { Ink } from "./ink.js";
import type { Thickness } from "./thickness.js";

export type LayoutDimension = number | `${number}%`;

/** Framework grow/shrink is on/off; 0 | 1 remains a numeric hatch. */
export type FlexFlag = boolean | 0 | 1;

export type BorderRadius =
  | "none"
  | "xsmall"
  | "small"
  | "base"
  | "medium"
  | "large"
  | "xlarge"
  | "xxlarge"
  | "full"
  | number;

/** Host layout properties translated to TRMNL Framework utility classes when supported. */
export interface LayoutProps {
  width?: LayoutDimension;
  height?: LayoutDimension;

  minWidth?: number;
  maxWidth?: number;
  minHeight?: number;
  maxHeight?: number;

  padding?: Gap;
  paddingX?: Gap;
  paddingY?: Gap;
  paddingTop?: Gap;
  paddingRight?: Gap;
  paddingBottom?: Gap;
  paddingLeft?: Gap;

  margin?: Gap;
  marginX?: Gap;
  marginY?: Gap;
  marginTop?: Gap;
  marginRight?: Gap;
  marginBottom?: Gap;
  marginLeft?: Gap;

  gap?: Gap;

  flex?: FlexFlag;
  grow?: FlexFlag;
  shrink?: FlexFlag;

  align?: "start" | "center" | "end" | "stretch";
  justify?:
    | "start"
    | "center"
    | "end"
    | "space-between"
    | "space-around";

  position?: "relative" | "absolute";
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
}

export type ScreenLayoutProps = Pick<
  LayoutProps,
  | "padding"
  | "paddingX"
  | "paddingY"
  | "paddingTop"
  | "paddingRight"
  | "paddingBottom"
  | "paddingLeft"
  | "gap"
  | "align"
  | "justify"
>;

export interface ContainerVisualProps {
  background?: Ink;
  borderColor?: Ink;
  borderWidth?: 0 | Thickness;
  borderRadius?: BorderRadius;
  overflow?: "visible" | "hidden";
}

export interface ScreenVisualProps extends ContainerVisualProps {
  invert?: boolean;
  title?: string;
  subtitle?: string;
  titleIcon?: string;
}

export interface DividerVisualProps {
  color?: Ink;
  thickness?: Thickness;
}
