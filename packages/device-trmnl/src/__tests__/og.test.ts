import { describe, expect, it } from "vitest";
import { assertDeviceProfile } from "@react-trmnl/core";
import { trmnlOg, trmnlOgMono } from "../og.js";

describe("TRMNL OG device profiles", () => {
  it("describes the native 2-bit display and its compatibility variant", () => {
    expect(() => assertDeviceProfile(trmnlOg)).not.toThrow();
    expect(() => assertDeviceProfile(trmnlOgMono)).not.toThrow();
    expect(trmnlOg).toMatchObject({
      id: "trmnl-og",
      width: 800,
      height: 480,
      pixelRatio: 1,
      colorMode: { type: "grayscale", bits: 2 },
      background: 255,
    });
    expect(trmnlOgMono.colorMode).toEqual({ type: "mono", bits: 1 });
  });
});
