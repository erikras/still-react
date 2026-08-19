import { Resvg } from "@resvg/resvg-js";
import { BUNDLED_FONT_FAMILY } from "../font.js";
import { FRAME_HEIGHT, FRAME_WIDTH } from "../svg/serialize.js";

export async function rasterizeSvgToPng(svg: string, fontFilePath: string): Promise<Buffer> {
  const renderer = new Resvg(svg, {
    background: "#ffffff",
    fitTo: { mode: "original" },
    font: {
      defaultFontFamily: BUNDLED_FONT_FAMILY,
      fontFiles: [fontFilePath],
      loadSystemFonts: false,
    },
    textRendering: 2,
  });
  const image = renderer.render();

  if (image.width !== FRAME_WIDTH || image.height !== FRAME_HEIGHT) {
    throw new Error(
      `Rasterizer produced ${image.width}x${image.height}; expected ${FRAME_WIDTH}x${FRAME_HEIGHT}.`,
    );
  }

  return image.asPng();
}
