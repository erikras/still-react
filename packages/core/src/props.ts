import type { Ink } from "./ink.js";
import type { Thickness } from "./thickness.js";

export type LayoutDimension = number | `${number}%`;

/** Host layout properties translated to TRMNL Framework utility classes when supported. */
export interface LayoutProps {
  width?: LayoutDimension;
  height?: LayoutDimension;

  minWidth?: number;
  maxWidth?: number;
  minHeight?: number;
  maxHeight?: number;

  padding?: number;
  paddingX?: number;
  paddingY?: number;
  paddingTop?: number;
  paddingRight?: number;
  paddingBottom?: number;
  paddingLeft?: number;

  margin?: number;
  marginX?: number;
  marginY?: number;
  marginTop?: number;
  marginRight?: number;
  marginBottom?: number;
  marginLeft?: number;

  gap?: number;

  flex?: number;
  grow?: number;
  shrink?: number;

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
