import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { create, openSync, type Font, type FontCollection } from "fontkit";
import type { FontWeight } from "./text/types.js";

export const BUNDLED_FONT_FAMILY = "Inter";

export interface RegisteredFontAsset {
  dataUri: string;
  filePath?: string;
}

export interface FontRegistration {
  family: string;
  src: string | Uint8Array;
  weight?: FontWeight;
}

type RegisteredFont = {
  family: string;
  font?: Font;
  src: string | Uint8Array;
  weight: FontWeight;
};

const FONT_WEIGHTS: readonly FontWeight[] = Object.freeze([
  100, 200, 300, 400, 500, 600, 700, 800, 900,
]);

const require = createRequire(import.meta.url);
const bundledFontPaths: Readonly<Record<FontWeight, string>> = Object.freeze({
  100: require.resolve("@expo-google-fonts/inter/100Thin/Inter_100Thin.ttf"),
  200: require.resolve(
    "@expo-google-fonts/inter/200ExtraLight/Inter_200ExtraLight.ttf",
  ),
  300: require.resolve("@expo-google-fonts/inter/300Light/Inter_300Light.ttf"),
  400: require.resolve("@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf"),
  500: require.resolve("@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf"),
  600: require.resolve(
    "@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf",
  ),
  700: require.resolve("@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf"),
  800: require.resolve(
    "@expo-google-fonts/inter/800ExtraBold/Inter_800ExtraBold.ttf",
  ),
  900: require.resolve("@expo-google-fonts/inter/900Black/Inter_900Black.ttf"),
});
const registry = new Map<string, RegisteredFont>();
const assetCache = new Map<string, Promise<RegisteredFontAsset>>();

for (const weight of FONT_WEIGHTS) {
  setRegistration({
    family: BUNDLED_FONT_FAMILY,
    src: bundledFontPaths[weight],
    weight,
  });
}

/** Registers an exact family/weight pair without consulting system fonts. */
export function registerFont({
  family,
  src,
  weight = 400,
}: FontRegistration): void {
  if (typeof family !== "string" || family.trim().length === 0) {
    throw new Error("Font family must be a non-empty string.");
  }
  if (!isFontWeight(weight)) {
    throw new Error(
      `Font weight must be one of ${FONT_WEIGHTS.join(", ")}; received ${String(weight)}.`,
    );
  }
  const hasFontSource =
    typeof src === "string"
      ? src.length > 0
      : src instanceof Uint8Array && src.byteLength > 0;
  if (!hasFontSource) {
    throw new Error("Font src must be a non-empty path or font data.");
  }

  const registration: RegisteredFont = {
    family,
    src: typeof src === "string" ? src : Uint8Array.from(src),
    weight,
  };
  registration.font = loadFont(registration);
  setRegistration(registration);
}

export function getRegisteredFont(family: string, weight: FontWeight): Font {
  const registration = getRegistration(family, weight);

  registration.font ??= loadFont(registration);
  return registration.font;
}

/** Loads the exact registered source so the SVG backend can embed it. */
export function loadRegisteredFontAsset(
  family: string,
  weight: FontWeight,
): Promise<RegisteredFontAsset> {
  // Resolve through the same lookup as measurement so missing faces have one
  // consistent, renderer-specific error.
  const registration = getRegistration(family, weight);
  registration.font ??= loadFont(registration);
  const key = fontKey(family, weight);
  let asset = assetCache.get(key);
  if (asset === undefined) {
    asset = loadFontAsset(registration);
    assetCache.set(key, asset);
  }
  return asset;
}

function getRegistration(family: string, weight: FontWeight): RegisteredFont {
  const registration = registry.get(fontKey(family, weight));
  if (registration === undefined) {
    throw new Error(
      `<Text> could not be laid out because font "${family}" weight ${weight} has not been registered.`,
    );
  }
  return registration;
}

function setRegistration(registration: RegisteredFont): void {
  const key = fontKey(registration.family, registration.weight);
  registry.set(key, registration);
  assetCache.delete(key);
}

async function loadFontAsset(
  registration: RegisteredFont,
): Promise<RegisteredFontAsset> {
  const bytes =
    typeof registration.src === "string"
      ? await readFile(registration.src)
      : Buffer.from(
          registration.src.buffer,
          registration.src.byteOffset,
          registration.src.byteLength,
        );
  const mimeType =
    typeof registration.src === "string" &&
    registration.src.toLowerCase().endsWith(".otf")
      ? "font/otf"
      : "font/ttf";

  return {
    dataUri: `data:${mimeType};base64,${bytes.toString("base64")}`,
    ...(typeof registration.src === "string"
      ? { filePath: registration.src }
      : {}),
  };
}

function loadFont(registration: RegisteredFont): Font {
  try {
    const loaded =
      typeof registration.src === "string"
        ? openSync(registration.src)
        : create(
            Buffer.from(
              registration.src.buffer,
              registration.src.byteOffset,
              registration.src.byteLength,
            ),
          );

    if (isFontCollection(loaded)) {
      throw new Error(
        "font collections are not supported; register a single font file",
      );
    }
    return loaded;
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(
      `<Text> could not load font "${registration.family}" weight ${registration.weight}: ${detail}`,
      { cause: error },
    );
  }
}

function isFontCollection(value: Font | FontCollection): value is FontCollection {
  return "fonts" in value;
}

function fontKey(family: string, weight: FontWeight): string {
  return `${family}\u0000${weight}`;
}

function isFontWeight(value: number): value is FontWeight {
  return FONT_WEIGHTS.some((weight) => weight === value);
}
