import { createElement, type ReactElement } from "react";
import type { ScreenContainerProps } from "./types.js";

export type ScreenProps = ScreenContainerProps;

export function Screen({ children, ...layoutProps }: ScreenProps): ReactElement {
  return createElement("screen", layoutProps, children);
}
