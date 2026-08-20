import type { ReactElement } from "react";
import type { ScreenNode } from "./host/types.js";
import { serializeMarkup } from "./markup/serialize.js";
import { renderWithReconciler } from "./reconciler/renderer.js";

export function renderToTree(element: ReactElement): ScreenNode {
  return renderWithReconciler(element);
}

export function renderToMarkup(element: ReactElement): string {
  return serializeMarkup(renderToTree(element));
}
