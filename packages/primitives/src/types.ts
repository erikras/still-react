import type {
  ContainerVisualProps,
  DividerVisualProps,
  LayoutProps,
  ScreenLayoutProps,
} from "@react-trmnl/core";
import type { ReactNode } from "react";

export interface ContainerProps extends LayoutProps, ContainerVisualProps {
  children?: ReactNode;
}

export interface ScreenContainerProps
  extends ScreenLayoutProps,
    ContainerVisualProps {
  children?: ReactNode;
}

export type DividerProps = LayoutProps & DividerVisualProps;
