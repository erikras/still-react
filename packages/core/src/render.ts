import type { ReactElement } from "react";
import { assertDeviceProfile } from "./device.js";
import type { DeviceProfile } from "./device.js";
import {
  BUNDLED_FONT_FAMILY,
  loadRegisteredFontAsset,
} from "./font.js";
import type { ScreenNode } from "./host/types.js";
import { loadLocalImageAssets } from "./image/loadLocalImages.js";
import { layoutTree } from "./layout/layoutTree.js";
import { serializeMarkup } from "./markup/serialize.js";
import type {
  LaidOutHostNode,
  LaidOutScreenNode,
  LayoutSize,
} from "./layout/types.js";
import type {
  DitherMode,
  PngColorMode,
} from "./raster/epaper.js";
import { rasterizeSvgToPng } from "./raster/rasterize.js";
import { renderWithReconciler } from "./reconciler/renderer.js";
import { serializeSvg } from "./svg/serialize.js";
import type { SvgFontFace, SvgRenderOptions } from "./svg/types.js";
import { textStyleFromHostProps } from "./text/measureText.js";
import type { FontWeight } from "./text/types.js";

export interface PngRenderOptions extends SvgRenderOptions {
  /** Output bit depth. Defaults to the device mode, or 1-bit without a device. */
  colorMode?: PngColorMode;
  /** Ordered dithering applied during final quantization. Defaults to none. */
  dither?: DitherMode;
  /** Integer luminance cutoff from 0 to 255 for 1-bit output. Defaults to 128. */
  threshold?: number;
}

export interface RenderArtifacts {
  /** The reconciler output before layout. */
  tree: ScreenNode;
  /** The serializable, fully laid-out scene. */
  layout: LaidOutScreenNode;
  /** The SVG used to produce `png`. */
  svg: string;
  /** A diagnostic SVG with every node's layout bounds. */
  debugSvg: string;
  /** The final device-ready image. */
  png: Buffer;
}

export type { DitherMode, PngColorMode };

export function renderToTree(element: ReactElement): ScreenNode {
  return renderWithReconciler(element);
}

export function renderToMarkup(element: ReactElement): string {
  return serializeMarkup(renderToTree(element));
}

export function renderToLayout(
  element: ReactElement,
  screenSize?: LayoutSize,
): LaidOutScreenNode {
  return layoutTree(renderToTree(element), screenSize);
}

export async function renderToSvg(
  element: ReactElement,
  options: SvgRenderOptions = {},
): Promise<string> {
  const scene = await prepareRenderScene(element, options.device);
  return serializeSvg(scene.layout, scene.fontFaces, options, scene.imageAssets);
}

export async function renderToPng(
  element: ReactElement,
  options: PngRenderOptions = {},
): Promise<Buffer> {
  const scene = await prepareRenderScene(element, options.device);
  const resolvedOptions = resolvePngOptions(options);
  const svg = serializeSvg(
    scene.layout,
    scene.fontFaces,
    resolvedOptions,
    scene.imageAssets,
  );
  return rasterizeSvgToPng(
    svg,
    scene.fontFilePaths,
    scene.layout.layout.width,
    scene.layout.layout.height,
    resolvedOptions,
  );
}

/**
 * Produces the final frame and the serializable intermediates from one React
 * render. This keeps CLI diagnostics consistent with the image they describe.
 */
export async function renderToArtifacts(
  element: ReactElement,
  options: PngRenderOptions = {},
): Promise<RenderArtifacts> {
  const scene = await prepareRenderScene(element, options.device);
  const resolvedOptions = resolvePngOptions(options);
  const svg = serializeSvg(
    scene.layout,
    scene.fontFaces,
    resolvedOptions,
    scene.imageAssets,
  );
  const debugSvg = options.debug
    ? svg
    : serializeSvg(
        scene.layout,
        scene.fontFaces,
        { ...options, debug: true },
        scene.imageAssets,
      );
  const png = await rasterizeSvgToPng(
    svg,
    scene.fontFilePaths,
    scene.layout.layout.width,
    scene.layout.layout.height,
    resolvedOptions,
  );

  return {
    tree: scene.tree,
    layout: scene.layout,
    svg,
    debugSvg,
    png,
  };
}

async function prepareRenderScene(
  element: ReactElement,
  device?: DeviceProfile,
): Promise<{
  tree: ScreenNode;
  layout: LaidOutScreenNode;
  fontFaces: SvgFontFace[];
  fontFilePaths: string[];
  imageAssets: Awaited<ReturnType<typeof loadLocalImageAssets>>;
}> {
  if (device !== undefined) {
    assertDeviceProfile(device);
  }
  const tree = renderToTree(element);
  const layout = layoutTree(
    tree,
    device === undefined
      ? undefined
      : { width: device.width, height: device.height },
  );
  const requests = collectFontRequests(layout);
  const [fonts, imageAssets] = await Promise.all([
    Promise.all(
      requests.map(async (request) => ({
        request,
        asset: await loadRegisteredFontAsset(request.family, request.weight),
      })),
    ),
    loadLocalImageAssets(layout),
  ]);
  const fontFaces: SvgFontFace[] = fonts.map(({ request, asset }) => ({
    ...request,
    dataUri: asset.dataUri,
  }));
  const fontFilePaths = [
    ...new Set(
      fonts.flatMap(({ asset }) =>
        asset.filePath === undefined ? [] : [asset.filePath],
      ),
    ),
  ];

  return {
    tree,
    layout,
    fontFaces,
    fontFilePaths,
    imageAssets,
  };
}

function resolvePngOptions(options: PngRenderOptions): PngRenderOptions {
  if (options.colorMode !== undefined || options.device === undefined) {
    return options;
  }
  return {
    ...options,
    colorMode: options.device.colorMode.bits === 1 ? "1bit" : "2bit",
  };
}

function collectFontRequests(
  root: LaidOutScreenNode,
): Array<{ family: string; weight: FontWeight }> {
  const requests = new Map<string, { family: string; weight: FontWeight }>();
  visit(root);
  return [...requests.values()];

  function visit(node: LaidOutHostNode): void {
    if (node.kind === "text") {
      if (node.measurement.lines.length === 0) {
        return;
      }
      const style = textStyleFromHostProps(node.props);
      const family = style.family ?? BUNDLED_FONT_FAMILY;
      const weight = style.weight ?? 400;
      requests.set(`${family}\u0000${weight}`, { family, weight });
      return;
    }
    if (node.kind === "image" || node.kind === "divider") {
      return;
    }
    for (const child of node.children) {
      visit(child);
    }
  }
}
