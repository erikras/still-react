import { extname, resolve } from "node:path";
import { parseArgs } from "node:util";
import { CliError } from "./errors.js";

export const CLI_VERSION = "0.0.0";

export interface RenderCommandOptions {
  command: "render";
  entryPath: string;
  outputPath?: string;
}

export interface DevCommandOptions {
  command: "dev";
  entryPath: string;
  outputPath: string;
}

export interface BuildCommandOptions {
  command: "build";
  outputPath: string;
}

export interface ValidateCommandOptions {
  command: "validate";
}

export type CommandOptions =
  | BuildCommandOptions
  | DevCommandOptions
  | RenderCommandOptions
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
    command !== "render" &&
    command !== "dev" &&
    command !== "build" &&
    command !== "validate"
  ) {
    throw new CliError(`Unknown command ${JSON.stringify(command)}.`, {
      hint: "Run react-trmnl --help to list the available commands.",
    });
  }

  try {
    if (command === "render") {
      return parseRender(commandArgs, cwd);
    }
    if (command === "dev") {
      return parseDev(commandArgs, cwd);
    }
    return command === "build"
      ? parseBuild(commandArgs, cwd)
      : parseValidate(commandArgs);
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

function parseRender(args: readonly string[], cwd: string): ParseResult {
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
    return { type: "message", message: renderHelp() };
  }

  const entryPath = requiredEntry("render", parsed.positionals, cwd);
  const outputPath = optionalOutputPath(parsed.values.output, cwd);

  return {
    type: "command",
    options: {
      command: "render",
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
    },
  });
  if (parsed.values.help) {
    return { type: "message", message: devHelp() };
  }

  const entryPath = requiredEntry("dev", parsed.positionals, cwd);
  const output = parsed.values.output;
  if (output === undefined) {
    throw new CliError("The dev command needs --output <path>.", {
      hint:
        "Try react-trmnl dev src/Dashboard.tsx --output plugin/src/full.liquid.",
    });
  }

  return {
    type: "command",
    options: {
      command: "dev",
      entryPath,
      outputPath: requiredOutputPath(output, cwd),
    },
  };
}

function requiredEntry(
  command: "dev" | "render",
  positionals: readonly string[],
  cwd: string,
): string {
  if (positionals.length === 0) {
    const outputExample =
      command === "dev" ? " --output plugin/src/full.liquid" : "";
    throw new CliError(`The ${command} command needs a dashboard entry file.`, {
      hint: `Try react-trmnl ${command} src/Dashboard.tsx${outputExample}.`,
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
  return `react-trmnl ${CLI_VERSION}

Render React dashboards to TRMNL Framework HTML.

Usage:
  react-trmnl render <entry> [options]
  react-trmnl dev <entry> --output <path>
  react-trmnl build [options]
  react-trmnl validate

Commands:
  render  Print Framework HTML or write it to a .html or .liquid file
  dev     Render Framework HTML and update it when source files change
  build   Write an immutable artifact directory plus manifest.json
  validate  Check config schema and configured layouts without writing or uploading

Run react-trmnl <command> --help for command options.`;
}

function buildHelp(): string {
  return `Usage: react-trmnl build [options]

Options:
  -o, --output <dir>  Write the artifact directory (default: dist)
  -h, --help          Show this help

Build reads defineConfig or its defaults and never uploads to TRMNL.`;
}

function validateHelp(): string {
  return `Usage: react-trmnl validate

Options:
  -h, --help  Show this help

Validate reads defineConfig or its defaults, checks config schema and illegal trees, and never uploads to TRMNL.`;
}

function renderHelp(): string {
  return `Usage: react-trmnl render <entry> [options]

Options:
  -o, --output <path>  Write Framework HTML to a .html or .liquid file
  -h, --help           Show this help

Without --output, the generated HTML is written to stdout.`;
}

function devHelp(): string {
  return `Usage: react-trmnl dev <entry> --output <path>

Options:
  -o, --output <path>  Write Framework HTML to a .html or .liquid file (required)
  -h, --help           Show this help

The entry file and JavaScript or TypeScript files in its directory are watched.`;
}
