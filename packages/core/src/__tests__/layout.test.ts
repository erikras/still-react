import { describe, expect, it } from "vitest";
import type {
  BoxNode,
  ColumnNode,
  ContainerChildNode,
  HostProps,
  RowNode,
  ScreenNode,
} from "../host/types.js";
import { layoutTree } from "../layout/layoutTree.js";
import type {
  LaidOutHostNode,
  LayoutProps,
  LayoutRect,
  LayoutSize,
} from "../layout/types.js";

type ExpectedBox = { kind: LaidOutHostNode["kind"] } & LayoutRect;
type Fixture = {
  name: string;
  tree: ScreenNode;
  size?: LayoutSize;
  expected: ExpectedBox[];
};

const size100 = { width: 100, height: 100 };

const fixtures: Fixture[] = [
  {
    name: "default TRMNL OG screen dimensions",
    tree: screen(),
    expected: [rect("screen", 0, 0, 800, 480)],
  },
  {
    name: "screen dimensions",
    tree: screen(),
    size: { width: 120, height: 80 },
    expected: [rect("screen", 0, 0, 120, 80)],
  },
  {
    name: "screen dimensions and origin cannot be overridden by host props",
    tree: screen([], {
      width: 20,
      height: 20,
      maxWidth: 30,
      maxHeight: 30,
      margin: 10,
      left: 10,
      top: 10,
    }),
    size: { width: 120, height: 80 },
    expected: [rect("screen", 0, 0, 120, 80)],
  },
  {
    name: "fixed width and height",
    tree: screen([box({ width: 30, height: 20 })]),
    size: size100,
    expected: [
      rect("screen", 0, 0, 100, 100),
      rect("box", 0, 0, 30, 20),
    ],
  },
  {
    name: "row direction",
    tree: screen([
      row({ height: 20 }, [
        box({ width: 30, height: 10 }),
        box({ width: 20, height: 10 }),
      ]),
    ]),
    size: size100,
    expected: [
      rect("screen", 0, 0, 100, 100),
      rect("row", 0, 0, 100, 20),
      rect("box", 0, 0, 30, 10),
      rect("box", 30, 0, 20, 10),
    ],
  },
  {
    name: "column direction",
    tree: screen([
      column({ width: 50, height: 60 }, [
        box({ width: 10, height: 20 }),
        box({ width: 15, height: 25 }),
      ]),
    ]),
    size: size100,
    expected: [
      rect("screen", 0, 0, 100, 100),
      rect("column", 0, 0, 50, 60),
      rect("box", 0, 0, 10, 20),
      rect("box", 0, 20, 15, 25),
    ],
  },
  {
    name: "nested coordinates are absolute",
    tree: screen(
      [
        row({ width: 80, height: 40, padding: 5 }, [
          box({ width: 10, height: 10 }),
        ]),
      ],
      { padding: 10 },
    ),
    size: size100,
    expected: [
      rect("screen", 0, 0, 100, 100),
      rect("row", 10, 10, 80, 40),
      rect("box", 15, 15, 10, 10),
    ],
  },
  {
    name: "uniform padding",
    tree: screen([box({ width: 20, height: 15 })], { padding: 10 }),
    size: size100,
    expected: [
      rect("screen", 0, 0, 100, 100),
      rect("box", 10, 10, 20, 15),
    ],
  },
  {
    name: "axis padding",
    tree: screen([box({ width: 20, height: 15 })], {
      paddingX: 12,
      paddingY: 7,
    }),
    size: size100,
    expected: [
      rect("screen", 0, 0, 100, 100),
      rect("box", 12, 7, 20, 15),
    ],
  },
  {
    name: "edge padding overrides uniform padding",
    tree: screen([box({ width: 20, height: 15 })], {
      padding: 10,
      paddingLeft: 20,
      paddingTop: 5,
    }),
    size: size100,
    expected: [
      rect("screen", 0, 0, 100, 100),
      rect("box", 20, 5, 20, 15),
    ],
  },
  {
    name: "uniform margin",
    tree: screen([box({ width: 20, height: 10, margin: 8 })]),
    size: size100,
    expected: [
      rect("screen", 0, 0, 100, 100),
      rect("box", 8, 8, 20, 10),
    ],
  },
  {
    name: "axis margin",
    tree: screen([
      box({ width: 20, height: 10, marginX: 12, marginY: 6 }),
    ]),
    size: size100,
    expected: [
      rect("screen", 0, 0, 100, 100),
      rect("box", 12, 6, 20, 10),
    ],
  },
  {
    name: "edge margin overrides uniform margin",
    tree: screen([
      box({
        width: 20,
        height: 10,
        margin: 3,
        marginLeft: 14,
        marginTop: 9,
      }),
    ]),
    size: size100,
    expected: [
      rect("screen", 0, 0, 100, 100),
      rect("box", 14, 9, 20, 10),
    ],
  },
  {
    name: "row gap",
    tree: screen([
      row({ height: 20, gap: 5 }, [
        box({ width: 10, height: 10 }),
        box({ width: 20, height: 10 }),
      ]),
    ]),
    size: size100,
    expected: [
      rect("screen", 0, 0, 100, 100),
      rect("row", 0, 0, 100, 20),
      rect("box", 0, 0, 10, 10),
      rect("box", 15, 0, 20, 10),
    ],
  },
  {
    name: "column gap",
    tree: screen([
      column({ width: 40, height: 50, gap: 5 }, [
        box({ width: 10, height: 10 }),
        box({ width: 10, height: 20 }),
      ]),
    ]),
    size: size100,
    expected: [
      rect("screen", 0, 0, 100, 100),
      rect("column", 0, 0, 40, 50),
      rect("box", 0, 0, 10, 10),
      rect("box", 0, 15, 10, 20),
    ],
  },
  {
    name: "flex grow fills remaining row space",
    tree: screen([
      row({ height: 20 }, [
        box({ width: 20 }),
        box({ grow: 1 }),
      ]),
    ]),
    size: size100,
    expected: [
      rect("screen", 0, 0, 100, 100),
      rect("row", 0, 0, 100, 20),
      rect("box", 0, 0, 20, 20),
      rect("box", 20, 0, 80, 20),
    ],
  },
  {
    name: "weighted flex grow",
    tree: screen([
      row({ height: 20 }, [box({ grow: 1 }), box({ grow: 3 })]),
    ]),
    size: size100,
    expected: [
      rect("screen", 0, 0, 100, 100),
      rect("row", 0, 0, 100, 20),
      rect("box", 0, 0, 25, 20),
      rect("box", 25, 0, 75, 20),
    ],
  },
  {
    name: "flex shorthand grows children",
    tree: screen([
      row({ height: 20 }, [box({ flex: 1 }), box({ flex: 1 })]),
    ]),
    size: size100,
    expected: [
      rect("screen", 0, 0, 100, 100),
      rect("row", 0, 0, 100, 20),
      rect("box", 0, 0, 50, 20),
      rect("box", 50, 0, 50, 20),
    ],
  },
  {
    name: "row cross-axis center alignment",
    tree: screen([
      row({ height: 40, align: "center" }, [
        box({ width: 20, height: 10 }),
      ]),
    ]),
    size: size100,
    expected: [
      rect("screen", 0, 0, 100, 100),
      rect("row", 0, 0, 100, 40),
      rect("box", 0, 15, 20, 10),
    ],
  },
  {
    name: "column cross-axis end alignment",
    tree: screen([
      column({ width: 60, height: 100, align: "end" }, [
        box({ width: 20, height: 10 }),
      ]),
    ]),
    size: size100,
    expected: [
      rect("screen", 0, 0, 100, 100),
      rect("column", 0, 0, 60, 100),
      rect("box", 40, 0, 20, 10),
    ],
  },
  {
    name: "explicit stretch alignment",
    tree: screen([
      column({ width: 60, height: 100, align: "stretch" }, [
        box({ height: 10 }),
      ]),
    ]),
    size: size100,
    expected: [
      rect("screen", 0, 0, 100, 100),
      rect("column", 0, 0, 60, 100),
      rect("box", 0, 0, 60, 10),
    ],
  },
  {
    name: "row main-axis center justification",
    tree: screen([
      row({ height: 20, justify: "center" }, [
        box({ width: 20 }),
        box({ width: 10 }),
      ]),
    ]),
    size: size100,
    expected: [
      rect("screen", 0, 0, 100, 100),
      rect("row", 0, 0, 100, 20),
      rect("box", 35, 0, 20, 20),
      rect("box", 55, 0, 10, 20),
    ],
  },
  {
    name: "column main-axis end justification",
    tree: screen([
      column({ width: 40, height: 100, justify: "end" }, [
        box({ height: 20 }),
        box({ height: 10 }),
      ]),
    ]),
    size: size100,
    expected: [
      rect("screen", 0, 0, 100, 100),
      rect("column", 0, 0, 40, 100),
      rect("box", 0, 70, 40, 20),
      rect("box", 0, 90, 40, 10),
    ],
  },
  {
    name: "space-between justification",
    tree: screen([
      row({ height: 20, justify: "space-between" }, [
        box({ width: 10 }),
        box({ width: 20 }),
        box({ width: 10 }),
      ]),
    ]),
    size: size100,
    expected: [
      rect("screen", 0, 0, 100, 100),
      rect("row", 0, 0, 100, 20),
      rect("box", 0, 0, 10, 20),
      rect("box", 40, 0, 20, 20),
      rect("box", 90, 0, 10, 20),
    ],
  },
  {
    name: "space-around justification",
    tree: screen([
      row({ height: 20, justify: "space-around" }, [
        box({ width: 10 }),
        box({ width: 10 }),
      ]),
    ]),
    size: size100,
    expected: [
      rect("screen", 0, 0, 100, 100),
      rect("row", 0, 0, 100, 20),
      rect("box", 20, 0, 10, 20),
      rect("box", 70, 0, 10, 20),
    ],
  },
  {
    name: "percentage dimensions",
    tree: screen([box({ width: "50%", height: "25%" })]),
    size: { width: 200, height: 100 },
    expected: [
      rect("screen", 0, 0, 200, 100),
      rect("box", 0, 0, 100, 25),
    ],
  },
  {
    name: "absolute left and top position",
    tree: screen([
      box({
        position: "absolute",
        left: 12,
        top: 8,
        width: 20,
        height: 10,
      }),
    ]),
    size: { width: 100, height: 80 },
    expected: [
      rect("screen", 0, 0, 100, 80),
      rect("box", 12, 8, 20, 10),
    ],
  },
  {
    name: "absolute right and bottom position",
    tree: screen([
      box({
        position: "absolute",
        right: 7,
        bottom: 9,
        width: 20,
        height: 10,
      }),
    ]),
    size: { width: 100, height: 80 },
    expected: [
      rect("screen", 0, 0, 100, 80),
      rect("box", 73, 61, 20, 10),
    ],
  },
  {
    name: "absolute children do not affect normal flow",
    tree: screen([
      box({ position: "absolute", width: 50, height: 50 }),
      box({ width: 20, height: 10 }),
    ]),
    size: size100,
    expected: [
      rect("screen", 0, 0, 100, 100),
      rect("box", 0, 0, 50, 50),
      rect("box", 0, 0, 20, 10),
    ],
  },
  {
    name: "minimum dimensions",
    tree: screen([box({ width: 10, height: 10, minWidth: 25, minHeight: 30 })]),
    size: size100,
    expected: [
      rect("screen", 0, 0, 100, 100),
      rect("box", 0, 0, 25, 30),
    ],
  },
  {
    name: "maximum dimensions",
    tree: screen([box({ width: 80, height: 70, maxWidth: 30, maxHeight: 40 })]),
    size: size100,
    expected: [
      rect("screen", 0, 0, 100, 100),
      rect("box", 0, 0, 30, 40),
    ],
  },
  {
    name: "flex shrink",
    tree: screen([
      row({ height: 20 }, [
        box({ width: 70, shrink: 1 }),
        box({ width: 70, shrink: 1 }),
      ]),
    ]),
    size: size100,
    expected: [
      rect("screen", 0, 0, 100, 100),
      rect("row", 0, 0, 100, 20),
      rect("box", 0, 0, 50, 20),
      rect("box", 50, 0, 50, 20),
    ],
  },
  {
    name: "gap is reserved before flex growth",
    tree: screen([
      row({ height: 20, gap: 10 }, [box({ grow: 1 }), box({ grow: 1 })]),
    ]),
    size: size100,
    expected: [
      rect("screen", 0, 0, 100, 100),
      rect("row", 0, 0, 100, 20),
      rect("box", 0, 0, 45, 20),
      rect("box", 55, 0, 45, 20),
    ],
  },
];

describe("Milestone 2 Yoga layout", () => {
  it.each(fixtures)("calculates exact coordinates for $name", ({ tree, size, expected }) => {
    expect(flattenLayout(layoutTree(tree, size))).toEqual(expected);
  });

  it("does not mutate the input host tree", () => {
    const tree = screen([box({ width: 20, height: 10 })]);
    const before = structuredClone(tree);

    layoutTree(tree, size100);

    expect(tree).toEqual(before);
  });

  it("rejects invalid screen dimensions", () => {
    expect(() => layoutTree(screen(), { width: Number.NaN, height: 100 })).toThrow(
      "Screen width and height must be finite, non-negative numbers.",
    );
  });
});

function screen(
  children: ContainerChildNode[] = [],
  props?: LayoutProps,
): ScreenNode {
  return withProps({ kind: "screen", children }, props);
}

function box(
  props?: LayoutProps,
  children: ContainerChildNode[] = [],
): BoxNode {
  return withProps({ kind: "box", children }, props);
}

function row(
  props?: LayoutProps,
  children: ContainerChildNode[] = [],
): RowNode {
  return withProps({ kind: "row", children }, props);
}

function column(
  props?: LayoutProps,
  children: ContainerChildNode[] = [],
): ColumnNode {
  return withProps({ kind: "column", children }, props);
}

function withProps<Node extends object>(node: Node, props?: LayoutProps): Node {
  return props === undefined
    ? node
    : ({ ...node, props: { ...props } as HostProps } as Node);
}

function rect(
  kind: LaidOutHostNode["kind"],
  x: number,
  y: number,
  width: number,
  height: number,
): ExpectedBox {
  return { kind, x, y, width, height };
}

function flattenLayout(root: LaidOutHostNode): ExpectedBox[] {
  const result = [{ kind: root.kind, ...root.layout }];
  if (
    root.kind !== "text" &&
    root.kind !== "image" &&
    root.kind !== "divider"
  ) {
    for (const child of root.children) {
      result.push(...flattenLayout(child));
    }
  }
  return result;
}
