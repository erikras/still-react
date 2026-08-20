import type { DeviceProfile } from "@react-trmnl/core";

/** TRMNL OG profile for firmware that supports native 2-bit PNG frames. */
export const trmnlOg = Object.freeze({
  id: "trmnl-og",
  width: 800,
  height: 480,
  pixelRatio: 1,
  colorMode: Object.freeze({ type: "grayscale", bits: 2 }),
  background: 255,
} satisfies DeviceProfile);

/** 1-bit TRMNL OG profile for the broadest firmware compatibility. */
export const trmnlOgMono = Object.freeze({
  ...trmnlOg,
  id: "trmnl-og-mono",
  colorMode: Object.freeze({ type: "mono", bits: 1 }),
} satisfies DeviceProfile);
