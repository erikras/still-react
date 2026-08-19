import { BUNDLED_FONT_FAMILY } from "../font.js";
import type { ScreenNode } from "../host/types.js";

export const FRAME_WIDTH = 800;
export const FRAME_HEIGHT = 480;

export function serializeSvg(root: ScreenNode, fontDataUri: string): string {
  const text = root.children[0]?.text;
  const textElement =
    text === undefined
      ? ""
      : `\n  <text x="400" y="240" text-anchor="middle" dominant-baseline="middle" font-family="${BUNDLED_FONT_FAMILY}" font-size="48" font-weight="400" fill="#000000">${escapeXml(text)}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${FRAME_WIDTH}" height="${FRAME_HEIGHT}" viewBox="0 0 ${FRAME_WIDTH} ${FRAME_HEIGHT}">
  <style>@font-face{font-family:'${BUNDLED_FONT_FAMILY}';src:url('${fontDataUri}') format('truetype');font-style:normal;font-weight:400;}</style>
  <rect x="0" y="0" width="${FRAME_WIDTH}" height="${FRAME_HEIGHT}" fill="#ffffff"/>${textElement}
</svg>`;
}

function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&apos;";
    }
  });
}
