import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import type { AddressInfo } from "node:net";
import { extname, join } from "node:path";
import type { StillLayoutName } from "./config.js";
import { CliError } from "./errors.js";
import {
  previewPageDocument,
  screenDocument,
  type PreviewPageConfig,
} from "./previewPage.js";
import { speakerPageDocument } from "./speakerPage.js";
import type { SpeakerNotes } from "./speakerNotes.js";
import type { FrameworkAssets } from "./trmnlFramework.js";

const PORT_ATTEMPTS = 10;
const HEARTBEAT_MS = 15_000;
const MAX_BODY_BYTES = 16 * 1024;
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);
const CONTENT_TYPES: Record<string, string> = {
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".otf": "font/otf",
  ".ttf": "font/ttf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

export interface RenderErrorFrame {
  file: string;
  line: number;
  column?: number;
  lines: Array<{ number: number; text: string }>;
}

export interface RenderErrorPayload {
  message: string;
  detail?: string;
  hint?: string;
  frame?: RenderErrorFrame;
}

export interface RenderTiming {
  savedAt: number;
  detectedAt: number;
  renderStartedAt: number;
  renderedAt: number;
  importMs: number;
  renderMs: number;
}

/** What a browser needs to show one layout: last good screen plus any error. */
export interface LayoutPayload {
  layout: StillLayoutName;
  generation: number;
  html?: string;
  /** Each screen's HTML when the entry exports an array; html is the first. */
  screens?: string[];
  htmlGeneration?: number;
  error?: RenderErrorPayload;
  timing?: RenderTiming;
  /** Props the TRMNL target ignored in the last good render. */
  warnings?: string[];
  /** Where the last good render's Still Cloud data came from. */
  dataNotes?: string[];
}

export interface PaintReport {
  clientId: string;
  layout: StillLayoutName;
  generation: number;
  /** Event received to frame painted, measured in the browser. */
  clientMs: number;
  /** Time TRMNL's plugins.js runtime took to settle the new screen. */
  runtimeMs?: number;
  receivedAt: number;
}

export interface PreviewServerOptions {
  page: PreviewPageConfig;
  framework: FrameworkAssets;
  port: number;
  host: string;
  /** Fail instead of trying the next ports when port is taken. */
  strictPort?: boolean;
  onPainted?: (report: PaintReport) => void;
  onView?: (clientId: string, layout: StillLayoutName) => void;
  now?: () => number;
}

export interface PreviewServer {
  readonly url: string;
  readonly port: number;
  publishLayout(payload: LayoutPayload): void;
  /** Speaker notes for /speaker, from the --notes file. */
  publishNotes(notes: SpeakerNotes): void;
  broadcast(event: string, data: unknown): void;
  /** Layouts some connected browser is showing. */
  viewedLayouts(): Set<StillLayoutName>;
  clientCount(): number;
  close(): Promise<void>;
}

interface Client {
  id: string;
  layout: StillLayoutName;
  response: ServerResponse;
}

export async function startPreviewServer(
  options: PreviewServerOptions,
): Promise<PreviewServer> {
  const now = options.now ?? Date.now;
  const layoutNames = new Set(options.page.layouts.map((layout) => layout.name));
  const states = new Map<StillLayoutName, LayoutPayload>();
  const clients = new Set<Client>();
  // The screen every window shows, zero-based, once one of them has said.
  let slide: number | undefined;
  let notes: SpeakerNotes | undefined;
  const frameworkBase = `/__still/framework/${encodeURIComponent(options.framework.version ?? "local")}/`;
  const pageConfig: PreviewPageConfig = {
    ...options.page,
    framework: {
      ...options.page.framework,
      ...(options.framework.directory === undefined
        ? {}
        : { cssHref: `${frameworkBase}plugins.css` }),
      ...(options.framework.directory !== undefined && options.framework.hasScript
        ? { jsHref: `${frameworkBase}plugins.js` }
        : {}),
    },
  };
  const page = previewPageDocument(pageConfig);
  const speaker = speakerPageDocument({ title: options.page.title });
  const screen = screenDocument(pageConfig.framework);
  const checkHost = LOOPBACK_HOSTS.has(options.host);

  const server = createServer((request, response) => {
    void handle(request, response).catch((error: unknown) => {
      if (!response.headersSent) {
        send(response, 500, "text/plain; charset=utf-8", String(error));
      } else {
        response.destroy();
      }
    });
  });
  const heartbeat = setInterval(() => {
    for (const client of clients) {
      client.response.write(": keepalive\n\n");
    }
  }, HEARTBEAT_MS);
  heartbeat.unref();

  const port = await listen(server, options);
  const displayHost = options.host === "0.0.0.0" || options.host === "::" ? "localhost" : options.host;
  const url = `http://${displayHost.includes(":") ? `[${displayHost}]` : displayHost}:${port}/`;

  return {
    url,
    port,
    publishLayout(payload) {
      states.set(payload.layout, payload);
      broadcast("layout", payload);
    },
    publishNotes(next) {
      notes = next;
      broadcast("notes", next);
    },
    broadcast,
    viewedLayouts() {
      return new Set([...clients].map((client) => client.layout));
    },
    clientCount() {
      return clients.size;
    },
    async close() {
      clearInterval(heartbeat);
      for (const client of clients) {
        client.response.end();
      }
      clients.clear();
      await new Promise<void>((resolveClose) => {
        server.close(() => resolveClose());
        server.closeAllConnections();
      });
    },
  };

  function broadcast(event: string, data: unknown): void {
    const message = sseMessage(event, data);
    for (const client of clients) {
      client.response.write(message);
    }
  }

  async function handle(
    request: IncomingMessage,
    response: ServerResponse,
  ): Promise<void> {
    if (checkHost && !isLoopbackHost(request.headers.host)) {
      send(response, 403, "text/plain; charset=utf-8", "Forbidden host.\n");
      return;
    }
    const url = new URL(request.url ?? "/", "http://localhost");
    const method = request.method ?? "GET";

    if (method === "GET" && url.pathname === "/") {
      send(response, 200, "text/html; charset=utf-8", page, { "cache-control": "no-store" });
      return;
    }
    if (method === "GET" && url.pathname === "/speaker") {
      send(response, 200, "text/html; charset=utf-8", speaker, { "cache-control": "no-store" });
      return;
    }
    if (method === "GET" && url.pathname === "/__still/screen") {
      send(response, 200, "text/html; charset=utf-8", screen, { "cache-control": "no-store" });
      return;
    }
    if (method === "POST" && url.pathname === "/__still/slide") {
      const body = await readJson(request);
      const index = body?.index;
      if (typeof index === "number" && Number.isInteger(index) && index >= 0) {
        slide = index;
        broadcast("slide", { client: String(body?.client ?? ""), index });
      }
      send(response, 204);
      return;
    }
    if (method === "GET" && url.pathname === "/__still/events") {
      openEvents(request, response, url);
      return;
    }
    if (method === "POST" && url.pathname === "/__still/view") {
      const body = await readJson(request);
      const layout = body?.layout;
      const client = [...clients].find((candidate) => candidate.id === body?.client);
      if (typeof layout === "string" && layoutNames.has(layout as StillLayoutName)) {
        if (client !== undefined) {
          client.layout = layout as StillLayoutName;
        }
        options.onView?.(String(body?.client ?? ""), layout as StillLayoutName);
      }
      send(response, 204);
      return;
    }
    if (method === "POST" && url.pathname === "/__still/painted") {
      const receivedAt = now();
      const body = await readJson(request);
      if (
        typeof body?.layout === "string" &&
        layoutNames.has(body.layout as StillLayoutName) &&
        typeof body.generation === "number" &&
        typeof body.clientMs === "number"
      ) {
        options.onPainted?.({
          clientId: String(body.client ?? ""),
          layout: body.layout as StillLayoutName,
          generation: body.generation,
          clientMs: body.clientMs,
          ...(typeof body.runtimeMs === "number" ? { runtimeMs: body.runtimeMs } : {}),
          receivedAt,
        });
      }
      send(response, 204);
      return;
    }
    if (method === "GET" && url.pathname.startsWith(frameworkBase)) {
      const file = url.pathname.slice(frameworkBase.length);
      if (
        options.framework.directory !== undefined &&
        (file === "plugins.css" || (file === "plugins.js" && options.framework.hasScript))
      ) {
        await sendFile(request, response, join(options.framework.directory, file));
        return;
      }
    }
    if (method === "GET" && url.pathname.startsWith("/fonts/")) {
      const file = url.pathname.slice("/fonts/".length);
      if (options.framework.directory !== undefined && /^[\w.-]+$/u.test(file) && !file.startsWith(".")) {
        await sendFile(request, response, join(options.framework.directory, "fonts", file));
        return;
      }
    }
    send(response, 404, "text/plain; charset=utf-8", "Not found.\n");
  }

  function openEvents(
    request: IncomingMessage,
    response: ServerResponse,
    url: URL,
  ): void {
    const requestedLayout = url.searchParams.get("layout") as StillLayoutName | null;
    const client: Client = {
      id: url.searchParams.get("client") ?? `client-${clients.size + 1}`,
      layout:
        requestedLayout !== null && layoutNames.has(requestedLayout)
          ? requestedLayout
          : "full",
      response,
    };
    request.socket.setNoDelay(true);
    response.writeHead(200, {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
      "x-accel-buffering": "no",
    });
    response.write("retry: 500\n\n");
    response.write(
      sseMessage("hello", {
        layouts: Object.fromEntries(states),
        ...(slide === undefined ? {} : { slide }),
        ...(notes === undefined ? {} : { notes }),
      }),
    );
    clients.add(client);
    options.onView?.(client.id, client.layout);
    request.on("close", () => {
      clients.delete(client);
    });
  }
}

export function sseMessage(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

function isLoopbackHost(hostHeader: string | undefined): boolean {
  if (hostHeader === undefined) {
    return false;
  }
  const host = hostHeader.startsWith("[")
    ? hostHeader.slice(0, hostHeader.indexOf("]") + 1)
    : hostHeader.replace(/:\d+$/u, "");
  return LOOPBACK_HOSTS.has(host.toLowerCase());
}

async function listen(server: Server, options: PreviewServerOptions): Promise<number> {
  const attempts = options.strictPort === true || options.port === 0 ? 1 : PORT_ATTEMPTS;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const port = options.port === 0 ? 0 : options.port + attempt;
    try {
      await new Promise<void>((resolveListen, rejectListen) => {
        const onError = (error: Error): void => {
          server.off("listening", onListening);
          rejectListen(error);
        };
        const onListening = (): void => {
          server.off("error", onError);
          resolveListen();
        };
        server.once("error", onError);
        server.once("listening", onListening);
        server.listen(port, options.host);
      });
      return (server.address() as AddressInfo).port;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "EADDRINUSE" || attempt === attempts - 1) {
        throw new CliError(
          code === "EADDRINUSE"
            ? `Port ${port} is already in use.`
            : `Could not start the preview server on ${options.host}:${port}.`,
          {
            cause: error,
            ...(error instanceof Error ? { detail: error.message } : {}),
            hint: "Pass --port <number> to choose another port.",
          },
        );
      }
    }
  }
  /* c8 ignore next */
  throw new CliError("Could not start the preview server.");
}

async function readJson(
  request: IncomingMessage,
): Promise<Record<string, unknown> | undefined> {
  let body = "";
  for await (const chunk of request) {
    body += String(chunk);
    if (body.length > MAX_BODY_BYTES) {
      return undefined;
    }
  }
  try {
    const parsed: unknown = JSON.parse(body);
    return typeof parsed === "object" && parsed !== null
      ? (parsed as Record<string, unknown>)
      : undefined;
  } catch {
    return undefined;
  }
}

async function sendFile(
  request: IncomingMessage,
  response: ServerResponse,
  path: string,
): Promise<void> {
  let fileStat;
  try {
    fileStat = await stat(path);
  } catch {
    send(response, 404, "text/plain; charset=utf-8", "Not found.\n");
    return;
  }
  if (!fileStat.isFile()) {
    send(response, 404, "text/plain; charset=utf-8", "Not found.\n");
    return;
  }
  const etag = `"${fileStat.size.toString(16)}-${Math.floor(fileStat.mtimeMs).toString(16)}"`;
  const headers = {
    "content-type": CONTENT_TYPES[extname(path).toLowerCase()] ?? "application/octet-stream",
    "cache-control": "public, max-age=31536000, immutable",
    etag,
  };
  if (request.headers["if-none-match"] === etag) {
    response.writeHead(304, headers);
    response.end();
    return;
  }
  response.writeHead(200, { ...headers, "content-length": fileStat.size });
  createReadStream(path).pipe(response);
}

function send(
  response: ServerResponse,
  status: number,
  contentType?: string,
  body?: string,
  headers: Record<string, string> = {},
): void {
  response.writeHead(status, {
    ...(contentType === undefined ? {} : { "content-type": contentType }),
    ...headers,
  });
  response.end(body);
}
