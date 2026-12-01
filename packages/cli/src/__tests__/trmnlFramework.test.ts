import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CliError } from "../errors.js";
import {
  defaultFrameworkCacheDirectory,
  frameworkFontFiles,
  frameworkVersionFromScript,
  loadFrameworkAssets,
} from "../trmnlFramework.js";

const CSS = `@font-face{src:url("/fonts/TRMNL16-Bold.woff2") format("woff2"),url('/fonts/TRMNL16-Bold.ttf')}
.a{background:url("data:image/svg+xml,%3Csvg")}@font-face{src:url(/fonts/Inter.ttf)}`;
const SCRIPT = `window.__TRMNL_BUILD__ = 'plugins.js v3.4.7';`;
const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) =>
      rm(directory, { recursive: true, force: true }),
    ),
  );
});

describe("TRMNL Framework assets", () => {
  it("downloads CSS, JS, and referenced fonts once, then serves from the cache", async () => {
    const cacheDirectory = join(await temporaryDirectory(), "trmnl-framework");
    const fetch = fakeFetch({ failing: ["Inter.ttf"] });
    const log = vi.fn();

    const downloaded = await loadFrameworkAssets({
      cacheDirectory,
      fetch,
      log,
      now: () => new Date("2026-12-01T09:00:00Z"),
    });
    const cached = await loadFrameworkAssets({ cacheDirectory, fetch, offline: true });

    expect({
      downloaded,
      cached,
      requested: fetch.mock.calls.map(([url]) => url),
      files: (await readdir(cacheDirectory)).sort(),
      fonts: await readdir(join(cacheDirectory, "fonts")),
      metadata: JSON.parse(await readFile(join(cacheDirectory, "framework.json"), "utf8")),
      logs: log.mock.calls.map(([message]) => message),
      leftovers: (await readdir(join(cacheDirectory, ".."))).length,
    }).toEqual({
      downloaded: {
        source: "download",
        directory: cacheDirectory,
        hasScript: true,
        version: "3.4.7",
        fetchedAt: "2026-12-01T09:00:00.000Z",
      },
      cached: {
        source: "cache",
        directory: cacheDirectory,
        hasScript: true,
        version: "3.4.7",
        fetchedAt: "2026-12-01T09:00:00.000Z",
      },
      requested: [
        "https://trmnl.com/css/latest/plugins.css",
        "https://trmnl.com/js/latest/plugins.js",
        "https://trmnl.com/fonts/Inter.ttf",
        "https://trmnl.com/fonts/TRMNL16-Bold.ttf",
        "https://trmnl.com/fonts/TRMNL16-Bold.woff2",
      ],
      files: ["fonts", "framework.json", "plugins.css", "plugins.js"],
      fonts: ["TRMNL16-Bold.ttf", "TRMNL16-Bold.woff2"],
      metadata: {
        version: "3.4.7",
        fetchedAt: "2026-12-01T09:00:00.000Z",
        cssUrl: "https://trmnl.com/css/latest/plugins.css",
        jsUrl: "https://trmnl.com/js/latest/plugins.js",
        fonts: ["TRMNL16-Bold.ttf", "TRMNL16-Bold.woff2"],
      },
      logs: [
        "[still] Downloading TRMNL Framework CSS, JS, and fonts (first run only)...",
        "[still] Could not download 1 TRMNL font(s); text may fall back to other fonts.",
      ],
      leftovers: 1,
    });
  });

  it("never blocks the preview when the Framework cannot be fetched", async () => {
    const cacheDirectory = join(await temporaryDirectory(), "trmnl-framework");
    const offline = await loadFrameworkAssets({ cacheDirectory, offline: true });
    const failed = await loadFrameworkAssets({
      cacheDirectory,
      fetch: fakeFetch({ failing: ["plugins.css"] }),
    });
    await loadFrameworkAssets({ cacheDirectory, fetch: fakeFetch() });
    const staleRefresh = await loadFrameworkAssets({
      cacheDirectory,
      refresh: true,
      fetch: vi.fn(async () => {
        throw new Error("getaddrinfo ENOTFOUND trmnl.com");
      }),
    });

    expect({ offline, failed, staleRefresh }).toEqual({
      offline: {
        source: "unavailable",
        hasScript: false,
        warning:
          "No cached TRMNL Framework CSS. Run still dev once while online, or pass --framework-dir.",
      },
      failed: {
        source: "unavailable",
        hasScript: false,
        warning:
          "Could not download TRMNL Framework CSS (https://trmnl.com/css/latest/plugins.css returned HTTP 503). The preview is unstyled until it can; pass --framework-dir for a vendored copy.",
      },
      staleRefresh: expect.objectContaining({
        source: "cache",
        version: "3.4.7",
        warning:
          "Could not refresh TRMNL Framework CSS (getaddrinfo ENOTFOUND trmnl.com); using the cached copy.",
      }),
    });
  });

  it("uses a vendored copy without the network and rejects an empty one", async () => {
    const vendored = await temporaryDirectory();
    const fetch = fakeFetch();
    const missing = await loadFrameworkAssets({ vendoredDirectory: vendored, fetch }).catch(
      (error: unknown) => error,
    );
    await writeFile(join(vendored, "plugins.css"), CSS);
    const cssOnly = await loadFrameworkAssets({ vendoredDirectory: vendored, fetch });
    await writeFile(join(vendored, "plugins.js"), SCRIPT);
    const complete = await loadFrameworkAssets({ vendoredDirectory: vendored, fetch });

    expect({
      missing:
        missing instanceof CliError
          ? { message: missing.message.replace(vendored, "<dir>"), hint: missing.hint }
          : missing,
      cssOnly,
      complete,
      fetches: fetch.mock.calls.length,
    }).toEqual({
      missing: {
        message: "No plugins.css in the Framework directory <dir>.",
        hint: "Copy a cached download (see still dev --help) or plugins.css, plugins.js, and fonts/ from TRMNL into it.",
      },
      cssOnly: { source: "vendored", directory: vendored, hasScript: false },
      complete: { source: "vendored", directory: vendored, hasScript: true, version: "3.4.7" },
      fetches: 0,
    });
  });

  it("parses fonts, versions, and the cache location", async () => {
    const directory = await temporaryDirectory();
    await mkdir(join(directory, "nested"));
    expect({
      fonts: frameworkFontFiles(CSS),
      version: frameworkVersionFromScript(SCRIPT),
      unknownVersion: frameworkVersionFromScript("window.terminalize = () => {}"),
      explicit: defaultFrameworkCacheDirectory({ STILL_CACHE_DIR: "/cache/still" }),
      xdg: defaultFrameworkCacheDirectory({ XDG_CACHE_HOME: "/xdg" }),
    }).toEqual({
      fonts: ["Inter.ttf", "TRMNL16-Bold.ttf", "TRMNL16-Bold.woff2"],
      version: "3.4.7",
      unknownVersion: undefined,
      explicit: "/cache/still/trmnl-framework",
      xdg: "/xdg/still/trmnl-framework",
    });
  });
});

function fakeFetch(options: { failing?: string[] } = {}) {
  return vi.fn(async (url: string | URL | Request) => {
    const href = String(url);
    if (options.failing?.some((name) => href.endsWith(`/${name}`))) {
      return new Response("unavailable", { status: 503 });
    }
    if (href.endsWith("plugins.css")) {
      return new Response(CSS);
    }
    if (href.endsWith("plugins.js")) {
      return new Response(SCRIPT);
    }
    return new Response(`font ${href}`);
  });
}

async function temporaryDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), "still-framework-"));
  temporaryDirectories.push(directory);
  return directory;
}
