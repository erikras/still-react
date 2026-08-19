import type { ReactElement } from "react";
import { loadBundledFont } from "./font.js";
import type { ScreenNode } from "./host/types.js";
import { layoutTree } from "./layout/layoutTree.js";
import type { LaidOutScreenNode, LayoutSize } from "./layout/types.js";
import { rasterizeSvgToPng } from "./raster/rasterize.js";
import { renderWithReconciler } from "./reconciler/renderer.js";
import { serializeSvg } from "./svg/serialize.js";

export function renderToTree(element: ReactElement): ScreenNode {
  return renderWithReconciler(element);
}

export function renderToLayout(
  element: ReactElement,
  screenSize?: LayoutSize,
): LaidOutScreenNode {
  return layoutTree(renderToTree(element), screenSize);
}

export async function renderToSvg(element: ReactElement): Promise<string> {
  const [tree, font] = await Promise.all([renderToTree(element), loadBundledFont()]);
  return serializeSvg(tree, font.dataUri);
}

export async function renderToPng(element: ReactElement): Promise<Buffer> {
  const [tree, font] = await Promise.all([renderToTree(element), loadBundledFont()]);
  const svg = serializeSvg(tree, font.dataUri);
  return rasterizeSvgToPng(svg, font.filePath);
}
