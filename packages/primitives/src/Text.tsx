import { createElement, type ReactElement, type ReactNode } from "react";

export function Text(props: { children?: ReactNode }): ReactElement {
  return createElement("text", null, props.children);
}
