import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";

export const BUNDLED_FONT_FAMILY = "Inter";

export interface BundledFont {
  dataUri: string;
  filePath: string;
}

const require = createRequire(import.meta.url);
const fontFilePath = require.resolve("@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf");
let bundledFont: Promise<BundledFont> | undefined;

export function loadBundledFont(): Promise<BundledFont> {
  bundledFont ??= readFile(fontFilePath).then((font) => ({
    dataUri: `data:font/ttf;base64,${font.toString("base64")}`,
    filePath: fontFilePath,
  }));
  return bundledFont;
}
