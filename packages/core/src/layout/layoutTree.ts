import Yoga, {
  Align,
  Direction,
  Edge,
  FlexDirection,
  Gutter,
  Justify,
  MeasureMode,
  PositionType,
  type Node as YogaNode,
} from "yoga-layout";
import type {
  ContainerChildNode,
  HostNode,
  HostProps,
  ScreenNode,
} from "../host/types.js";
import type {
  LaidOutContainerChildNode,
  LaidOutHostNode,
  LaidOutScreenNode,
  LayoutProps,
  LayoutRect,
  LayoutSize,
  ScreenLayoutProps,
} from "./types.js";
import { measureText, textStyleFromHostProps } from "../text/measureText.js";
import { isThickness, type Thickness } from "../thickness.js";

const DEFAULT_DIVIDER_THICKNESS: Thickness = 1;

export const DEFAULT_SCREEN_SIZE: LayoutSize = Object.freeze({
  width: 800,
  height: 480,
});

type YogaTree = {
  source: HostNode;
  node: YogaNode;
  children: YogaTree[];
};

/**
 * Calculates a fresh, serializable layout tree. The reconciler's host tree is
 * left untouched so it remains useful for layout-independent tests and tools.
 */
export function layoutTree(
  root: ScreenNode,
  screenSize: LayoutSize = DEFAULT_SCREEN_SIZE,
): LaidOutScreenNode {
  assertScreenSize(screenSize);

  const config = Yoga.Config.create();
  config.setUseWebDefaults(false);
  config.setPointScaleFactor(1);

  let yogaTree: YogaTree | undefined;
  try {
    yogaTree = createYogaTree(root, config);
    // Screen dimensions belong to the target device, not to component props.
    yogaTree.node.setWidth(screenSize.width);
    yogaTree.node.setHeight(screenSize.height);
    yogaTree.node.calculateLayout(
      screenSize.width,
      screenSize.height,
      Direction.LTR,
    );

    return copyComputedLayout(yogaTree, 0, 0) as LaidOutScreenNode;
  } finally {
    yogaTree?.node.freeRecursive();
    config.free();
  }
}

function createYogaTree(
  source: HostNode,
  config: ReturnType<typeof Yoga.Config.create>,
): YogaTree {
  const node = Yoga.Node.create(config);
  try {
    if (source.kind === "screen") {
      applyScreenLayoutProps(node, source.props);
    } else {
      applyLayoutProps(node, source.props);
    }

    node.setFlexDirection(
      source.kind === "row" ? FlexDirection.Row : FlexDirection.Column,
    );

    if (source.kind === "text") {
      node.setMeasureFunc((width, widthMode, height, heightMode) => {
        const measurement = measureText(
          source.text,
          textStyleFromHostProps(source.props),
          widthMode === MeasureMode.Undefined ? undefined : width,
        );
        return {
          width: constrainMeasuredDimension(
            Math.ceil(measurement.width),
            width,
            widthMode,
          ),
          height: constrainMeasuredDimension(
            Math.ceil(measurement.height),
            height,
            heightMode,
          ),
        };
      });
    }

    if (source.kind === "divider") {
      const thickness = dividerThickness(source.props);
      if (source.props?.height === undefined) {
        node.setHeight(thickness);
      }
    }

    const children: YogaTree[] = [];
    if (
      source.kind !== "text" &&
      source.kind !== "image" &&
      source.kind !== "divider"
    ) {
      source.children.forEach((child, index) => {
        const yogaChild = createYogaTree(child, config);
        try {
          node.insertChild(yogaChild.node, index);
          children.push(yogaChild);
        } catch (error) {
          if (yogaChild.node.getParent() === null) {
            yogaChild.node.freeRecursive();
          }
          throw error;
        }
      });
    }

    return { source, node, children };
  } catch (error) {
    node.freeRecursive();
    throw error;
  }
}

function applyLayoutProps(node: YogaNode, hostProps: HostProps | undefined): void {
  const props = (hostProps ?? {}) as LayoutProps;

  node.setWidth(props.width);
  node.setHeight(props.height);
  node.setMinWidth(props.minWidth);
  node.setMaxWidth(props.maxWidth);
  node.setMinHeight(props.minHeight);
  node.setMaxHeight(props.maxHeight);

  setPadding(node, props);
  setMargin(node, props);
  node.setGap(Gutter.All, props.gap);

  node.setFlex(props.flex);
  node.setFlexGrow(props.grow);
  node.setFlexShrink(props.shrink);

  if (props.align !== undefined) {
    node.setAlignItems(alignValue(props.align));
  }
  if (props.justify !== undefined) {
    node.setJustifyContent(justifyValue(props.justify));
  }
  if (props.position !== undefined) {
    node.setPositionType(
      props.position === "absolute"
        ? PositionType.Absolute
        : PositionType.Relative,
    );
  }

  node.setPosition(Edge.Top, props.top);
  node.setPosition(Edge.Right, props.right);
  node.setPosition(Edge.Bottom, props.bottom);
  node.setPosition(Edge.Left, props.left);
}

function applyScreenLayoutProps(
  node: YogaNode,
  hostProps: HostProps | undefined,
): void {
  const props = (hostProps ?? {}) as ScreenLayoutProps;
  setPadding(node, props);
  node.setGap(Gutter.All, props.gap);

  if (props.align !== undefined) {
    node.setAlignItems(alignValue(props.align));
  }
  if (props.justify !== undefined) {
    node.setJustifyContent(justifyValue(props.justify));
  }
}

function setPadding(node: YogaNode, props: ScreenLayoutProps): void {
  node.setPadding(Edge.All, props.padding);
  node.setPadding(Edge.Horizontal, props.paddingX);
  node.setPadding(Edge.Vertical, props.paddingY);
  node.setPadding(Edge.Top, props.paddingTop);
  node.setPadding(Edge.Right, props.paddingRight);
  node.setPadding(Edge.Bottom, props.paddingBottom);
  node.setPadding(Edge.Left, props.paddingLeft);
}

function setMargin(node: YogaNode, props: LayoutProps): void {
  node.setMargin(Edge.All, props.margin);
  node.setMargin(Edge.Horizontal, props.marginX);
  node.setMargin(Edge.Vertical, props.marginY);
  node.setMargin(Edge.Top, props.marginTop);
  node.setMargin(Edge.Right, props.marginRight);
  node.setMargin(Edge.Bottom, props.marginBottom);
  node.setMargin(Edge.Left, props.marginLeft);
}

function alignValue(value: NonNullable<LayoutProps["align"]>): Align {
  switch (value) {
    case "start":
      return Align.FlexStart;
    case "center":
      return Align.Center;
    case "end":
      return Align.FlexEnd;
    case "stretch":
      return Align.Stretch;
  }
}

function justifyValue(value: NonNullable<LayoutProps["justify"]>): Justify {
  switch (value) {
    case "start":
      return Justify.FlexStart;
    case "center":
      return Justify.Center;
    case "end":
      return Justify.FlexEnd;
    case "space-between":
      return Justify.SpaceBetween;
    case "space-around":
      return Justify.SpaceAround;
  }
}

function copyComputedLayout(
  tree: YogaTree,
  parentX: number,
  parentY: number,
): LaidOutHostNode {
  const computed = tree.node.getComputedLayout();
  const layout: LayoutRect = {
    x: normalizeZero(parentX + computed.left),
    y: normalizeZero(parentY + computed.top),
    width: normalizeZero(computed.width),
    height: normalizeZero(computed.height),
  };

  if (tree.source.kind === "text") {
    return {
      ...tree.source,
      layout,
      measurement: measureText(
        tree.source.text,
        textStyleFromHostProps(tree.source.props),
        layout.width,
      ),
    };
  }

  if (tree.source.kind === "image" || tree.source.kind === "divider") {
    return { ...tree.source, layout };
  }

  const children = tree.children.map((child) =>
    copyComputedLayout(child, layout.x, layout.y),
  ) as LaidOutContainerChildNode[];

  return { ...tree.source, layout, children } as LaidOutHostNode;
}

function dividerThickness(props: HostProps | undefined): Thickness {
  const value =
    props?.thickness === undefined
      ? DEFAULT_DIVIDER_THICKNESS
      : props.thickness;
  if (!isThickness(value)) {
    throw new Error("Divider thickness must be one of 1, 2, 4.");
  }
  return value;
}

function constrainMeasuredDimension(
  measured: number,
  available: number,
  mode: MeasureMode,
): number {
  switch (mode) {
    case MeasureMode.Exactly:
      return available;
    case MeasureMode.AtMost:
      return Math.min(measured, available);
    case MeasureMode.Undefined:
      return measured;
  }
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

function assertScreenSize(screenSize: LayoutSize): void {
  if (
    !Number.isFinite(screenSize.width) ||
    !Number.isFinite(screenSize.height) ||
    screenSize.width < 0 ||
    screenSize.height < 0
  ) {
    throw new Error("Screen width and height must be finite, non-negative numbers.");
  }
}
