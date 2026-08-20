import { readFile } from "node:fs/promises";
import { isAbsolute, resolve } from "node:path";
import type {
  LaidOutHostNode,
  LaidOutScreenNode,
} from "../layout/types.js";
import { imagePropsFromHostProps } from "./props.js";
import type {
  EmbeddedImageAsset,
  EmbeddedImageAssets,
} from "./types.js";

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const URL_SCHEME = /^[a-z][a-z\d+.-]*:/iu;

export async function loadLocalImageAssets(
  root: LaidOutScreenNode,
): Promise<EmbeddedImageAssets> {
  const sources = collectImageSources(root);
  const assets = await Promise.all(
    sources.map(async (src) => [src, await loadLocalImage(src)] as const),
  );
  return new Map(assets);
}

async function loadLocalImage(src: string): Promise<EmbeddedImageAsset> {
  if (!isAbsolute(src) && URL_SCHEME.test(src)) {
    throw new Error(
      `Image src must be a local file path; URL sources are not supported: ${JSON.stringify(src)}.`,
    );
  }

  const filePath = isAbsolute(src) ? src : resolve(process.cwd(), src);
  let bytes: Buffer;
  try {
    bytes = await readFile(filePath);
  } catch (error) {
    throw new Error(`Could not load local image ${JSON.stringify(src)}.`, {
      cause: error,
    });
  }

  const mimeType = detectImageMimeType(bytes, src);
  return {
    mimeType,
    dataUri: `data:${mimeType};base64,${bytes.toString("base64")}`,
  };
}

function collectImageSources(root: LaidOutScreenNode): string[] {
  const sources = new Set<string>();
  visit(root);
  return [...sources];

  function visit(node: LaidOutHostNode): void {
    if (node.kind === "image") {
      sources.add(imagePropsFromHostProps(node.props).src);
      return;
    }
    if (node.kind === "text" || node.kind === "divider") {
      return;
    }
    for (const child of node.children) {
      visit(child);
    }
  }
}

function detectImageMimeType(
  bytes: Buffer,
  src: string,
): EmbeddedImageAsset["mimeType"] {
  if (
    bytes.length >= PNG_SIGNATURE.length &&
    bytes.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)
  ) {
    return "image/png";
  }
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return "image/jpeg";
  }
  throw new Error(
    `Local image ${JSON.stringify(src)} must contain PNG or JPEG data.`,
  );
}
