import { Resvg } from "@resvg/resvg-js";
import { BUNDLED_FONT_FAMILY } from "../font.js";
import { encodeGrayscalePng } from "./encodePng.js";
import {
  quantizeLuminance,
  rgbaToLuminance,
  type EpaperOutputOptions,
} from "./epaper.js";

export async function rasterizeSvgToPng(
  svg: string,
  fontFilePaths: string[],
  expectedWidth: number,
  expectedHeight: number,
  options: EpaperOutputOptions = {},
): Promise<Buffer> {
  const renderer = new Resvg(svg, {
    background: "#ffffff",
    fitTo: { mode: "original" },
    font: {
      defaultFontFamily: BUNDLED_FONT_FAMILY,
      fontFiles: fontFilePaths,
      loadSystemFonts: false,
    },
    textRendering: 2,
  });
  const image = renderer.render();

  if (image.width !== expectedWidth || image.height !== expectedHeight) {
    throw new Error(
      `Rasterizer produced ${image.width}x${image.height}; expected ${expectedWidth}x${expectedHeight}.`,
    );
  }

  const luminance = rgbaToLuminance(
    image.pixels,
    image.width,
    image.height,
  );
  const quantized = quantizeLuminance(luminance, image.width, options);
  return encodeGrayscalePng(
    quantized.pixels,
    image.width,
    image.height,
    quantized.bitDepth,
  );
}
