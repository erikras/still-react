import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, request } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CliError } from "../errors.js";
import {
  sseMessage,
  startPreviewServer,
  type PaintReport,
  type PreviewServer,
  type PreviewServerOptions,
} from "../devServer.js";
import type { FrameworkAssets } from "../trmnlFramework.js";
import { openEvents } from "./sse.js";

const cleanups: Array<() => Promise<void>> = [];

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) {
    await cleanup();
  }
});

describe("startPreviewServer", () => {
  it("serves the page, the screen document, and cached Framework assets", async () => {
    const framework = await frameworkDirectory();
    const server = await start({ framework });

    const page = await get(server, "/");
    const screen = await get(server, "/__still/screen");
    const css = await get(server, "/__still/framework/3.4.7/plugins.css");
    const cached = await get(server, "/__still/framework/3.4.7/plugins.css", {
      "if-none-match": css.headers.get("etag") ?? "",
    });
    const font = await get(server, "/fonts/TRMNL16-Bold.woff2");

    expect({
      page: {
        status: page.status,
        type: page.headers.get("content-type"),
        cache: page.headers.get("cache-control"),
        title: /<title>([^<]*)<\/title>/u.exec(page.body)?.[1],
        disabledLayout: page.body.includes('data-layout="quadrant" title="Quadrant: no Quadrant.tsx" disabled'),
        configEscaped: !page.body.includes("</script><script>alert(1)"),
      },
      screen: {
        status: screen.status,
        css: screen.body.includes('<link rel="stylesheet" href="/__still/framework/3.4.7/plugins.css">'),
        js: screen.body.includes('<script src="/__still/framework/3.4.7/plugins.js"></script>'),
        body: screen.body.includes('<body class="environment trmnl">'),
      },
      css: {
        status: css.status,
        type: css.headers.get("content-type"),
        cache: css.headers.get("cache-control"),
        body: css.body,
      },
      cachedStatus: cached.status,
      font: { status: font.status, type: font.headers.get("content-type") },
      missing: (await get(server, "/fonts/Missing.woff2")).status,
      traversal: (await get(server, "/fonts/..%2Fplugins.css")).status,
      hidden: (await get(server, "/fonts/.secret")).status,
      unknownAsset: (await get(server, "/__still/framework/3.4.7/framework.json")).status,
      unknown: (await get(server, "/nope")).status,
    }).toEqual({
      page: {
        status: 200,
        type: "text/html; charset=utf-8",
        cache: "no-store",
        title: "Still preview - src/&lt;Dashboard&gt;.tsx",
        disabledLayout: true,
        configEscaped: true,
      },
      screen: { status: 200, css: true, js: true, body: true },
      css: {
        status: 200,
        type: "text/css; charset=utf-8",
        cache: "public, max-age=31536000, immutable",
        body: ".screen{}",
      },
      cachedStatus: 304,
      font: { status: 200, type: "font/woff2" },
      missing: 404,
      traversal: 404,
      hidden: 404,
      unknownAsset: 404,
      unknown: 404,
    });
  });

  it("falls back to unstyled markup when the Framework is unavailable", async () => {
    const server = await start({
      framework: { source: "unavailable", hasScript: false, warning: "offline" },
    });
    const screen = await get(server, "/__still/screen");
    const page = await get(server, "/");

    expect({
      link: screen.body.includes("plugins.css"),
      fallback: screen.body.includes(".layout{display:flex"),
      script: screen.body.includes("<script src="),
      warning: page.body.includes('"warning":"\\u003c/script>\\u003cscript>alert(1)"'),
      css: (await get(server, "/__still/framework/local/plugins.css")).status,
    }).toEqual({ link: false, fallback: true, script: false, warning: true, css: 404 });
  });

  it("streams layout state to browsers and tracks what each one shows", async () => {
    const onView = vi.fn();
    const server = await start({ onView });
    server.publishLayout({ layout: "full", generation: 1, html: "<b>one</b>", htmlGeneration: 1 });

    const events = await openEvents(`${server.url}__still/events?client=a&layout=half-vertical`);
    cleanups.push(events.close);
    const hello = await events.next("hello");
    const second = await openEvents(`${server.url}__still/events?client=b&layout=bogus`);
    await second.next("hello");
    const viewedWithTwo = [...server.viewedLayouts()].sort();
    await post(server, "/__still/view", { client: "b", layout: "quadrant" });
    await post(server, "/__still/view", { client: "b", layout: "not-a-layout" });
    const viewedAfterSwitch = [...server.viewedLayouts()].sort();
    await second.close();
    await vi.waitFor(() => expect(server.clientCount()).toBe(1));

    server.publishLayout({ layout: "full", generation: 2, html: "<b>two</b>", htmlGeneration: 2 });
    server.broadcast("latency", { totalMs: 42 });

    expect({
      hello: hello.data,
      layout: (await events.next("layout")).data,
      latency: (await events.next("latency")).data,
      viewedWithTwo,
      viewedAfterSwitch,
      viewedAfterClose: [...server.viewedLayouts()],
      onView: onView.mock.calls,
    }).toEqual({
      hello: {
        layouts: {
          full: { layout: "full", generation: 1, html: "<b>one</b>", htmlGeneration: 1 },
        },
      },
      layout: { layout: "full", generation: 2, html: "<b>two</b>", htmlGeneration: 2 },
      latency: { totalMs: 42 },
      viewedWithTwo: ["full", "half-vertical"],
      viewedAfterSwitch: ["half-vertical", "quadrant"],
      viewedAfterClose: ["half-vertical"],
      onView: [
        ["a", "half-vertical"],
        ["b", "full"],
        ["b", "quadrant"],
      ],
    });
  });

  it("keeps every window on one screen and greets late ones with it and the notes", async () => {
    const server = await start();
    const first = await openEvents(`${server.url}__still/events?client=a&layout=full`);
    cleanups.push(first.close);
    const greeted = await first.next("hello");

    await post(server, "/__still/slide", { client: "a", index: 3 });
    const moved = await first.next("slide");
    await post(server, "/__still/slide", { client: "a", index: -1 });
    await post(server, "/__still/slide", { client: "a", index: 1.5 });
    server.publishNotes({ file: "NOTES.md", screens: { 4: { title: "TRMNL", html: "<p>Hi.</p>" } } });
    const notes = await first.next("notes");
    const late = await openEvents(`${server.url}__still/events?client=b&layout=full`);
    cleanups.push(late.close);
    const page = await get(server, "/speaker");

    expect({
      greeted: greeted.data,
      moved: moved.data,
      notes: notes.data,
      late: (await late.next("hello")).data,
      speaker: page.status,
    }).toEqual({
      greeted: { layouts: {} },
      moved: { client: "a", index: 3 },
      notes: { file: "NOTES.md", screens: { 4: { title: "TRMNL", html: "<p>Hi.</p>" } } },
      late: {
        layouts: {},
        slide: 3,
        notes: { file: "NOTES.md", screens: { 4: { title: "TRMNL", html: "<p>Hi.</p>" } } },
      },
      speaker: 200,
    });
  });

  it("timestamps paint reports on arrival and ignores malformed ones", async () => {
    const reports: PaintReport[] = [];
    const server = await start({ now: () => 5_000, onPainted: (report) => reports.push(report) });

    const statuses = [
      await post(server, "/__still/painted", {
        client: "a",
        layout: "full",
        generation: 3,
        clientMs: 17,
        runtimeMs: 101,
      }),
      await post(server, "/__still/painted", { layout: "full", generation: "3", clientMs: 1 }),
      await post(server, "/__still/painted", { layout: "poster", generation: 3, clientMs: 1 }),
      await post(server, "/__still/painted", "not json"),
      await post(server, "/__still/painted", "x".repeat(20_000)),
    ];

    expect({ statuses, reports }).toEqual({
      statuses: [204, 204, 204, 204, 204],
      reports: [
        { clientId: "a", layout: "full", generation: 3, clientMs: 17, runtimeMs: 101, receivedAt: 5_000 },
      ],
    });
  });

  it("rejects other Host headers on loopback to block DNS rebinding", async () => {
    const server = await start();
    const statuses = await Promise.all(
      ["evil.example", `localhost:${server.port}`, `[::1]:${server.port}`, ""].map((host) =>
        rawStatus(server.port, host),
      ),
    );
    // Node itself answers 400 to an HTTP/1.1 request without a Host header.
    expect(statuses).toEqual([403, 200, 200, 400]);
  });

  it("moves to the next port unless the port was chosen explicitly", async () => {
    const blocker = createServer();
    await new Promise<void>((resolve) => blocker.listen(0, "127.0.0.1", resolve));
    cleanups.push(() => new Promise((resolve) => blocker.close(() => resolve())));
    const taken = (blocker.address() as AddressInfo).port;

    const fallback = await start({ port: taken });
    const strict = await start({ port: taken, strictPort: true }).catch((error: unknown) => error);

    expect({
      fallbackPort: fallback.port > taken,
      url: fallback.url.startsWith("http://127.0.0.1:"),
      strict:
        strict instanceof CliError
          ? { message: strict.message.replace(String(taken), "<port>"), hint: strict.hint }
          : strict,
    }).toEqual({
      fallbackPort: true,
      url: true,
      strict: { message: "Port <port> is already in use.", hint: "Pass --port <number> to choose another port." },
    });
  });

  it("formats server-sent events", () => {
    expect(sseMessage("layout", { a: 1 })).toBe('event: layout\ndata: {"a":1}\n\n');
  });
});

async function start(
  overrides: Partial<PreviewServerOptions> = {},
): Promise<PreviewServer> {
  const server = await startPreviewServer({
    port: 0,
    host: "127.0.0.1",
    framework: { source: "unavailable", hasScript: false },
    page: {
      title: "src/<Dashboard>.tsx",
      layouts: [
        { name: "full", label: "Full", shortLabel: "Full", width: 800, height: 480, available: true, file: "Dashboard.tsx" },
        { name: "half-horizontal", label: "Half horizontal", shortLabel: "Half H", width: 800, height: 240, available: true, file: "HalfHorizontal.tsx" },
        { name: "half-vertical", label: "Half vertical", shortLabel: "Half V", width: 400, height: 480, available: true, file: "HalfVertical.tsx" },
        { name: "quadrant", label: "Quadrant", shortLabel: "Quadrant", width: 400, height: 240, available: false, file: "Quadrant.tsx" },
      ],
      framework: { source: "test", warning: "</script><script>alert(1)" },
    },
    ...overrides,
  });
  cleanups.push(() => server.close());
  return server;
}

async function frameworkDirectory(): Promise<FrameworkAssets> {
  const directory = await mkdtemp(join(tmpdir(), "still-server-"));
  cleanups.push(() => rm(directory, { recursive: true, force: true }));
  await mkdir(join(directory, "fonts"));
  await writeFile(join(directory, "plugins.css"), ".screen{}");
  await writeFile(join(directory, "plugins.js"), "window.terminalize = function () {};");
  await writeFile(join(directory, "fonts", "TRMNL16-Bold.woff2"), "font");
  return { source: "vendored", directory, version: "3.4.7", hasScript: true };
}

async function get(
  server: PreviewServer,
  path: string,
  headers: Record<string, string> = {},
): Promise<{ status: number; headers: Headers; body: string }> {
  const response = await fetch(new URL(path, server.url), { headers });
  return { status: response.status, headers: response.headers, body: await response.text() };
}

async function post(server: PreviewServer, path: string, body: unknown): Promise<number> {
  const response = await fetch(new URL(path, server.url), {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  await response.text();
  return response.status;
}

function rawStatus(port: number, host: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const outgoing = request(
      { host: "127.0.0.1", port, path: "/", headers: host === "" ? {} : { host } },
      (response) => {
        response.resume();
        resolve(response.statusCode ?? 0);
      },
    );
    if (host === "") {
      outgoing.removeHeader("host");
    }
    outgoing.on("error", reject);
    outgoing.end();
  });
}
