import { createElement, type ReactElement, type ReactNode } from "react";

export function Column(props: { children?: ReactNode }): ReactElement {
  return createElement("column", null, props.children);
}
