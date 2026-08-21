import { extname, resolve } from "node:path";
import { parseArgs } from "node:util";
import { CliError } from "./errors.js";

export const CLI_VERSION = "0.0.0";

export interface PreviewCommandOptions {
  command: "preview";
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
        "Try still dev src/Dashboard.tsx --output plugin/src/full.liquid.",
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
  command: "dev" | "preview",
  positionals: readonly string[],
  cwd: string,
): string {
  if (positionals.length === 0) {
    const outputExample =
      command === "dev" ? " --output plugin/src/full.liquid" : "";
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
  still dev <entry> --output <path>
  still build [options]
  still validate
  still doctor

Commands:
  preview   Print Framework HTML or write it to a .html or .liquid file
  dev       Render Framework HTML and update it when source files change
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
  return `Usage: still dev <entry> --output <path>

Options:
  -o, --output <path>  Write Framework HTML to a .html or .liquid file (required)
  -h, --help           Show this help

The entry file and JavaScript or TypeScript files in its directory are watched.`;
}
