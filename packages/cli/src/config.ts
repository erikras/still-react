// Unknown keys fail; a later validate command will reuse this parser.

import { readdir } from "node:fs/promises";
import { dirname, extname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { CliError } from "./errors.js";

export const CONFIG_SCHEMA_VERSION = 1 as const;

export type ReactTrmnlLayoutName =
  | "full"
  | "half-horizontal"
  | "half-vertical"
  | "quadrant";

export type ReactTrmnlLayouts = Partial<
  Record<ReactTrmnlLayoutName, string>
>;

export interface ReactTrmnlConfig {
  entry?: string;
  layouts?: ReactTrmnlLayouts;
  refresh?: number;
  schemaVersion?: typeof CONFIG_SCHEMA_VERSION;
}

export interface ResolvedReactTrmnlConfig {
  entry: string;
  layouts: Record<ReactTrmnlLayoutName, string>;
  refresh?: number;
  schemaVersion: typeof CONFIG_SCHEMA_VERSION;
}

export interface LoadedReactTrmnlConfig extends ResolvedReactTrmnlConfig {
  configFile: string | undefined;
}

const DEFAULT_ENTRY = "src/Dashboard.tsx";
const CONFIG_FILE_NAMES = [
  "trmnl.config.ts",
  "trmnl.config.mts",
  "trmnl.config.js",
  "trmnl.config.mjs",
  "react-trmnl.config.ts",
  "react-trmnl.config.mts",
  "react-trmnl.config.js",
  "react-trmnl.config.mjs",
] as const;
const LAYOUT_NAMES = [
  "full",
  "half-horizontal",
  "half-vertical",
  "quadrant",
] as const satisfies readonly ReactTrmnlLayoutName[];
const TOP_LEVEL_KEYS = new Set([
  "entry",
  "layouts",
  "refresh",
  "schemaVersion",
]);

export function defineConfig(): ReactTrmnlConfig;
export function defineConfig<const Config extends ReactTrmnlConfig>(
  config: Config,
): Config;
export function defineConfig(
  config: ReactTrmnlConfig = {},
): ReactTrmnlConfig {
  return config;
}

export function parseReactTrmnlConfig(
  input: unknown,
): ResolvedReactTrmnlConfig {
  const config = input ?? {};
  if (!isObject(config)) {
    throw new CliError("React TRMNL config must be an object.");
  }

  const unknownKeys = Object.keys(config).filter(
    (key) => !TOP_LEVEL_KEYS.has(key),
  );
  if (unknownKeys.length > 0) {
    throw new CliError(
      `Unknown React TRMNL config keys: ${unknownKeys.join(", ")}.`,
    );
  }

  const entry = config.entry === undefined ? DEFAULT_ENTRY : config.entry;
  if (!isNonEmptyString(entry)) {
    throw new CliError("React TRMNL config entry must be a non-empty string.");
  }

  const layouts = parseLayouts(config.layouts, entry);

  const refresh = config.refresh;
  if (
    refresh !== undefined &&
    (typeof refresh !== "number" ||
      !Number.isInteger(refresh) ||
      refresh < 1)
  ) {
    throw new CliError(
      "React TRMNL config refresh must be a positive integer in minutes.",
    );
  }

  const schemaVersion =
    config.schemaVersion === undefined
      ? CONFIG_SCHEMA_VERSION
      : config.schemaVersion;
  if (schemaVersion !== CONFIG_SCHEMA_VERSION) {
    throw new CliError(
      `Unsupported React TRMNL config schemaVersion. Supported schemaVersion: ${CONFIG_SCHEMA_VERSION}.`,
    );
  }

  return {
    entry,
    layouts,
    ...(refresh === undefined ? {} : { refresh }),
    schemaVersion,
  };
}

export async function loadReactTrmnlConfig(
  cwd = process.cwd(),
): Promise<LoadedReactTrmnlConfig> {
  const fileNames = await readdir(cwd);
  const configFileName = CONFIG_FILE_NAMES.find((fileName) =>
    fileNames.includes(fileName),
  );

  if (configFileName === undefined) {
    return {
      ...parseReactTrmnlConfig(undefined),
      configFile: undefined,
    };
  }

  const configFile = resolve(cwd, configFileName);
  let importedConfig: Record<string, unknown>;
  try {
    importedConfig = (await import(pathToFileURL(configFile).href)) as Record<
      string,
      unknown
    >;
  } catch (cause) {
    throw new CliError(`Could not import React TRMNL config: ${configFile}.`, {
      cause,
    });
  }

  if (!Object.hasOwn(importedConfig, "default")) {
    throw new CliError(
      `React TRMNL config must have a default export: ${configFile}.`,
    );
  }

  const defaultExport = importedConfig.default;
  if (!isObject(defaultExport)) {
    throw new CliError(
      `React TRMNL config default export must be an object: ${configFile}.`,
    );
  }

  const config = parseReactTrmnlConfig(defaultExport);
  const configDirectory = dirname(configFile);

  return {
    ...config,
    entry: resolve(configDirectory, config.entry),
    layouts: {
      full: resolve(configDirectory, config.layouts.full),
      "half-horizontal": resolve(
        configDirectory,
        config.layouts["half-horizontal"],
      ),
      "half-vertical": resolve(
        configDirectory,
        config.layouts["half-vertical"],
      ),
      quadrant: resolve(configDirectory, config.layouts.quadrant),
    },
    configFile,
  };
}

function parseLayouts(
  input: unknown,
  entry: string,
): Record<ReactTrmnlLayoutName, string> {
  const layouts = input === undefined ? {} : input;
  if (!isObject(layouts)) {
    throw new CliError("React TRMNL config layouts must be an object.");
  }

  const unknownKeys = Object.keys(layouts).filter(
    (key) => !LAYOUT_NAMES.includes(key as ReactTrmnlLayoutName),
  );
  if (unknownKeys.length > 0) {
    throw new CliError(
      `Unknown React TRMNL layout keys: ${unknownKeys.join(", ")}.`,
    );
  }

  const parsedLayouts: ReactTrmnlLayouts = {};
  for (const layoutName of LAYOUT_NAMES) {
    const value = layouts[layoutName];
    if (value === undefined) {
      continue;
    }
    if (!isNonEmptyString(value)) {
      throw new CliError(
        `React TRMNL config layout ${layoutName} must be a non-empty string.`,
      );
    }
    parsedLayouts[layoutName] = value;
  }

  const extension = extname(entry);
  const entryDirectory = dirname(entry);

  return {
    full: entry,
    "half-horizontal": join(entryDirectory, `HalfHorizontal${extension}`),
    "half-vertical": join(entryDirectory, `HalfVertical${extension}`),
    quadrant: join(entryDirectory, `Quadrant${extension}`),
    ...parsedLayouts,
  };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}
