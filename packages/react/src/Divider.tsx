import { createElement, type ReactElement } from "react";
import type { DividerProps as PrimitiveDividerProps } from "./types.js";

export type DividerProps = PrimitiveDividerProps;

export function Divider(props: DividerProps): ReactElement {
  return createElement("divider", props);
}
