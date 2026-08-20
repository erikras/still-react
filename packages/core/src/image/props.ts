import type { HostProps } from "../host/types.js";
import type { ImageFit } from "./types.js";

export function imagePropsFromHostProps(props: HostProps | undefined): {
  src: string;
  fit: ImageFit;
} {
  const src = props?.src;
  if (typeof src !== "string" || src.trim().length === 0) {
    throw new Error("Image src must be a non-empty local file path.");
  }

  const fit = props?.fit ?? "contain";
  if (fit !== "contain" && fit !== "cover") {
    throw new Error("Image fit must be one of contain, cover.");
  }

  return { src, fit };
}
