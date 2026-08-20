import type {
  BoxNode,
  ColumnNode,
  DividerNode,
  HostProps,
  ImageNode,
  RowNode,
  ScreenNode,
  TextNode,
} from "../host/types.js";
import type { TextMeasurement } from "../text/types.js";

export type LayoutDimension = number | `${number}%`;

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

export interface LayoutRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LayoutSize {
  readonly width: number;
  readonly height: number;
}

type LaidOut<Props extends HostProps | undefined> = {
  props?: Props;
  layout: LayoutRect;
};

export type LaidOutScreenNode = Omit<ScreenNode, "children" | "props"> &
  LaidOut<ScreenNode["props"]> & {
    children: LaidOutContainerChildNode[];
  };

export type LaidOutBoxNode = Omit<BoxNode, "children" | "props"> &
  LaidOut<BoxNode["props"]> & {
    children: LaidOutContainerChildNode[];
  };

export type LaidOutRowNode = Omit<RowNode, "children" | "props"> &
  LaidOut<RowNode["props"]> & {
    children: LaidOutContainerChildNode[];
  };

export type LaidOutColumnNode = Omit<ColumnNode, "children" | "props"> &
  LaidOut<ColumnNode["props"]> & {
    children: LaidOutContainerChildNode[];
  };

export type LaidOutTextNode = Omit<TextNode, "props"> &
  LaidOut<TextNode["props"]> & {
    measurement: TextMeasurement;
  };

export type LaidOutImageNode = Omit<ImageNode, "props"> &
  LaidOut<ImageNode["props"]>;

export type LaidOutDividerNode = Omit<DividerNode, "props"> &
  LaidOut<DividerNode["props"]>;

export type LaidOutContainerNode =
  | LaidOutScreenNode
  | LaidOutBoxNode
  | LaidOutRowNode
  | LaidOutColumnNode;

export type LaidOutContainerChildNode =
  | LaidOutBoxNode
  | LaidOutRowNode
  | LaidOutColumnNode
  | LaidOutTextNode
  | LaidOutImageNode
  | LaidOutDividerNode;

export type LaidOutHostNode =
  | LaidOutContainerNode
  | LaidOutTextNode
  | LaidOutImageNode
  | LaidOutDividerNode;
