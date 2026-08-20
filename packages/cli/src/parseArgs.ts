import { extname, resolve } from "node:path";
import { parseArgs } from "node:util";
import { CliError } from "./errors.js";

const VERSION = "0.0.0";

export interface RenderCommandOptions {
  command: "render";
  entryPath: string;
  outputPath?: string;
}

export type ParseResult =
  | { type: "command"; options: RenderCommandOptions }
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
  if (command !== "render") {
    throw new CliError(`Unknown command ${JSON.stringify(command)}.`, {
      hint: "Run react-trmnl --help to list the available commands.",
    });
  }

  try {
    return parseRender(commandArgs, cwd);
  } catch (error) {
    if (error instanceof CliError) {
      throw error;
    }
    throw new CliError(
      error instanceof Error ? error.message : "Could not parse command options.",
      { hint: "Run react-trmnl render --help for usage." },
    );
  }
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

  const entryPath = requiredEntry(parsed.positionals, cwd);
  const output = parsed.values.output;
  if (output !== undefined && output.trim().length === 0) {
    throw new CliError("Output path must not be empty.");
  }
  if (output !== undefined && extname(output).toLowerCase() !== ".html") {
    throw new CliError(
      `Output path must end in .html; received ${JSON.stringify(output)}.`,
    );
  }

  return {
    type: "command",
    options: {
      command: "render",
      entryPath,
      ...(output === undefined ? {} : { outputPath: resolve(cwd, output) }),
    },
  };
}

function requiredEntry(positionals: readonly string[], cwd: string): string {
  if (positionals.length === 0) {
    throw new CliError("The render command needs a dashboard entry file.", {
      hint: "Try react-trmnl render src/Dashboard.tsx.",
    });
  }
  if (positionals.length > 1) {
    throw new CliError(
      `Expected one dashboard entry file, received ${positionals.length}.`,
    );
  }
  return resolve(cwd, positionals[0] as string);
}

function mainHelp(): string {
  return `react-trmnl ${VERSION}

Render React dashboards to TRMNL Framework HTML.

Usage:
  react-trmnl render <entry> [options]

Commands:
  render  Print Framework HTML or write it to a .html file

Run react-trmnl render --help for command options.`;
}

function renderHelp(): string {
  return `Usage: react-trmnl render <entry> [options]

Options:
  -o, --output <path>  Write Framework HTML to a .html file
  -h, --help           Show this help

Without --output, the generated HTML is written to stdout.`;
}
