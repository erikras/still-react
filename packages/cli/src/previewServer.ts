import { createHash } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { basename } from "node:path";
import { CliError } from "./errors.js";
import type { RenderedFrame } from "./types.js";

type PreviewPhase = "rendering" | "ready" | "error";

export interface PreviewServerOptions {
  /** Retry delay advertised while no cached frame is available. */
  retryAfterSeconds?: number;
}

export class PreviewServer {
  readonly #entryLabel: string;
  readonly #server;
  #error: string | undefined;
  #frame: RenderedFrame | undefined;
  #phase: PreviewPhase = "rendering";
  readonly #retryAfterSeconds: number;
  #renderedAt: string | undefined;
  #lastModified: string | undefined;
  #version = 0;

  constructor(entryPath: string, options: PreviewServerOptions = {}) {
    this.#entryLabel = basename(entryPath);
    this.#retryAfterSeconds = options.retryAfterSeconds ?? 1;
    if (
      !Number.isInteger(this.#retryAfterSeconds) ||
      this.#retryAfterSeconds < 1
    ) {
      throw new Error("retryAfterSeconds must be a positive integer.");
    }
    this.#server = createServer((request, response) =>
      this.#handleRequest(request, response),
    );
  }

  markRendering(): void {
    this.#phase = "rendering";
  }

  setFrame(frame: RenderedFrame, renderedAt = new Date()): void {
    if (Number.isNaN(renderedAt.getTime())) {
      throw new Error("Frame render time must be a valid Date.");
    }
    this.#frame = frame;
    this.#error = undefined;
    this.#phase = "ready";
    this.#renderedAt = renderedAt.toISOString();
    this.#lastModified = renderedAt.toUTCString();
    this.#version += 1;
  }

  setError(error: string): void {
    this.#error = error;
    this.#phase = "error";
  }

  async listen(host: string, port: number): Promise<number> {
    await new Promise<void>((resolve, reject) => {
      const onError = (error: NodeJS.ErrnoException) => {
        this.#server.off("listening", onListening);
        reject(error);
      };
      const onListening = () => {
        this.#server.off("error", onError);
        resolve();
      };
      this.#server.once("error", onError);
      this.#server.once("listening", onListening);
      this.#server.listen(port, host);
    }).catch((error: unknown) => {
      const code =
        typeof error === "object" && error !== null && "code" in error
          ? error.code
          : undefined;
      if (code === "EADDRINUSE") {
        throw new CliError(`Port ${port} is already in use on ${host}.`, {
          hint: "Choose another port with --port <number>.",
        });
      }
      throw new CliError(`Could not start the preview server on ${host}:${port}.`, {
        cause: error,
        detail: error instanceof Error ? error.message : String(error),
      });
    });

    const address = this.#server.address() as AddressInfo | null;
    return address?.port ?? port;
  }

  async close(): Promise<void> {
    if (!this.#server.listening) {
      return;
    }
    await new Promise<void>((resolve, reject) => {
      this.#server.close((error) => (error === undefined ? resolve() : reject(error)));
    });
  }

  #handleRequest(request: IncomingMessage, response: ServerResponse): void {
    if (request.method !== "GET" && request.method !== "HEAD") {
      response.setHeader("Allow", "GET, HEAD");
      send(response, request.method, 405, "text/plain; charset=utf-8", "Method not allowed\n");
      return;
    }

    let pathname: string;
    try {
      pathname = new URL(request.url ?? "/", "http://localhost").pathname;
    } catch {
      send(response, request.method, 400, "text/plain; charset=utf-8", "Bad request\n");
      return;
    }

    switch (pathname) {
      case "/":
        send(
          response,
          request.method,
          200,
          "text/html; charset=utf-8",
          previewHtml(this.#entryLabel),
          {
            "Content-Security-Policy":
              "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'",
          },
        );
        return;
      case "/status":
        send(
          response,
          request.method,
          200,
          "application/json; charset=utf-8",
          `${JSON.stringify({
            phase: this.#phase,
            version: this.#version,
            hasFrame: this.#frame !== undefined,
            renderedAt: this.#renderedAt,
            durationMs:
              this.#phase === "ready" ? this.#frame?.durationMs : undefined,
            width: this.#frame?.layout.layout.width,
            height: this.#frame?.layout.layout.height,
            error: this.#error,
          })}\n`,
          { "Cache-Control": "no-store" },
        );
        return;
      case "/screen.png":
        this.#sendFrame(request, response, "image/png", this.#frame?.png);
        return;
      case "/screen.svg":
        this.#sendFrame(
          request,
          response,
          "image/svg+xml; charset=utf-8",
          this.#frame?.svg,
        );
        return;
      case "/debug.svg":
        this.#sendFrame(
          request,
          response,
          "image/svg+xml; charset=utf-8",
          this.#frame?.debugSvg,
        );
        return;
      default:
        send(response, request.method, 404, "text/plain; charset=utf-8", "Not found\n");
    }
  }

  #sendFrame(
    request: IncomingMessage,
    response: ServerResponse,
    contentType: string,
    body: string | Buffer | undefined,
  ): void {
    if (body === undefined) {
      send(
        response,
        request.method,
        503,
        "text/plain; charset=utf-8",
        this.#error === undefined
          ? "A frame has not been rendered yet.\n"
          : `${this.#error}\n`,
        {
          "Cache-Control": "no-store",
          "Retry-After": String(this.#retryAfterSeconds),
        },
      );
      return;
    }
    const headers = frameHeaders(body, this.#lastModified);
    if (requestIsNotModified(request, headers.ETag, headers["Last-Modified"])) {
      sendNotModified(response, headers);
      return;
    }
    send(response, request.method, 200, contentType, body, {
      "Cache-Control": "no-cache",
      ...headers,
    });
  }
}

function frameHeaders(
  body: string | Buffer,
  lastModified: string | undefined,
): Record<"ETag" | "Last-Modified", string> {
  return {
    ETag: `"${createHash("sha256").update(body).digest("base64url")}"`,
    "Last-Modified": lastModified ?? new Date(0).toUTCString(),
  };
}

function requestIsNotModified(
  request: IncomingMessage,
  etag: string,
  lastModified: string,
): boolean {
  const ifNoneMatch = request.headers["if-none-match"];
  if (ifNoneMatch !== undefined) {
    return ifNoneMatch.split(",").some((candidate) => {
      const trimmed = candidate.trim();
      return (
        trimmed === "*" ||
        trimmed === etag ||
        (trimmed.startsWith("W/") && trimmed.slice(2) === etag)
      );
    });
  }

  const ifModifiedSince = request.headers["if-modified-since"];
  if (ifModifiedSince === undefined) {
    return false;
  }
  const requestedTime = Date.parse(ifModifiedSince);
  const frameTime = Date.parse(lastModified);
  return (
    Number.isFinite(requestedTime) &&
    Number.isFinite(frameTime) &&
    frameTime <= requestedTime
  );
}

function sendNotModified(
  response: ServerResponse,
  headers: Readonly<Record<string, string>>,
): void {
  response.writeHead(304, {
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff",
    ...headers,
  });
  response.end();
}

function send(
  response: ServerResponse,
  method: string | undefined,
  status: number,
  contentType: string,
  body: string | Buffer,
  headers: Readonly<Record<string, string>> = {},
): void {
  const bytes = typeof body === "string" ? Buffer.from(body) : body;
  response.writeHead(status, {
    "Content-Type": contentType,
    "Content-Length": bytes.byteLength,
    "X-Content-Type-Options": "nosniff",
    ...headers,
  });
  response.end(method === "HEAD" ? undefined : bytes);
}

function previewHtml(entryLabel: string): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escapeHtml(entryLabel)} · react-trmnl</title>
    <style>
      :root { color-scheme: dark; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
      * { box-sizing: border-box; }
      body { min-height: 100vh; margin: 0; padding: 32px; background: #161616; color: #f4f4f4; }
      main { width: min-content; max-width: 100%; margin: 0 auto; }
      header { display: flex; align-items: baseline; justify-content: space-between; gap: 24px; margin-bottom: 16px; }
      h1 { margin: 0; font-size: 16px; font-weight: 600; }
      #status { color: #a6a6a6; font-size: 13px; white-space: nowrap; }
      #device { width: min(864px, calc(100vw - 64px)); padding: 32px; border-radius: 24px; background: #292929; box-shadow: 0 24px 60px #0008; }
      #device.frameless { padding: 0; border-radius: 0; background: transparent; box-shadow: none; }
      #screen { display: block; width: 100%; height: auto; aspect-ratio: 5 / 3; background: #fff; image-rendering: pixelated; }
      #screen[hidden] { display: none; }
      #empty { display: grid; width: 800px; max-width: 100%; aspect-ratio: 5 / 3; place-items: center; background: #f7f7f7; color: #444; text-align: center; }
      #error { width: min(864px, calc(100vw - 64px)); max-height: 260px; margin: 16px 0 0; padding: 16px; overflow: auto; border: 1px solid #923b3b; border-radius: 8px; background: #2c1515; color: #ffb3b3; font: inherit; font-size: 13px; white-space: pre-wrap; }
      #error[hidden] { display: none; }
      footer { display: flex; flex-wrap: wrap; gap: 16px; margin-top: 16px; color: #aaa; font-size: 13px; }
      a { color: #ddd; }
      label { margin-left: auto; }
      @media (max-width: 700px) { body { padding: 16px; } #device { width: calc(100vw - 32px); padding: 16px; border-radius: 14px; } #error { width: calc(100vw - 32px); } }
    </style>
  </head>
  <body>
    <main>
      <header><h1>${escapeHtml(entryLabel)}</h1><span id="status">starting…</span></header>
      <div id="device">
        <div id="empty">Waiting for the first frame…</div>
        <img id="screen" alt="Rendered TRMNL screen" width="800" height="480" hidden>
      </div>
      <pre id="error" role="alert" hidden></pre>
      <footer>
        <a href="/screen.png">raw PNG</a>
        <a href="/screen.svg">raw SVG</a>
        <a href="/debug.svg">debug SVG</a>
        <label><input id="frame" type="checkbox" checked> device frame</label>
      </footer>
    </main>
    <script>
      const image = document.querySelector('#screen');
      const empty = document.querySelector('#empty');
      const status = document.querySelector('#status');
      const error = document.querySelector('#error');
      const device = document.querySelector('#device');
      const frame = document.querySelector('#frame');
      let version = -1;

      frame.addEventListener('change', () => device.classList.toggle('frameless', !frame.checked));

      async function refresh() {
        try {
          const response = await fetch('/status', { cache: 'no-store' });
          const next = await response.json();
          if (next.hasFrame && next.version !== version) {
            version = next.version;
            image.src = '/screen.png?v=' + version;
            image.hidden = false;
            empty.hidden = true;
          }
          const timing = next.durationMs == null ? '' : ' · ' + next.durationMs + ' ms';
          status.textContent = next.phase + timing;
          error.textContent = next.error || '';
          error.hidden = !next.error;
        } catch (requestError) {
          status.textContent = 'preview disconnected';
        }
      }

      refresh();
      setInterval(refresh, 500);
    </script>
  </body>
</html>`;
}

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character] as string,
  );
}
