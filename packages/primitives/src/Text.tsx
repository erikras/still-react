import type { TextProps as CoreTextProps } from "@react-trmnl/core";
import { createElement, type ReactElement, type ReactNode } from "react";

export interface TextProps extends CoreTextProps {
  children?: ReactNode;
}

export function Text({ children, ...props }: TextProps): ReactElement {
  return createElement("text", props, children);
}
