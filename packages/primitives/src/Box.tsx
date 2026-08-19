import { createElement, type ReactElement, type ReactNode } from "react";

export function Box(props: { children?: ReactNode }): ReactElement {
  return createElement("box", null, props.children);
}
