import { createElement, type ReactElement } from "react";
import type { ContainerProps } from "./types.js";

export type BoxProps = ContainerProps;

export function Box({ children, ...layoutProps }: BoxProps): ReactElement {
  return createElement("box", layoutProps, children);
}
