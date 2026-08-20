import type { ImageProps as CoreImageProps } from "@react-trmnl/core";
import { createElement, type ReactElement } from "react";

export type ImageProps = CoreImageProps;

export function Image(props: ImageProps): ReactElement {
  return createElement("image", props);
}
