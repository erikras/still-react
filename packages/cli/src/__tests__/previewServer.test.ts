import { afterEach, describe, expect, it } from "vitest";
import { PreviewServer } from "../previewServer.js";
import type { RenderedFrame } from "../types.js";

let activeServer: PreviewServer | undefined;

afterEach(async () => {
  await activeServer?.close();
  activeServer = undefined;
});

describe("PreviewServer", () => {
  it("serves the exact cached frame with Alias-friendly response headers", async () => {
    const server = new PreviewServer("/project/Dashboard.tsx", {
      retryAfterSeconds: 900,
    });
    activeServer = server;
    const port = await server.listen("127.0.0.1", 0);

    const pendingFrame = await fetch(`http://127.0.0.1:${port}/screen.png`);
    expect(pendingFrame.status).toBe(503);
    expect(pendingFrame.headers.get("retry-after")).toBe("900");

    server.setFrame(fakeFrame(), new Date("2026-08-20T12:34:56.000Z"));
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
    expect(png.headers.get("content-length")).toBe(
      String(Buffer.byteLength("png-frame")),
    );
    expect(png.headers.get("etag")).toMatch(/^"[A-Za-z0-9_-]+"$/);
    expect(png.headers.get("last-modified")).toBe(
      "Thu, 20 Aug 2026 12:34:56 GMT",
    );
    expect(Buffer.from(await png.arrayBuffer())).toEqual(Buffer.from("png-frame"));
    expect(await svg.text()).toBe("<svg>frame</svg>");
    expect(missing.status).toBe(404);

    const [byEtag, byDate, head] = await Promise.all([
      fetch(`http://127.0.0.1:${port}/screen.png`, {
        headers: { "If-None-Match": png.headers.get("etag") as string },
      }),
      fetch(`http://127.0.0.1:${port}/screen.png`, {
        headers: {
          "If-Modified-Since": png.headers.get("last-modified") as string,
        },
      }),
      fetch(`http://127.0.0.1:${port}/screen.png`, { method: "HEAD" }),
    ]);
    expect(byEtag.status).toBe(304);
    expect(byDate.status).toBe(304);
    expect(head.status).toBe(200);
    expect(head.headers.get("content-length")).toBe(
      String(Buffer.byteLength("png-frame")),
    );
    expect(await head.text()).toBe("");

    const nextFrame = fakeFrame();
    nextFrame.png = Buffer.from("new-png-frame");
    server.setFrame(nextFrame, new Date("2026-08-20T12:35:56.000Z"));
    const refreshed = await fetch(`http://127.0.0.1:${port}/screen.png`, {
      headers: { "If-None-Match": png.headers.get("etag") as string },
    });
    expect(refreshed.status).toBe(200);
    expect(refreshed.headers.get("etag")).not.toBe(png.headers.get("etag"));
    expect(Buffer.from(await refreshed.arrayBuffer())).toEqual(
      Buffer.from("new-png-frame"),
    );
  });

  it("keeps serving the last good frame while a refresh reports an error", async () => {
    const server = new PreviewServer("/project/Dashboard.tsx");
    activeServer = server;
    const port = await server.listen("127.0.0.1", 0);
    server.setFrame(fakeFrame());
    server.markRendering();
    server.setError("refresh failed");

    const [png, status] = await Promise.all([
      fetch(`http://127.0.0.1:${port}/screen.png`),
      fetch(`http://127.0.0.1:${port}/status`),
    ]);

    expect(png.status).toBe(200);
    expect(Buffer.from(await png.arrayBuffer())).toEqual(Buffer.from("png-frame"));
    expect(await status.json()).toMatchObject({
      phase: "error",
      hasFrame: true,
      error: "refresh failed",
    });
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
