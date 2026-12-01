import { mkdir, mkdtemp, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { CliError } from "./errors.js";

export const FRAMEWORK_ORIGIN = "https://trmnl.com";
export const FRAMEWORK_CSS_URL = `${FRAMEWORK_ORIGIN}/css/latest/plugins.css`;
export const FRAMEWORK_JS_URL = `${FRAMEWORK_ORIGIN}/js/latest/plugins.js`;
const CSS_FILE = "plugins.css";
const JS_FILE = "plugins.js";
const METADATA_FILE = "framework.json";
const FONTS_DIRECTORY = "fonts";
const DOWNLOAD_TIMEOUT_MS = 120_000;

export interface FrameworkAssets {
  source: "cache" | "download" | "vendored" | "unavailable";
  /** Directory holding plugins.css, plugins.js, and fonts/. */
  directory?: string;
  /** Framework release, such as 3.4.7, when known. */
  version?: string;
  fetchedAt?: string;
  hasScript: boolean;
  warning?: string;
}

export interface LoadFrameworkOptions {
  /** A vendored copy laid out like the cache; never touches the network. */
  vendoredDirectory?: string;
  cacheDirectory?: string;
  offline?: boolean;
  /** Download again even when a cached copy exists. */
  refresh?: boolean;
  fetch?: typeof fetch;
  now?: () => Date;
  log?: (message: string) => void;
}

interface FrameworkMetadata {
  version?: string;
  fetchedAt?: string;
  cssUrl?: string;
  jsUrl?: string;
  fonts?: string[];
}

export function defaultFrameworkCacheDirectory(
  env: Readonly<NodeJS.ProcessEnv> = process.env,
): string {
  const cacheRoot =
    env.STILL_CACHE_DIR ??
    join(env.XDG_CACHE_HOME ?? join(homedir(), ".cache"), "still");
  return join(cacheRoot, "trmnl-framework");
}

/**
 * Finds TRMNL's Framework CSS and JS for the local preview. A cached or
 * vendored copy is used as-is so the preview works offline; otherwise the
 * latest release is downloaded once, along with the fonts its CSS loads from
 * /fonts. Failing to get the files never stops the preview.
 */
export async function loadFrameworkAssets(
  options: LoadFrameworkOptions = {},
): Promise<FrameworkAssets> {
  if (options.vendoredDirectory !== undefined) {
    return readVendored(resolve(options.vendoredDirectory));
  }

  const directory = options.cacheDirectory ?? defaultFrameworkCacheDirectory();
  const cached = await readAssets(directory, "cache");
  if (cached !== undefined && options.refresh !== true) {
    return cached;
  }
  if (options.offline === true) {
    return (
      cached ?? {
        source: "unavailable",
        hasScript: false,
        warning:
          "No cached TRMNL Framework CSS. Run still dev once while online, or pass --framework-dir.",
      }
    );
  }

  try {
    options.log?.("[still] Downloading TRMNL Framework CSS, JS, and fonts (first run only)...");
    const metadata = await download(directory, options);
    return {
      source: "download",
      directory,
      hasScript: true,
      ...(metadata.version === undefined ? {} : { version: metadata.version }),
      ...(metadata.fetchedAt === undefined ? {} : { fetchedAt: metadata.fetchedAt }),
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    if (cached !== undefined) {
      return { ...cached, warning: `Could not refresh TRMNL Framework CSS (${reason}); using the cached copy.` };
    }
    return {
      source: "unavailable",
      hasScript: false,
      warning: `Could not download TRMNL Framework CSS (${reason}). The preview is unstyled until it can; pass --framework-dir for a vendored copy.`,
    };
  }
}

export function frameworkVersionFromScript(script: string): string | undefined {
  return /__TRMNL_BUILD__\s*=\s*['"]plugins\.js v([\w.-]+)['"]/u.exec(script)?.[1];
}

/** Root-relative font files referenced by plugins.css, such as TRMNL16-Bold.woff2. */
export function frameworkFontFiles(css: string): string[] {
  const fonts = new Set<string>();
  for (const match of css.matchAll(/url\(\s*["']?\/fonts\/([\w.-]+)["']?\s*\)/gu)) {
    fonts.add(match[1] as string);
  }
  return [...fonts].sort();
}

async function readVendored(directory: string): Promise<FrameworkAssets> {
  const assets = await readAssets(directory, "vendored");
  if (assets === undefined) {
    throw new CliError(`No ${CSS_FILE} in the Framework directory ${directory}.`, {
      hint: "Copy a cached download (see still dev --help) or plugins.css, plugins.js, and fonts/ from TRMNL into it.",
    });
  }
  return assets;
}

async function readAssets(
  directory: string,
  source: "cache" | "vendored",
): Promise<FrameworkAssets | undefined> {
  if (!(await isFile(join(directory, CSS_FILE)))) {
    return undefined;
  }
  const hasScript = await isFile(join(directory, JS_FILE));
  const metadata = await readMetadata(directory);
  const version =
    metadata.version ??
    (hasScript
      ? frameworkVersionFromScript(await readFile(join(directory, JS_FILE), "utf8"))
      : undefined);
  return {
    source,
    directory,
    hasScript,
    ...(version === undefined ? {} : { version }),
    ...(metadata.fetchedAt === undefined ? {} : { fetchedAt: metadata.fetchedAt }),
  };
}

async function readMetadata(directory: string): Promise<FrameworkMetadata> {
  try {
    const parsed: unknown = JSON.parse(
      await readFile(join(directory, METADATA_FILE), "utf8"),
    );
    return typeof parsed === "object" && parsed !== null
      ? (parsed as FrameworkMetadata)
      : {};
  } catch {
    return {};
  }
}

async function download(
  directory: string,
  options: LoadFrameworkOptions,
): Promise<FrameworkMetadata> {
  const fetchImpl = options.fetch ?? fetch;
  const now = options.now ?? (() => new Date());
  const [css, script] = await Promise.all([
    fetchBytes(fetchImpl, FRAMEWORK_CSS_URL),
    fetchBytes(fetchImpl, FRAMEWORK_JS_URL),
  ]);
  const fontFiles = frameworkFontFiles(css.toString("utf8"));
  const fonts = await Promise.all(
    fontFiles.map(async (file) => {
      try {
        return { file, bytes: await fetchBytes(fetchImpl, `${FRAMEWORK_ORIGIN}/fonts/${file}`) };
      } catch {
        return { file, bytes: undefined };
      }
    }),
  );
  const missingFonts = fonts.filter((font) => font.bytes === undefined);
  if (missingFonts.length > 0) {
    options.log?.(
      `[still] Could not download ${missingFonts.length} TRMNL font(s); text may fall back to other fonts.`,
    );
  }

  const version = frameworkVersionFromScript(script.toString("utf8"));
  const metadata: FrameworkMetadata = {
    ...(version === undefined ? {} : { version }),
    fetchedAt: now().toISOString(),
    cssUrl: FRAMEWORK_CSS_URL,
    jsUrl: FRAMEWORK_JS_URL,
    fonts: fonts.flatMap((font) => (font.bytes === undefined ? [] : [font.file])),
  };

  // Stage beside the cache and swap it in so a failed download never leaves
  // a half-written copy behind.
  await mkdir(dirname(directory), { recursive: true });
  const staging = await mkdtemp(join(dirname(directory), `${basename(directory)}.`));
  try {
    await mkdir(join(staging, FONTS_DIRECTORY));
    await writeFile(join(staging, CSS_FILE), css);
    await writeFile(join(staging, JS_FILE), script);
    for (const font of fonts) {
      if (font.bytes !== undefined) {
        await writeFile(join(staging, FONTS_DIRECTORY, font.file), font.bytes);
      }
    }
    await writeFile(
      join(staging, METADATA_FILE),
      `${JSON.stringify(metadata, null, 2)}\n`,
    );
    await rm(directory, { recursive: true, force: true });
    await rename(staging, directory);
  } catch (error) {
    await rm(staging, { recursive: true, force: true });
    throw error;
  }
  return metadata;
}

async function fetchBytes(fetchImpl: typeof fetch, url: string): Promise<Buffer> {
  const response = await fetchImpl(url, {
    signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`${url} returned HTTP ${response.status}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

async function isFile(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
}
