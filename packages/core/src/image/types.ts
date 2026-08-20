import type { LayoutProps } from "../layout/types.js";

export type ImageFit = "contain" | "cover";

export interface ImageProps extends LayoutProps {
  src: string;
  fit?: ImageFit;
}

export interface EmbeddedImageAsset {
  mimeType: "image/png" | "image/jpeg";
  dataUri: string;
}

export type EmbeddedImageAssets = ReadonlyMap<string, EmbeddedImageAsset>;
