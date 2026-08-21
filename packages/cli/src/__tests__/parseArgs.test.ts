import { describe, expect, it } from "vitest";
import { CliError } from "../errors.js";
import { parseCliArgs } from "../parseArgs.js";

const cwd = "/workspace/project";

describe("parseCliArgs", () => {
  it("documents the top-level help and version aliases", () => {
    expect({
      defaultHelp: parseCliArgs([], cwd),
      longHelp: parseCliArgs(["--help"], cwd),
      shortHelp: parseCliArgs(["-h"], cwd),
      longVersion: parseCliArgs(["--version"], cwd),
      shortVersion: parseCliArgs(["-V"], cwd),
    }).toMatchInlineSnapshot(`
      {
        "defaultHelp": {
          "message": "react-trmnl 0.0.0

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

      Run react-trmnl <command> --help for command options.",
          "type": "message",
        },
        "longHelp": {
          "message": "react-trmnl 0.0.0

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

      Run react-trmnl <command> --help for command options.",
          "type": "message",
        },
        "longVersion": {
          "message": "0.0.0",
          "type": "message",
        },
        "shortHelp": {
          "message": "react-trmnl 0.0.0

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

      Run react-trmnl <command> --help for command options.",
          "type": "message",
        },
        "shortVersion": {
          "message": "0.0.0",
          "type": "message",
        },
      }
    `);
  });

  it("documents render, dev, build, and validate help", () => {
    expect({
      build: parseCliArgs(["build", "--help"], cwd),
      buildShort: parseCliArgs(["build", "-h"], cwd),
      render: parseCliArgs(["render", "--help"], cwd),
      renderShort: parseCliArgs(["render", "-h"], cwd),
      dev: parseCliArgs(["dev", "--help"], cwd),
      devShort: parseCliArgs(["dev", "-h"], cwd),
      validate: parseCliArgs(["validate", "--help"], cwd),
      validateShort: parseCliArgs(["validate", "-h"], cwd),
    }).toMatchInlineSnapshot(`
      {
        "build": {
          "message": "Usage: react-trmnl build [options]

      Options:
        -o, --output <dir>  Write the artifact directory (default: dist)
        -h, --help          Show this help

      Build reads defineConfig or its defaults and never uploads to TRMNL.",
          "type": "message",
        },
        "buildShort": {
          "message": "Usage: react-trmnl build [options]

      Options:
        -o, --output <dir>  Write the artifact directory (default: dist)
        -h, --help          Show this help

      Build reads defineConfig or its defaults and never uploads to TRMNL.",
          "type": "message",
        },
        "dev": {
          "message": "Usage: react-trmnl dev <entry> --output <path>

      Options:
        -o, --output <path>  Write Framework HTML to a .html or .liquid file (required)
        -h, --help           Show this help

      The entry file and JavaScript or TypeScript files in its directory are watched.",
          "type": "message",
        },
        "devShort": {
          "message": "Usage: react-trmnl dev <entry> --output <path>

      Options:
        -o, --output <path>  Write Framework HTML to a .html or .liquid file (required)
        -h, --help           Show this help

      The entry file and JavaScript or TypeScript files in its directory are watched.",
          "type": "message",
        },
        "render": {
          "message": "Usage: react-trmnl render <entry> [options]

      Options:
        -o, --output <path>  Write Framework HTML to a .html or .liquid file
        -h, --help           Show this help

      Without --output, the generated HTML is written to stdout.",
          "type": "message",
        },
        "renderShort": {
          "message": "Usage: react-trmnl render <entry> [options]

      Options:
        -o, --output <path>  Write Framework HTML to a .html or .liquid file
        -h, --help           Show this help

      Without --output, the generated HTML is written to stdout.",
          "type": "message",
        },
        "validate": {
          "message": "Usage: react-trmnl validate

      Options:
        -h, --help  Show this help

      Validate reads defineConfig or its defaults, checks config schema and illegal trees, and never uploads to TRMNL.",
          "type": "message",
        },
        "validateShort": {
          "message": "Usage: react-trmnl validate

      Options:
        -h, --help  Show this help

      Validate reads defineConfig or its defaults, checks config schema and illegal trees, and never uploads to TRMNL.",
          "type": "message",
        },
      }
    `);
  });

  it("resolves command paths without changing command shapes", () => {
    expect({
      buildDefault: parseCliArgs(["build"], cwd),
      buildCustom: parseCliArgs(["build", "-o", "artifacts/release"], cwd),
      stdout: parseCliArgs(["render", "src/Dashboard.tsx"], cwd),
      html: parseCliArgs(
        ["render", "src/Dashboard.tsx", "-o", "output/dashboard.HTML"],
        cwd,
      ),
      liquid: parseCliArgs(
        ["render", "src/Dashboard.tsx", "--output", "plugin/full.LIQUID"],
        cwd,
      ),
      dev: parseCliArgs(
        ["dev", "src/Dashboard.tsx", "--output", "plugin/full.liquid"],
        cwd,
      ),
      validate: parseCliArgs(["validate"], cwd),
    }).toMatchInlineSnapshot(`
      {
        "buildCustom": {
          "options": {
            "command": "build",
            "outputPath": "/workspace/project/artifacts/release",
          },
          "type": "command",
        },
        "buildDefault": {
          "options": {
            "command": "build",
            "outputPath": "/workspace/project/dist",
          },
          "type": "command",
        },
        "dev": {
          "options": {
            "command": "dev",
            "entryPath": "/workspace/project/src/Dashboard.tsx",
            "outputPath": "/workspace/project/plugin/full.liquid",
          },
          "type": "command",
        },
        "html": {
          "options": {
            "command": "render",
            "entryPath": "/workspace/project/src/Dashboard.tsx",
            "outputPath": "/workspace/project/output/dashboard.HTML",
          },
          "type": "command",
        },
        "liquid": {
          "options": {
            "command": "render",
            "entryPath": "/workspace/project/src/Dashboard.tsx",
            "outputPath": "/workspace/project/plugin/full.LIQUID",
          },
          "type": "command",
        },
        "stdout": {
          "options": {
            "command": "render",
            "entryPath": "/workspace/project/src/Dashboard.tsx",
          },
          "type": "command",
        },
        "validate": {
          "options": {
            "command": "validate",
          },
          "type": "command",
        },
      }
    `);
  });

  it("returns actionable errors for invalid command shapes and paths", () => {
    expect([
      captureError(["preview"]),
      captureError(["render"]),
      captureError(["dev"]),
      captureError(["render", "one.tsx", "two.tsx"]),
      captureError(["dev", "Dashboard.tsx"]),
      captureError(["render", "Dashboard.tsx", "--output", "   "]),
      captureError(["render", "Dashboard.tsx", "--output", "frame.png"]),
      captureError(["render", "Dashboard.tsx", "--unknown"]),
      captureError(["build", "Dashboard.tsx"]),
      captureError(["build", "--output", "   "]),
      captureError(["build", "--unknown"]),
      captureError(["validate", "Dashboard.tsx"]),
      captureError(["validate", "Dashboard.tsx", "--help"]),
      captureError(["validate", "--output", "dist"]),
      captureError(["validate", "--unknown"]),
    ]).toMatchInlineSnapshot(`
      [
        {
          "hint": "Run react-trmnl --help to list the available commands.",
          "message": "Unknown command "preview".",
          "name": "CliError",
        },
        {
          "hint": "Try react-trmnl render src/Dashboard.tsx.",
          "message": "The render command needs a dashboard entry file.",
          "name": "CliError",
        },
        {
          "hint": "Try react-trmnl dev src/Dashboard.tsx --output plugin/src/full.liquid.",
          "message": "The dev command needs a dashboard entry file.",
          "name": "CliError",
        },
        {
          "hint": undefined,
          "message": "Expected one dashboard entry file, received 2.",
          "name": "CliError",
        },
        {
          "hint": "Try react-trmnl dev src/Dashboard.tsx --output plugin/src/full.liquid.",
          "message": "The dev command needs --output <path>.",
          "name": "CliError",
        },
        {
          "hint": undefined,
          "message": "Output path must not be empty.",
          "name": "CliError",
        },
        {
          "hint": undefined,
          "message": "Output path must end in .html or .liquid; received "frame.png".",
          "name": "CliError",
        },
        {
          "hint": "Run react-trmnl render --help for usage.",
          "message": "Unknown option '--unknown'",
          "name": "CliError",
        },
        {
          "hint": "Build reads defineConfig or its defaults, not a CLI entry.",
          "message": "The build command does not accept an entry argument.",
          "name": "CliError",
        },
        {
          "hint": undefined,
          "message": "Output path must not be empty.",
          "name": "CliError",
        },
        {
          "hint": "Run react-trmnl build --help for usage.",
          "message": "Unknown option '--unknown'",
          "name": "CliError",
        },
        {
          "hint": "Validate reads defineConfig or its defaults, not a CLI entry.",
          "message": "The validate command does not accept an entry argument.",
          "name": "CliError",
        },
        {
          "hint": "Validate reads defineConfig or its defaults, not a CLI entry.",
          "message": "The validate command does not accept an entry argument.",
          "name": "CliError",
        },
        {
          "hint": "Run react-trmnl validate --help for usage.",
          "message": "Unknown option '--output'",
          "name": "CliError",
        },
        {
          "hint": "Run react-trmnl validate --help for usage.",
          "message": "Unknown option '--unknown'",
          "name": "CliError",
        },
      ]
    `);
  });
});

function captureError(argv: readonly string[]): {
  name: string;
  message: string;
  hint: string | undefined;
} {
  try {
    parseCliArgs(argv, cwd);
  } catch (error) {
    if (error instanceof CliError) {
      return {
        name: error.name,
        message: error.message.replace(/^(Unknown option '[^']+').*$/u, "$1"),
        hint: error.hint,
      };
    }
    throw error;
  }
  throw new Error("Expected parseCliArgs to throw.");
}
