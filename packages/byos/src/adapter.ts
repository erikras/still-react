import { createHash, timingSafeEqual } from "node:crypto";
import type { IncomingHttpHeaders, IncomingMessage, ServerResponse } from "node:http";

const DEFAULT_IMAGE_PATH = "/screen.png";
const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const RESERVED_PATHS = new Set(["/api/setup", "/api/display", "/api/log"]);

export interface ByosAdapterOptions {
  /** The single device ID (normally its MAC address) allowed to use the adapter. */
  deviceId: string;
  /** The token returned during setup and required by display and log requests. */
  accessToken: string;
  /** Public HTTP(S) origin from which the device can download the image. */
  publicBaseUrl: string;
  /** Device refresh interval. Defaults to 900 seconds. */
  refreshRateSeconds?: number;
  /** Path that serves the latest PNG. Defaults to /screen.png. */
  imagePath?: string;
  /** Friendly setup identifier. Defaults to TRMNL. */
  friendlyId?: string;
}

export interface PublishedByosFrame {
  byteLength: number;
  filename: string;
  imageUrl: string;
}

export interface ByosSetupResponse {
  status: 200;
  api_key: string;
  friendly_id: string;
  image_url: string;
  filename: string;
  message: string;
}

export interface ByosDisplayResponse {
  status: 0;
  image_url: string;
  filename: string;
  refresh_rate: number;
  reset_firmware: false;
  update_firmware: false;
  firmware_url: "";
  special_function: "none";
}

export interface ByosAdapter {
  /**
   * Handles the minimal BYOS routes. Returns false when the request does not
   * belong to the adapter so another application handler can respond.
   */
  handleRequest(request: IncomingMessage, response: ServerResponse): boolean;
  /** Replaces the in-memory frame with a defensive copy of a rendered PNG. */
  setFrame(png: Uint8Array, renderedAt?: Date): PublishedByosFrame;
}

interface StoredFrame extends PublishedByosFrame {
  etag: string;
  lastModified: string;
  png: Buffer;
}

export function createByosAdapter(options: ByosAdapterOptions): ByosAdapter {
  return new NodeByosAdapter(options);
}

class NodeByosAdapter implements ByosAdapter {
  readonly #accessToken: string;
  readonly #accessTokenDigest: Buffer;
  readonly #deviceIdDigest: Buffer;
  readonly #friendlyId: string;
  readonly #imagePath: string;
  readonly #imageUrl: string;
  readonly #refreshRateSeconds: number;
  #frame: StoredFrame | undefined;

  constructor(options: ByosAdapterOptions) {
    const deviceId = requireNonEmptyString(options.deviceId, "deviceId");
    this.#accessToken = requireNonEmptyString(options.accessToken, "accessToken");
    this.#friendlyId = requireNonEmptyString(
      options.friendlyId ?? "TRMNL",
      "friendlyId",
    );
    this.#imagePath = validateImagePath(options.imagePath ?? DEFAULT_IMAGE_PATH);
    this.#imageUrl = resolveImageUrl(options.publicBaseUrl, this.#imagePath);
    this.#refreshRateSeconds = options.refreshRateSeconds ?? 900;
    if (
      !Number.isInteger(this.#refreshRateSeconds) ||
      this.#refreshRateSeconds < 1
    ) {
      throw new Error("refreshRateSeconds must be a positive integer.");
    }
    this.#deviceIdDigest = digest(deviceId);
    this.#accessTokenDigest = digest(this.#accessToken);
  }

  handleRequest(request: IncomingMessage, response: ServerResponse): boolean {
    let pathname: string;
    try {
      pathname = new URL(request.url ?? "/", "http://localhost").pathname;
    } catch {
      sendText(response, request.method, 400, "Bad request\n");
      return true;
    }

    if (pathname === this.#imagePath) {
      if (request.method !== "GET" && request.method !== "HEAD") {
        sendMethodNotAllowed(response, request.method, "GET, HEAD");
      } else {
        this.#sendFrame(request, response);
      }
      return true;
    }

    switch (pathname) {
      case "/api/setup":
        if (request.method !== "GET") {
          sendMethodNotAllowed(response, request.method, "GET");
        } else if (!this.#hasValidDeviceId(request.headers)) {
          sendUnauthorized(response, request.method);
        } else {
          const frame = this.#frame;
          sendJson<ByosSetupResponse>(response, request.method, 200, {
            status: 200,
            api_key: this.#accessToken,
            friendly_id: this.#friendlyId,
            image_url: frame?.imageUrl ?? "",
            filename: frame?.filename ?? "",
            message: "Device successfully registered",
          });
        }
        return true;
      case "/api/display":
        if (request.method !== "GET") {
          sendMethodNotAllowed(response, request.method, "GET");
        } else if (!this.#isAuthorized(request.headers)) {
          sendUnauthorized(response, request.method);
        } else if (this.#frame === undefined) {
          sendUnavailable(
            response,
            request.method,
            this.#refreshRateSeconds,
          );
        } else {
          sendJson<ByosDisplayResponse>(response, request.method, 200, {
            status: 0,
            image_url: this.#frame.imageUrl,
            filename: this.#frame.filename,
            refresh_rate: this.#refreshRateSeconds,
            reset_firmware: false,
            update_firmware: false,
            firmware_url: "",
            special_function: "none",
          });
        }
        return true;
      case "/api/log":
        if (request.method !== "POST") {
          sendMethodNotAllowed(response, request.method, "POST");
        } else if (!this.#isAuthorized(request.headers)) {
          request.resume();
          sendUnauthorized(response, request.method);
        } else {
          // A thin adapter acknowledges device diagnostics without storing them.
          request.resume();
          response.writeHead(204, {
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
          });
          response.end();
        }
        return true;
      default:
        return false;
    }
  }

  setFrame(png: Uint8Array, renderedAt = new Date()): PublishedByosFrame {
    const bytes = Buffer.from(png);
    if (
      bytes.byteLength < PNG_SIGNATURE.byteLength ||
      !bytes.subarray(0, PNG_SIGNATURE.byteLength).equals(PNG_SIGNATURE)
    ) {
      throw new Error("setFrame requires PNG bytes.");
    }
    if (Number.isNaN(renderedAt.getTime())) {
      throw new Error("Frame render time must be a valid Date.");
    }

    const frameDigest = createHash("sha256").update(bytes).digest();
    const filename = `react-trmnl-${frameDigest.subarray(0, 16).toString("hex")}.png`;
    this.#frame = {
      byteLength: bytes.byteLength,
      etag: `"${frameDigest.toString("base64url")}"`,
      filename,
      imageUrl: this.#imageUrl,
      lastModified: renderedAt.toUTCString(),
      png: bytes,
    };
    return {
      byteLength: bytes.byteLength,
      filename,
      imageUrl: this.#imageUrl,
    };
  }

  #hasValidDeviceId(headers: IncomingHttpHeaders): boolean {
    return secureMatches(readHeader(headers, "id"), this.#deviceIdDigest);
  }

  #isAuthorized(headers: IncomingHttpHeaders): boolean {
    return (
      this.#hasValidDeviceId(headers) &&
      secureMatches(readHeader(headers, "access-token"), this.#accessTokenDigest)
    );
  }

  #sendFrame(request: IncomingMessage, response: ServerResponse): void {
    if (this.#frame === undefined) {
      sendUnavailable(response, request.method, this.#refreshRateSeconds);
      return;
    }
    response.writeHead(200, {
      "Cache-Control": "no-cache",
      "Content-Length": this.#frame.byteLength,
      "Content-Type": "image/png",
      ETag: this.#frame.etag,
      "Last-Modified": this.#frame.lastModified,
      "X-Content-Type-Options": "nosniff",
    });
    response.end(request.method === "HEAD" ? undefined : this.#frame.png);
  }
}

function requireNonEmptyString(value: string, name: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${name} must be a non-empty string.`);
  }
  return value;
}

function validateImagePath(value: string): string {
  if (!value.startsWith("/") || value.includes("?") || value.includes("#")) {
    throw new Error("imagePath must be an absolute path without a query or hash.");
  }
  const parsed = new URL(value, "http://localhost");
  if (parsed.origin !== "http://localhost" || parsed.pathname !== value) {
    throw new Error("imagePath must be a normalized absolute path.");
  }
  if (RESERVED_PATHS.has(value)) {
    throw new Error("imagePath cannot replace a BYOS API route.");
  }
  return value;
}

function resolveImageUrl(publicBaseUrl: string, imagePath: string): string {
  let baseUrl: URL;
  try {
    baseUrl = new URL(publicBaseUrl);
  } catch {
    throw new Error("publicBaseUrl must be a valid absolute URL.");
  }
  if (baseUrl.protocol !== "http:" && baseUrl.protocol !== "https:") {
    throw new Error("publicBaseUrl must use HTTP or HTTPS.");
  }
  if (baseUrl.username !== "" || baseUrl.password !== "") {
    throw new Error("publicBaseUrl must not contain credentials.");
  }
  if (
    baseUrl.pathname !== "/" ||
    baseUrl.search !== "" ||
    baseUrl.hash !== ""
  ) {
    throw new Error("publicBaseUrl must be an origin without a path, query, or hash.");
  }
  baseUrl.pathname = imagePath;
  baseUrl.search = "";
  baseUrl.hash = "";
  return baseUrl.toString();
}

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

function secureMatches(value: string | undefined, expectedDigest: Buffer): boolean {
  return value !== undefined && timingSafeEqual(digest(value), expectedDigest);
}

function readHeader(
  headers: IncomingHttpHeaders,
  name: "id" | "access-token",
): string | undefined {
  const value = headers[name];
  return typeof value === "string" ? value : undefined;
}

function sendUnauthorized(
  response: ServerResponse,
  method: string | undefined,
): void {
  sendJson(response, method, 401, { status: 401, error: "Unauthorized" });
}

function sendUnavailable(
  response: ServerResponse,
  method: string | undefined,
  retryAfterSeconds: number,
): void {
  sendJson(
    response,
    method,
    503,
    { status: 503, error: "No rendered PNG is available" },
    { "Retry-After": String(retryAfterSeconds) },
  );
}

function sendMethodNotAllowed(
  response: ServerResponse,
  method: string | undefined,
  allow: string,
): void {
  sendText(response, method, 405, "Method not allowed\n", { Allow: allow });
}

function sendJson<T>(
  response: ServerResponse,
  method: string | undefined,
  status: number,
  body: T,
  headers: Readonly<Record<string, string>> = {},
): void {
  send(
    response,
    method,
    status,
    "application/json; charset=utf-8",
    `${JSON.stringify(body)}\n`,
    { "Cache-Control": "no-store", ...headers },
  );
}

function sendText(
  response: ServerResponse,
  method: string | undefined,
  status: number,
  body: string,
  headers: Readonly<Record<string, string>> = {},
): void {
  send(response, method, status, "text/plain; charset=utf-8", body, headers);
}

function send(
  response: ServerResponse,
  method: string | undefined,
  status: number,
  contentType: string,
  body: string,
  headers: Readonly<Record<string, string>>,
): void {
  const bytes = Buffer.from(body);
  response.writeHead(status, {
    "Content-Length": bytes.byteLength,
    "Content-Type": contentType,
    "X-Content-Type-Options": "nosniff",
    ...headers,
  });
  response.end(method === "HEAD" ? undefined : bytes);
}
