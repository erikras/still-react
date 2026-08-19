import { createElement, type ReactElement, type ReactNode } from "react";

export function Row(props: { children?: ReactNode }): ReactElement {
  return createElement("row", null, props.children);
}
