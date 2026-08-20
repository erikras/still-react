import { createElement } from "react";
import { describe, expect, it } from "vitest";
import type { DeviceProfile } from "../device.js";
import { renderToArtifacts } from "../render.js";

const compactMonoDevice: DeviceProfile = {
  id: "compact-mono",
  width: 320,
  height: 200,
  pixelRatio: 1,
  colorMode: { type: "mono", bits: 1 },
  background: 170,
};

const compactGrayscaleDevice: DeviceProfile = {
  ...compactMonoDevice,
  id: "compact-grayscale",
  colorMode: { type: "grayscale", bits: 2 },
};

describe("device-aware rendering", () => {
  it("uses the profile dimensions, background, and default bit depth", async () => {
    const artifacts = await renderToArtifacts(
      createElement("screen", null, createElement("text", null, "Profile")),
      { device: compactMonoDevice },
    );

    expect(artifacts.layout.layout).toMatchObject({ width: 320, height: 200 });
    expect(artifacts.svg).toContain('width="320" height="200"');
    expect(artifacts.svg).toContain('fill="#aaaaaa"');
    expect(artifacts.png.readUInt32BE(16)).toBe(320);
    expect(artifacts.png.readUInt32BE(20)).toBe(200);
    expect(artifacts.png[24]).toBe(1);
  });

  it("allows an explicit PNG color mode to override the device default", async () => {
    const artifacts = await renderToArtifacts(createElement("screen"), {
      device: compactMonoDevice,
      colorMode: "2bit",
    });

    expect(artifacts.png[24]).toBe(2);
  });

  it("uses a 2-bit grayscale device mode when no override is provided", async () => {
    const artifacts = await renderToArtifacts(createElement("screen"), {
      device: compactGrayscaleDevice,
    });

    expect(artifacts.png[24]).toBe(2);
  });
});
