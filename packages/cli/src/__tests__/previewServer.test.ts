import { afterEach, describe, expect, it } from "vitest";
import { PreviewServer } from "../previewServer.js";
import type { RenderedFrame } from "../types.js";

let activeServer: PreviewServer | undefined;

afterEach(async () => {
  await activeServer?.close();
  activeServer = undefined;
});

describe("PreviewServer", () => {
  it("serves the preview, status, and exact raw frame with no-cache headers", async () => {
    const server = new PreviewServer("/project/Dashboard.tsx");
    activeServer = server;
    const port = await server.listen("127.0.0.1", 0);

    const pendingFrame = await fetch(`http://127.0.0.1:${port}/screen.png`);
    expect(pendingFrame.status).toBe(503);

    server.setFrame(fakeFrame());
    const [preview, status, png, svg, missing] = await Promise.all([
      fetch(`http://127.0.0.1:${port}/`),
      fetch(`http://127.0.0.1:${port}/status`),
      fetch(`http://127.0.0.1:${port}/screen.png`),
      fetch(`http://127.0.0.1:${port}/screen.svg`),
      fetch(`http://127.0.0.1:${port}/missing`),
    ]);

    expect(await preview.text()).toContain("Dashboard.tsx");
    expect(await status.json()).toMatchObject({
      phase: "ready",
      version: 1,
      hasFrame: true,
      width: 800,
      height: 480,
    });
    expect(png.headers.get("content-type")).toBe("image/png");
    expect(png.headers.get("cache-control")).toBe("no-cache");
    expect(Buffer.from(await png.arrayBuffer())).toEqual(Buffer.from("png-frame"));
    expect(await svg.text()).toBe("<svg>frame</svg>");
    expect(missing.status).toBe(404);
  });
});

function fakeFrame(): RenderedFrame {
  return {
    tree: { kind: "screen", children: [] },
    layout: {
      kind: "screen",
      children: [],
      layout: { x: 0, y: 0, width: 800, height: 480 },
    },
    svg: "<svg>frame</svg>",
    debugSvg: "<svg>debug</svg>",
    png: Buffer.from("png-frame"),
    durationMs: 12,
  };
}
