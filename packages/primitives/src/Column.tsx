import { createElement, type ReactElement } from "react";
import type { ContainerProps } from "./types.js";

export type ColumnProps = ContainerProps;

export function Column({ children, ...layoutProps }: ColumnProps): ReactElement {
  return createElement("column", layoutProps, children);
}
