import type { LayoutProps } from "../props.js";

export type ImageFit = "contain" | "cover";

export interface ImageProps extends LayoutProps {
  src: string;
  fit?: ImageFit;
}
