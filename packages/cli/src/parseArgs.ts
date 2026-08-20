import { parseArgs } from "node:util";
import { basename, extname, resolve } from "node:path";
import { trmnlOg } from "@react-trmnl/device-trmnl";
import type { CliRenderOptions, OutputFormat } from "./types.js";
import { CliError } from "./errors.js";

const VERSION = "0.0.0";
const MAX_REFRESH_INTERVAL_SECONDS = Math.floor(0x7fff_ffff / 1_000);

const COMMON_OPTIONS = {
  artifacts: { type: "string" },
  "color-mode": { type: "string" },
  debug: { type: "boolean", default: false },
  device: { type: "string", default: "trmnl-og" },
  dither: { type: "string" },
  help: { type: "boolean", short: "h", default: false },
  "no-artifacts": { type: "boolean", default: false },
  threshold: { type: "string" },
} as const;

export interface BaseCommandOptions {
  artifactsDir: string | false;
  command: "render" | "dev" | "serve";
  entryPath: string;
  renderOptions: CliRenderOptions;
}

export interface RenderCommandOptions extends BaseCommandOptions {
  command: "render";
  format: OutputFormat;
  outputPath: string;
}

export interface ServerCommandOptions extends BaseCommandOptions {
  command: "dev" | "serve";
  host: string;
  port: number;
  /** Seconds between hosted data refreshes; undefined in development mode. */
  refreshIntervalSeconds?: number;
}

export type CommandOptions = RenderCommandOptions | ServerCommandOptions;

export type ParseResult =
  | { type: "command"; options: CommandOptions }
  | { type: "message"; message: string };

export function parseCliArgs(
  argv: readonly string[],
  cwd = process.cwd(),
): ParseResult {
  const [command, ...commandArgs] = argv;
  if (command === undefined || command === "--help" || command === "-h") {
    return { type: "message", message: mainHelp() };
  }
  if (command === "--version" || command === "-V") {
    return { type: "message", message: VERSION };
  }
  if (command !== "render" && command !== "dev" && command !== "serve") {
    throw new CliError(`Unknown command ${JSON.stringify(command)}.`, {
      hint: "Run react-trmnl --help to list the available commands.",
    });
  }

  try {
    return command === "render"
      ? parseRender(commandArgs, cwd)
      : parseServer(command, commandArgs, cwd);
  } catch (error) {
    if (error instanceof CliError) {
      throw error;
    }
    throw new CliError(
      error instanceof Error ? error.message : "Could not parse command options.",
      { hint: `Run react-trmnl ${command} --help for usage.` },
    );
  }
}

function parseRender(args: readonly string[], cwd: string): ParseResult {
  const parsed = parseArgs({
    args,
    allowPositionals: true,
    strict: true,
    options: {
      ...COMMON_OPTIONS,
      format: { type: "string", short: "f" },
      output: { type: "string", short: "o" },
    },
  });
  if (parsed.values.help) {
    return { type: "message", message: renderHelp() };
  }

  const entryPath = requiredEntry(parsed.positionals, cwd, "render");
  const explicitFormat = optionalFormat(parsed.values.format);
  if (parsed.values.output !== undefined && parsed.values.output.trim().length === 0) {
    throw new CliError("Output path must not be empty.");
  }
  const outputExtension = parsed.values.output
    ? extname(parsed.values.output).toLowerCase()
    : undefined;
  const inferredFormat =
    outputExtension === ".svg"
      ? "svg"
      : outputExtension === ".png"
        ? "png"
        : undefined;
  if (
    outputExtension !== undefined &&
    outputExtension.length > 0 &&
    inferredFormat === undefined
  ) {
    throw new CliError(
      `Output path must end in .png or .svg; received ${JSON.stringify(parsed.values.output)}.`,
    );
  }
  const format = explicitFormat ?? inferredFormat ?? "png";
  if (
    explicitFormat !== undefined &&
    inferredFormat !== undefined &&
    explicitFormat !== inferredFormat
  ) {
    throw new CliError(
      `--format ${explicitFormat} does not match output path ${JSON.stringify(parsed.values.output)}.`,
    );
  }
  const defaultName = `${basename(entryPath, extname(entryPath))}.${format}`;

  return {
    type: "command",
    options: {
      command: "render",
      entryPath,
      format,
      outputPath: resolve(cwd, parsed.values.output ?? defaultName),
      artifactsDir: artifactsDirectory(parsed.values, cwd),
      renderOptions: renderOptions(parsed.values),
    },
  };
}

function parseServer(
  command: "dev" | "serve",
  args: readonly string[],
  cwd: string,
): ParseResult {
  const parsed = parseArgs({
    args,
    allowPositionals: true,
    strict: true,
    options: {
      ...COMMON_OPTIONS,
      host: { type: "string", default: "127.0.0.1" },
      port: { type: "string", short: "p", default: "4317" },
      ...(command === "serve"
        ? { refresh: { type: "string", default: "900" } as const }
        : {}),
    },
  });
  if (parsed.values.help) {
    return { type: "message", message: serverHelp(command) };
  }

  const port = Number(parsed.values.port);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new CliError(
      `Port must be an integer from 1 to 65535; received ${JSON.stringify(parsed.values.port)}.`,
    );
  }
  const host = parsed.values.host.trim();
  if (host.length === 0) {
    throw new CliError("Host must be a non-empty hostname or IP address.");
  }
  const refreshIntervalSeconds =
    parsed.values.refresh === undefined
      ? undefined
      : Number(parsed.values.refresh);
  if (
    refreshIntervalSeconds !== undefined &&
    (!Number.isInteger(refreshIntervalSeconds) ||
      refreshIntervalSeconds < 1 ||
      refreshIntervalSeconds > MAX_REFRESH_INTERVAL_SECONDS)
  ) {
    throw new CliError(
      `Refresh interval must be a positive integer no greater than ${MAX_REFRESH_INTERVAL_SECONDS} seconds; received ${JSON.stringify(parsed.values.refresh)}.`,
    );
  }

  return {
    type: "command",
    options: {
      command,
      entryPath: requiredEntry(parsed.positionals, cwd, command),
      host,
      port,
      artifactsDir: artifactsDirectory(parsed.values, cwd),
      renderOptions: renderOptions(parsed.values),
      ...(refreshIntervalSeconds === undefined
        ? {}
        : { refreshIntervalSeconds }),
    },
  };
}

function requiredEntry(
  positionals: readonly string[],
  cwd: string,
  command: string,
): string {
  if (positionals.length === 0) {
    throw new CliError(`The ${command} command needs a dashboard entry file.`, {
      hint: `Try react-trmnl ${command} src/Dashboard.tsx.`,
    });
  }
  if (positionals.length > 1) {
    throw new CliError(
      `Expected one dashboard entry file, received ${positionals.length}.`,
    );
  }
  return resolve(cwd, positionals[0] as string);
}

function optionalFormat(value: string | undefined): OutputFormat | undefined {
  if (value === undefined || value === "png" || value === "svg") {
    return value;
  }
  throw new CliError(
    `Output format must be "png" or "svg"; received ${JSON.stringify(value)}.`,
  );
}

function renderOptions(values: {
  "color-mode"?: string;
  debug?: boolean;
  device?: string;
  dither?: string;
  threshold?: string;
}): CliRenderOptions {
  if (values.device !== "trmnl-og") {
    throw new CliError(
      `Only the "trmnl-og" device is available; received ${JSON.stringify(values.device)}.`,
    );
  }
  if (
    values["color-mode"] !== undefined &&
    values["color-mode"] !== "1bit" &&
    values["color-mode"] !== "2bit"
  ) {
    throw new CliError(
      `Color mode must be "1bit" or "2bit"; received ${JSON.stringify(values["color-mode"])}.`,
    );
  }
  if (
    values.dither !== undefined &&
    values.dither !== "none" &&
    values.dither !== "bayer"
  ) {
    throw new CliError(
      `Dither mode must be "none" or "bayer"; received ${JSON.stringify(values.dither)}.`,
    );
  }
  const threshold =
    values.threshold === undefined ? undefined : Number(values.threshold);
  if (
    threshold !== undefined &&
    (!Number.isInteger(threshold) || threshold < 0 || threshold > 255)
  ) {
    throw new CliError(
      `Threshold must be an integer from 0 to 255; received ${JSON.stringify(values.threshold)}.`,
    );
  }

  return {
    device: trmnlOg,
    ...(values["color-mode"] === undefined
      ? {}
      : { colorMode: values["color-mode"] }),
    ...(values.debug ? { debug: true } : {}),
    ...(values.dither === undefined ? {} : { dither: values.dither }),
    ...(threshold === undefined ? {} : { threshold }),
  };
}

function artifactsDirectory(
  values: { artifacts?: string; "no-artifacts"?: boolean },
  cwd: string,
): string | false {
  if (values.artifacts !== undefined && values["no-artifacts"]) {
    throw new CliError("--artifacts and --no-artifacts cannot be used together.");
  }
  if (values["no-artifacts"]) {
    return false;
  }
  if (values.artifacts !== undefined && values.artifacts.trim().length === 0) {
    throw new CliError("Artifacts directory must not be empty.");
  }
  return resolve(cwd, values.artifacts ?? ".render");
}

function mainHelp(): string {
  return `react-trmnl ${VERSION}

Render and preview browserless React dashboards for TRMNL.

Usage:
  react-trmnl render <entry> [options]
  react-trmnl dev <entry> [options]
  react-trmnl serve <entry> [options]

Commands:
  render  Write one PNG or SVG frame
  dev     Watch source files and live-update a local preview
  serve   Cache and periodically refresh a hosted TRMNL frame

Run react-trmnl <command> --help for command options.`;
}

function renderHelp(): string {
  return `Usage: react-trmnl render <entry> [options]

Options:
  -o, --output <path>       Output path (default: <entry-name>.png)
  -f, --format <png|svg>    Output format; inferred from --output when possible
      --device <name>       Device profile (default: trmnl-og)
      --color-mode <mode>   PNG mode: 1bit or 2bit
      --dither <mode>       PNG dithering: none or bayer
      --threshold <0-255>   1-bit luminance threshold
      --debug               Include layout bounds in the selected output
      --artifacts <dir>     Debug artifact directory (default: .render)
      --no-artifacts        Do not write intermediate artifacts
  -h, --help                Show this help`;
}

function serverHelp(command: "dev" | "serve"): string {
  const refreshOption =
    command === "serve"
      ? "      --refresh <seconds>   Data refresh interval (default: 900)\n"
      : "";
  return `Usage: react-trmnl ${command} <entry> [options]

Options:
  -p, --port <number>       Preview port (default: 4317)
      --host <host>         Bind address (default: 127.0.0.1)
      --device <name>       Device profile (default: trmnl-og)
      --color-mode <mode>   PNG mode: 1bit or 2bit
      --dither <mode>       PNG dithering: none or bayer
      --threshold <0-255>   1-bit luminance threshold
${refreshOption}      --debug               Include layout bounds in served frame
      --artifacts <dir>     Debug artifact directory (default: .render)
      --no-artifacts        Do not write intermediate artifacts
  -h, --help                Show this help`;
}
