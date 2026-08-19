import type {
  HostChild,
  HostInstance,
  RootContainer,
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
  const children = screen.children.map((child) => {
    if (child.kind !== "text") {
      throw invalidChild("<Screen>", child);
    }

    return serializeText(child);
  });

  if (children.length > 1) {
    throw new Error("Milestone 0 supports at most one <Text> inside <Screen>.");
  }

  return { kind: "screen", children };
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

  return { kind: "text", text: value };
}

function invalidChild(parent: string, child: HostChild): Error {
  return new Error(`${parent} cannot contain a ${describeChild(child)} in Milestone 0.`);
}

function describeChild(child: HostChild): string {
  return child.kind === "raw-text" ? "raw text node" : `<${capitalize(child.kind)}>`;
}

function capitalize(value: HostInstance["kind"]): string {
  return `${value[0]?.toUpperCase()}${value.slice(1)}`;
}
