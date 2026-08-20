import { createServer, type Server } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { createByosAdapter, type ByosAdapter } from "../index.js";

const DEVICE_ID = "AA:BB:CC:DD:EE:FF";
const ACCESS_TOKEN = "test-access-token";
const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

let activeServer: Server | undefined;

afterEach(async () => {
  if (activeServer?.listening) {
    await new Promise<void>((resolve, reject) => {
      activeServer?.close((error) =>
        error === undefined ? resolve() : reject(error),
      );
    });
  }
  activeServer = undefined;
});

describe("createByosAdapter", () => {
  it("serves the minimal one-device BYOS flow for the latest PNG", async () => {
    const { adapter, baseUrl } = await listen();

    const pending = await fetch(`${baseUrl}/api/display`, {
      headers: authorizedHeaders(),
    });
    expect(pending.status).toBe(503);
    expect(pending.headers.get("retry-after")).toBe("600");

    const firstPng = pngBytes("first frame");
    const firstFrame = adapter.setFrame(
      firstPng,
      new Date("2026-08-20T12:34:56.000Z"),
    );

    const [setup, display, image, head, log, missing] = await Promise.all([
      fetch(`${baseUrl}/api/setup`, { headers: { ID: DEVICE_ID } }),
      fetch(`${baseUrl}/api/display`, { headers: authorizedHeaders() }),
      fetch(`${baseUrl}/screen.png`),
      fetch(`${baseUrl}/screen.png`, { method: "HEAD" }),
      fetch(`${baseUrl}/api/log`, {
        method: "POST",
        headers: { ...authorizedHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ logs: [{ message: "test device log" }] }),
      }),
      fetch(`${baseUrl}/not-byos`),
    ]);

    expect(setup.status).toBe(200);
    expect(await setup.json()).toEqual({
      status: 200,
      api_key: ACCESS_TOKEN,
      friendly_id: "TRMNL",
      image_url: `${baseUrl}/screen.png`,
      filename: firstFrame.filename,
      message: "Device successfully registered",
    });
    expect(await display.json()).toEqual({
      status: 0,
      image_url: `${baseUrl}/screen.png`,
      filename: firstFrame.filename,
      refresh_rate: 600,
      reset_firmware: false,
      update_firmware: false,
      firmware_url: "",
      special_function: "none",
    });
    expect(image.status).toBe(200);
    expect(image.headers.get("content-type")).toBe("image/png");
    expect(image.headers.get("content-length")).toBe(String(firstPng.byteLength));
    expect(image.headers.get("cache-control")).toBe("no-cache");
    expect(image.headers.get("etag")).toMatch(/^"[A-Za-z0-9_-]+"$/);
    expect(image.headers.get("last-modified")).toBe(
      "Thu, 20 Aug 2026 12:34:56 GMT",
    );
    expect(Buffer.from(await image.arrayBuffer())).toEqual(firstPng);
    expect(head.status).toBe(200);
    expect(head.headers.get("content-length")).toBe(String(firstPng.byteLength));
    expect(await head.text()).toBe("");
    expect(log.status).toBe(204);
    expect(missing.status).toBe(404);

    const sameFrame = adapter.setFrame(pngBytes("first frame"));
    const nextFrame = adapter.setFrame(pngBytes("second frame"));
    expect(sameFrame.filename).toBe(firstFrame.filename);
    expect(nextFrame.filename).not.toBe(firstFrame.filename);
  });

  it("rejects unknown devices and bad tokens without exposing credentials", async () => {
    const { adapter, baseUrl } = await listen();
    adapter.setFrame(pngBytes("frame"));

    const [unknownDevice, wrongToken, missingToken, wrongLogMethod] =
      await Promise.all([
        fetch(`${baseUrl}/api/setup`, { headers: { ID: "unknown-device" } }),
        fetch(`${baseUrl}/api/display`, {
          headers: { ID: DEVICE_ID, "Access-Token": "wrong-token" },
        }),
        fetch(`${baseUrl}/api/display`, { headers: { ID: DEVICE_ID } }),
        fetch(`${baseUrl}/api/log`, {
          method: "GET",
          headers: authorizedHeaders(),
        }),
      ]);

    for (const response of [unknownDevice, wrongToken, missingToken]) {
      expect(response.status).toBe(401);
      expect(await response.text()).not.toContain(ACCESS_TOKEN);
    }
    expect(wrongLogMethod.status).toBe(405);
    expect(wrongLogMethod.headers.get("allow")).toBe("POST");
  });

  it("validates configuration and only accepts PNG frames", () => {
    expect(() =>
      createByosAdapter({
        deviceId: DEVICE_ID,
        accessToken: ACCESS_TOKEN,
        publicBaseUrl: "file:///tmp/frame.png",
      }),
    ).toThrow("publicBaseUrl must use HTTP or HTTPS");
    expect(() =>
      createByosAdapter({
        deviceId: DEVICE_ID,
        accessToken: ACCESS_TOKEN,
        publicBaseUrl: "https://example.test",
        imagePath: "/api/display",
      }),
    ).toThrow("imagePath cannot replace a BYOS API route");
    expect(() =>
      createByosAdapter({
        deviceId: DEVICE_ID,
        accessToken: ACCESS_TOKEN,
        publicBaseUrl: "https://example.test/byos?token=secret",
      }),
    ).toThrow("publicBaseUrl must be an origin");

    const adapter = createByosAdapter({
      deviceId: DEVICE_ID,
      accessToken: ACCESS_TOKEN,
      publicBaseUrl: "https://example.test",
    });
    expect(() => adapter.setFrame(Buffer.from("not a png"))).toThrow(
      "setFrame requires PNG bytes",
    );
  });
});

async function listen(): Promise<{ adapter: ByosAdapter; baseUrl: string }> {
  let adapter: ByosAdapter | undefined;
  activeServer = createServer((request, response) => {
    if (adapter === undefined || !adapter.handleRequest(request, response)) {
      response.writeHead(404, { "Content-Type": "text/plain" });
      response.end("Not found\n");
    }
  });
  await new Promise<void>((resolve, reject) => {
    activeServer?.once("error", reject);
    activeServer?.listen(0, "127.0.0.1", resolve);
  });
  const address = activeServer.address();
  if (address === null || typeof address === "string") {
    throw new Error("Expected the test server to listen on TCP.");
  }

  const baseUrl = `http://127.0.0.1:${address.port}`;
  adapter = createByosAdapter({
    deviceId: DEVICE_ID,
    accessToken: ACCESS_TOKEN,
    publicBaseUrl: baseUrl,
    refreshRateSeconds: 600,
  });
  return { adapter, baseUrl };
}

function authorizedHeaders(): Record<string, string> {
  return { ID: DEVICE_ID, "Access-Token": ACCESS_TOKEN };
}

function pngBytes(label: string): Buffer {
  return Buffer.concat([Buffer.from(PNG_SIGNATURE), Buffer.from(label)]);
}
