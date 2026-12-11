import type {
  HostInstance,
  HostProps,
  HostType,
  RawTextInstance,
} from "./types.js";

export function createInstance(type: string, props: unknown): HostInstance {
  if (!isHostType(type)) {
    throw new Error(
      `Unsupported host primitive <${type}>. Supported primitives are <Screen>, <Box>, <Row>, <Column>, <Text>, <Image>, <Divider>, <Chart>, and <ChartSwatch>.`,
    );
  }

  return { kind: type, props: hostPropsFrom(props), children: [] };
}

export function updateInstanceProps(
  instance: HostInstance,
  props: unknown,
): void {
  instance.props = hostPropsFrom(props);
}

export function createTextInstance(text: string): RawTextInstance {
  return { kind: "raw-text", text };
}

function isHostType(type: string): type is HostType {
  return (
    type === "screen" ||
    type === "box" ||
    type === "row" ||
    type === "column" ||
    type === "text" ||
    type === "image" ||
    type === "divider" ||
    type === "chart" ||
    type === "swatch"
  );
}

function hostPropsFrom(value: unknown): HostProps {
  if (typeof value !== "object" || value === null) {
    return {};
  }

  const props: HostProps = {};
  for (const [name, propValue] of Object.entries(value)) {
    if (name !== "children") {
      props[name] = propValue;
    }
  }
  return props;
}
