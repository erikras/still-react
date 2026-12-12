import { extname, resolve } from "node:path";
import { parseArgs } from "node:util";
import { CliError } from "./errors.js";

export const CLI_VERSION = "0.4.0";

export interface PreviewCommandOptions {
  command: "preview";
  entryPath: string;
  outputPath?: string;
}

export interface DevCommandOptions {
  command: "dev";
  /** Defaults to the still.config entry. */
  entryPath?: string;
  /** Required without the preview server; optional with it. */
  outputPath?: string;
  /** Start the browser preview server (default). */
  serve: boolean;
  port?: number;
  host?: string;
  open?: boolean;
  present?: boolean;
  frameworkDirectory?: string;
  offline?: boolean;
  refreshFramework?: boolean;
  /** Re-render this often without a save. */
  rerenderSeconds?: number;
  /** Markdown whose "## 1." section holds screen 1's speaker notes. */
  notesPath?: string;
}

export interface BuildCommandOptions {
  command: "build";
  outputPath: string;
}

export interface ValidateCommandOptions {
  command: "validate";
}

export interface DoctorCommandOptions {
  command: "doctor";
}

export type CommandOptions =
  | BuildCommandOptions
  | DevCommandOptions
  | DoctorCommandOptions
  | PreviewCommandOptions
  | ValidateCommandOptions;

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
    return { type: "message", message: CLI_VERSION };
  }
  if (
    command !== "preview" &&
    command !== "dev" &&
    command !== "build" &&
    command !== "validate" &&
    command !== "doctor"
  ) {
    throw new CliError(`Unknown command ${JSON.stringify(command)}.`, {
      hint: "Run still --help to list the available commands.",
    });
  }

  try {
    if (command === "preview") {
      return parsePreview(commandArgs, cwd);
    }
    if (command === "dev") {
      return parseDev(commandArgs, cwd);
    }
    if (command === "build") {
      return parseBuild(commandArgs, cwd);
    }
    return command === "validate"
      ? parseValidate(commandArgs)
      : parseDoctor(commandArgs);
  } catch (error) {
    if (error instanceof CliError) {
      throw error;
    }
    throw new CliError(
      error instanceof Error ? error.message : "Could not parse command options.",
      { hint: `Run still ${command} --help for usage.` },
    );
  }
}

function parseValidate(args: readonly string[]): ParseResult {
  const parsed = parseArgs({
    args,
    allowPositionals: true,
    strict: true,
    options: {
      help: { type: "boolean", short: "h", default: false },
    },
  });
  if (parsed.positionals.length > 0) {
    throw new CliError("The validate command does not accept an entry argument.", {
      hint: "Validate reads defineConfig or its defaults, not a CLI entry.",
    });
  }
  if (parsed.values.help) {
    return { type: "message", message: validateHelp() };
  }

  return { type: "command", options: { command: "validate" } };
}

function parseDoctor(args: readonly string[]): ParseResult {
  const parsed = parseArgs({
    args,
    allowPositionals: true,
    strict: true,
    options: {
      help: { type: "boolean", short: "h", default: false },
    },
  });
  if (parsed.positionals.length > 0) {
    throw new CliError("The doctor command does not accept an entry argument.");
  }
  if (parsed.values.help) {
    return { type: "message", message: doctorHelp() };
  }

  return { type: "command", options: { command: "doctor" } };
}

function parseBuild(args: readonly string[], cwd: string): ParseResult {
  const parsed = parseArgs({
    args,
    allowPositionals: true,
    strict: true,
    options: {
      help: { type: "boolean", short: "h", default: false },
      output: { type: "string", short: "o" },
    },
  });
  if (parsed.values.help) {
    return { type: "message", message: buildHelp() };
  }
  if (parsed.positionals.length > 0) {
    throw new CliError("The build command does not accept an entry argument.", {
      hint: "Build reads defineConfig or its defaults, not a CLI entry.",
    });
  }

  const output = parsed.values.output ?? "dist";
  if (output.trim().length === 0) {
    throw new CliError("Output path must not be empty.");
  }

  return {
    type: "command",
    options: {
      command: "build",
      outputPath: resolve(cwd, output),
    },
  };
}

function parsePreview(args: readonly string[], cwd: string): ParseResult {
  const parsed = parseArgs({
    args,
    allowPositionals: true,
    strict: true,
    options: {
      help: { type: "boolean", short: "h", default: false },
      output: { type: "string", short: "o" },
    },
  });
  if (parsed.values.help) {
    return { type: "message", message: previewHelp() };
  }

  const entryPath = requiredEntry("preview", parsed.positionals, cwd);
  const outputPath = optionalOutputPath(parsed.values.output, cwd);

  return {
    type: "command",
    options: {
      command: "preview",
      entryPath,
      ...(outputPath === undefined ? {} : { outputPath }),
    },
  };
}

function parseDev(args: readonly string[], cwd: string): ParseResult {
  const parsed = parseArgs({
    args,
    allowPositionals: true,
    strict: true,
    options: {
      help: { type: "boolean", short: "h", default: false },
      output: { type: "string", short: "o" },
      "no-serve": { type: "boolean", default: false },
      port: { type: "string", short: "p" },
      host: { type: "string" },
      "no-open": { type: "boolean", default: false },
      present: { type: "boolean", default: false },
      "framework-dir": { type: "string" },
      offline: { type: "boolean", default: false },
      "refresh-framework": { type: "boolean", default: false },
      rerender: { type: "string" },
      notes: { type: "string" },
    },
  });
  if (parsed.values.help) {
    return { type: "message", message: devHelp() };
  }

  const serve = !parsed.values["no-serve"];
  const output = parsed.values.output;
  const entryPath =
    serve && parsed.positionals.length === 0
      ? undefined
      : requiredEntry("dev", parsed.positionals, cwd);
  if (!serve && output === undefined) {
    throw new CliError("The dev command needs --output <path> with --no-serve.", {
      hint:
        "Try still dev src/Dashboard.tsx --output plugin/src/full.liquid, or drop --no-serve for the browser preview.",
    });
  }
  if (!serve) {
    const previewFlags = [
      "port",
      "host",
      "no-open",
      "present",
      "framework-dir",
      "offline",
      "refresh-framework",
      "rerender",
      "notes",
    ].filter((flag) => {
      const value = parsed.values[flag as keyof typeof parsed.values];
      return value !== undefined && value !== false;
    });
    if (previewFlags.length > 0) {
      throw new CliError(
        `--${previewFlags[0]} only applies to the preview server, which --no-serve turns off.`,
      );
    }
  }
  if (parsed.values.offline && parsed.values["refresh-framework"]) {
    throw new CliError("--offline and --refresh-framework cannot be combined.");
  }

  const port = parsed.values.port === undefined ? undefined : parsePort(parsed.values.port);
  const rerenderSeconds =
    parsed.values.rerender === undefined ? undefined : parseSeconds(parsed.values.rerender);
  const host = parsed.values.host;
  if (host !== undefined && host.trim().length === 0) {
    throw new CliError("Host must not be empty.");
  }

  return {
    type: "command",
    options: {
      command: "dev",
      ...(entryPath === undefined ? {} : { entryPath }),
      ...(output === undefined ? {} : { outputPath: requiredOutputPath(output, cwd) }),
      serve,
      ...(serve
        ? {
            open: !parsed.values["no-open"],
            present: parsed.values.present,
            offline: parsed.values.offline,
            refreshFramework: parsed.values["refresh-framework"],
            ...(port === undefined ? {} : { port }),
            ...(host === undefined ? {} : { host }),
            ...(rerenderSeconds === undefined ? {} : { rerenderSeconds }),
            ...(parsed.values.notes === undefined
              ? {}
              : { notesPath: resolve(cwd, parsed.values.notes) }),
            ...(parsed.values["framework-dir"] === undefined
              ? {}
              : { frameworkDirectory: resolve(cwd, parsed.values["framework-dir"]) }),
          }
        : {}),
    },
  };
}

function parsePort(value: string): number {
  const port = Number(value);
  if (!/^\d+$/u.test(value) || !Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new CliError(`Port must be a whole number from 1 to 65535; received ${JSON.stringify(value)}.`);
  }
  return port;
}

function parseSeconds(value: string): number {
  const seconds = Number(value);
  if (!/^\d+$/u.test(value) || seconds < 1) {
    throw new CliError(`--rerender takes a whole number of seconds, 1 or more; received ${JSON.stringify(value)}.`);
  }
  return seconds;
}

function requiredEntry(
  command: "dev" | "preview",
  positionals: readonly string[],
  cwd: string,
): string {
  if (positionals.length === 0) {
    const outputExample =
      command === "dev" ? " --no-serve --output plugin/src/full.liquid" : "";
    throw new CliError(`The ${command} command needs a dashboard entry file.`, {
      hint: `Try still ${command} src/Dashboard.tsx${outputExample}.`,
    });
  }
  if (positionals.length > 1) {
    throw new CliError(
      `Expected one dashboard entry file, received ${positionals.length}.`,
    );
  }
  return resolve(cwd, positionals[0] as string);
}

function optionalOutputPath(
  output: string | undefined,
  cwd: string,
): string | undefined {
  return output === undefined ? undefined : requiredOutputPath(output, cwd);
}

function requiredOutputPath(output: string, cwd: string): string {
  if (output.trim().length === 0) {
    throw new CliError("Output path must not be empty.");
  }
  const extension = extname(output).toLowerCase();
  if (extension !== ".html" && extension !== ".liquid") {
    throw new CliError(
      `Output path must end in .html or .liquid; received ${JSON.stringify(output)}.`,
    );
  }
  return resolve(cwd, output);
}

function mainHelp(): string {
  return `still ${CLI_VERSION}

Build React applications for still displays. TRMNL is the first target.

Usage:
  still preview <entry> [options]
  still dev [entry] [options]
  still build [options]
  still validate
  still doctor

Commands:
  preview   Print Framework HTML or write it to a .html or .liquid file
  dev       Live browser preview that re-renders on save; can also write and upload Liquid
  build     Write an immutable artifact directory plus manifest.json
  validate  Check config schema and configured layouts without writing or uploading
  doctor    Check Node, packages, config, and environment

Run still <command> --help for command options.`;
}

function buildHelp(): string {
  return `Usage: still build [options]

Options:
  -o, --output <dir>  Write the artifact directory (default: dist)
  -h, --help          Show this help

Build reads defineConfig or its defaults and never uploads to TRMNL.`;
}

function validateHelp(): string {
  return `Usage: still validate

Options:
  -h, --help  Show this help

Validate reads defineConfig or its defaults, checks config schema and illegal trees, and never uploads to TRMNL.`;
}

function doctorHelp(): string {
  return `Usage: still doctor

Options:
  -h, --help  Show this help

Doctor checks Node, Still packages, config, TRMNL environment keys, zip, and trmnlp.
Missing TRMNL keys, zip, or trmnlp are warnings and still exit 0.
Node, package, or config failures exit 1. Doctor never uploads.`;
}

function previewHelp(): string {
  return `Usage: still preview <entry> [options]

Options:
  -o, --output <path>  Write Framework HTML to a .html or .liquid file
  -h, --help           Show this help

Without --output, the generated HTML is written to stdout.`;
}

function devHelp(): string {
  return `Usage: still dev [entry] [options]

Starts a local preview server and opens it in the browser. Every save
re-renders through renderToMarkup and repaints the screen in place.

Options:
  -o, --output <path>     Also write Framework HTML to a .html or .liquid file
                          (and upload the plugin archive when TRMNL_PLUGIN_ID
                          and TRMNL_API_KEY are set)
  -p, --port <number>     Preview port (default: 4567, or the next free port)
      --host <address>    Preview host (default: 127.0.0.1)
      --no-open           Do not open a browser
      --present           Open the preview in presentation mode
      --framework-dir <dir>
                          Use a vendored TRMNL Framework copy (plugins.css,
                          plugins.js, fonts/) instead of the download cache
      --offline           Never download the TRMNL Framework; use the cache
      --refresh-framework Download the latest TRMNL Framework again
      --rerender <seconds>
                          Also re-render every <seconds> without a save, so
                          data hooks fetch again
      --notes <file>      Speaker notes for an entry that exports screens: a
                          Markdown file where "## 1." starts screen 1's notes.
                          The speaker view at /speaker shows them
      --no-serve          Skip the preview server: watch and write --output only
  -h, --help              Show this help

The entry defaults to the still.config entry; mashup layouts come from the
config or sit next to the entry. The project (the directory holding
still.config, or the entry's directory without one) is watched.
The TRMNL Framework is downloaded once to ~/.cache/still/trmnl-framework
(override with STILL_CACHE_DIR); copy that directory to vendor it.`;
}
