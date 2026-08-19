import type { LayoutProps, ScreenLayoutProps } from "@react-trmnl/core";
import type { ReactNode } from "react";

export interface ContainerProps extends LayoutProps {
  children?: ReactNode;
}

export interface ScreenContainerProps extends ScreenLayoutProps {
  children?: ReactNode;
}
