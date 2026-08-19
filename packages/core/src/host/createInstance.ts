import type { HostInstance, HostType, RawTextInstance } from "./types.js";

export function createInstance(type: string): HostInstance {
  if (!isHostType(type)) {
    throw new Error(
      `Unsupported host primitive <${type}>. Milestone 0 supports only <Screen> and <Text>.`,
    );
  }

  return { kind: type, children: [] };
}

export function createTextInstance(text: string): RawTextInstance {
  return { kind: "raw-text", text };
}

function isHostType(type: string): type is HostType {
  return type === "screen" || type === "text";
}
