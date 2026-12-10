import type { Gap } from "./gap.js";
import type { Ink } from "./ink.js";
import type { Thickness } from "./thickness.js";

export type LayoutDimension = number | `${number}%`;

/** Flex grow/shrink is on/off; 0 | 1 remains a numeric hatch. */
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

/** Host layout properties interpreted by target renderers when supported. */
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

  /** Space between children; none when unset. */
  gap?: Gap;

  /** Grow from zero like CSS `flex: 1`, so siblings with flex share space evenly. */
  flex?: FlexFlag;
  /** Grow into free space, starting from the content's own size. */
  grow?: FlexFlag;
  shrink?: FlexFlag;

  /**
   * Children across the main axis; stretch when unset. On a node without
   * children, the node's own alignment in its parent.
   */
  align?: "start" | "center" | "end" | "stretch";
  /** Children along the main axis; start when unset. */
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
