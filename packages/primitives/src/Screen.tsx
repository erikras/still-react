import { createElement, type ReactElement, type ReactNode } from "react";

export function Screen(props: { children?: ReactNode }): ReactElement {
  return createElement("screen", null, props.children);
}
