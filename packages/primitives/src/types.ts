import type {
  ContainerVisualProps,
  DividerVisualProps,
  LayoutProps,
  ScreenLayoutProps,
  ScreenVisualProps,
} from "@react-trmnl/core";
import type { ReactNode } from "react";

export interface ContainerProps extends LayoutProps, ContainerVisualProps {
  children?: ReactNode;
}

export interface ScreenContainerProps
  extends ScreenLayoutProps,
    ScreenVisualProps {
  children?: ReactNode;
}

export type DividerProps = LayoutProps & DividerVisualProps;
