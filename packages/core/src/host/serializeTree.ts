import type {
  BoxInstance,
  BoxNode,
  ChartInstance,
  ChartNode,
  SwatchInstance,
  SwatchNode,
  ColumnInstance,
  ColumnNode,
  ContainerChildNode,
  DividerInstance,
  DividerNode,
  HostChild,
  HostInstance,
  HostProps,
  ImageInstance,
  ImageNode,
  RootContainer,
  RowInstance,
  RowNode,
  ScreenInstance,
  ScreenNode,
  TextInstance,
  TextNode,
} from "./types.js";

export function serializeTree(root: RootContainer): ScreenNode {
  if (root.children.length !== 1 || root.children[0]?.kind !== "screen") {
    throw new Error("A render must contain exactly one top-level <Screen>.");
  }

  return serializeScreen(root.children[0]);
}

function serializeScreen(screen: ScreenInstance): ScreenNode {
  return withProps(
    {
      kind: "screen",
      children: serializeContainerChildren(screen.children, "<Screen>"),
    },
    screen.props,
  );
}

function serializeBox(box: BoxInstance): BoxNode {
  return withProps(
    {
      kind: "box",
      children: serializeContainerChildren(box.children, "<Box>"),
    },
    box.props,
  );
}

function serializeRow(row: RowInstance): RowNode {
  return withProps(
    {
      kind: "row",
      children: serializeContainerChildren(row.children, "<Row>"),
    },
    row.props,
  );
}

function serializeColumn(column: ColumnInstance): ColumnNode {
  return withProps(
    {
      kind: "column",
      children: serializeContainerChildren(column.children, "<Column>"),
    },
    column.props,
  );
}

function serializeContainerChildren(
  children: HostChild[],
  parent: string,
): ContainerChildNode[] {
  return children.map((child) => {
    switch (child.kind) {
      case "box":
        return serializeBox(child);
      case "row":
        return serializeRow(child);
      case "column":
        return serializeColumn(child);
      case "text":
        return serializeText(child);
      case "image":
        return serializeImage(child);
      case "divider":
        return serializeDivider(child);
      case "chart":
        return serializeChart(child);
      case "swatch":
        return serializeSwatch(child);
      case "screen":
      case "raw-text":
        throw invalidChild(parent, child);
    }
  });
}

function serializeImage(image: ImageInstance): ImageNode {
  if (image.children.length > 0) {
    throw invalidChild("<Image>", image.children[0] as HostChild);
  }

  return withProps({ kind: "image" }, image.props);
}

function serializeChart(chart: ChartInstance): ChartNode {
  if (chart.children.length > 0) {
    throw invalidChild("<Chart>", chart.children[0] as HostChild);
  }

  return withProps({ kind: "chart" }, chart.props);
}

function serializeSwatch(swatch: SwatchInstance): SwatchNode {
  if (swatch.children.length > 0) {
    throw invalidChild("<ChartSwatch>", swatch.children[0] as HostChild);
  }

  return withProps({ kind: "swatch" }, swatch.props);
}

function serializeText(text: TextInstance): TextNode {
  const value = text.children
    .map((child) => {
      if (child.kind !== "raw-text") {
        throw invalidChild("<Text>", child);
      }

      return child.text;
    })
    .join("");

  return withProps({ kind: "text", text: value }, text.props);
}

function serializeDivider(divider: DividerInstance): DividerNode {
  if (divider.children.length > 0) {
    throw invalidChild("<Divider>", divider.children[0] as HostChild);
  }

  return withProps({ kind: "divider" }, divider.props);
}

function withProps<Node extends object>(
  node: Node,
  props: HostProps,
): Node & { props?: HostProps } {
  return Object.keys(props).length === 0
    ? node
    : { ...node, props: { ...props } };
}

function invalidChild(parent: string, child: HostChild): Error {
  let requirement: string;
  if (child.kind === "raw-text") {
    requirement = "Raw text must be wrapped in <Text>.";
  } else if (child.kind === "screen") {
    requirement = "A <Screen> may only appear at the root.";
  } else if (parent === "<Divider>") {
    requirement = "A <Divider> cannot contain children.";
  } else if (parent === "<Image>") {
    requirement = "An <Image> cannot contain children.";
  } else if (parent === "<Chart>") {
    requirement = "A <Chart> takes its data as props, not children.";
  } else if (parent === "<ChartSwatch>") {
    requirement = "A <ChartSwatch> cannot contain children.";
  } else {
    requirement = "<Text> may only contain text values.";
  }
  return new Error(
    `${parent} cannot contain ${describeChild(child)}. ${requirement}`,
  );
}

function describeChild(child: HostChild): string {
  return child.kind === "raw-text" ? "a raw text node" : `<${capitalize(child.kind)}>`;
}

function capitalize(value: HostInstance["kind"]): string {
  if (value === "swatch") {
    return "ChartSwatch";
  }
  return `${value[0]?.toUpperCase()}${value.slice(1)}`;
}
