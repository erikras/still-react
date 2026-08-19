import { createElement, type ReactElement } from "react";
import type { ContainerProps } from "./types.js";

export type RowProps = ContainerProps;

export function Row({ children, ...layoutProps }: RowProps): ReactElement {
  return createElement("row", layoutProps, children);
}
