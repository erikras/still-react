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
          "message": "still 0.5.0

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

      Run still <command> --help for command options.",
          "type": "message",
        },
        "longHelp": {
          "message": "still 0.5.0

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

      Run still <command> --help for command options.",
          "type": "message",
        },
        "longVersion": {
          "message": "0.5.0",
          "type": "message",
        },
        "shortHelp": {
          "message": "still 0.5.0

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

      Run still <command> --help for command options.",
          "type": "message",
        },
        "shortVersion": {
          "message": "0.5.0",
          "type": "message",
        },
      }
    `);
  });

  it("documents preview, dev, build, validate, and doctor help", () => {
    expect({
      build: parseCliArgs(["build", "--help"], cwd),
      buildShort: parseCliArgs(["build", "-h"], cwd),
      preview: parseCliArgs(["preview", "--help"], cwd),
      previewShort: parseCliArgs(["preview", "-h"], cwd),
      dev: parseCliArgs(["dev", "--help"], cwd),
      devShort: parseCliArgs(["dev", "-h"], cwd),
      validate: parseCliArgs(["validate", "--help"], cwd),
      validateShort: parseCliArgs(["validate", "-h"], cwd),
      doctor: parseCliArgs(["doctor", "--help"], cwd),
      doctorShort: parseCliArgs(["doctor", "-h"], cwd),
    }).toMatchInlineSnapshot(`
      {
        "build": {
          "message": "Usage: still build [options]

      Options:
        -o, --output <dir>  Write the artifact directory (default: dist)
        -h, --help          Show this help

      Build reads defineConfig or its defaults and never uploads to TRMNL.",
          "type": "message",
        },
        "buildShort": {
          "message": "Usage: still build [options]

      Options:
        -o, --output <dir>  Write the artifact directory (default: dist)
        -h, --help          Show this help

      Build reads defineConfig or its defaults and never uploads to TRMNL.",
          "type": "message",
        },
        "dev": {
          "message": "Usage: still dev [entry] [options]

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
      (override with STILL_CACHE_DIR); copy that directory to vendor it.",
          "type": "message",
        },
        "devShort": {
          "message": "Usage: still dev [entry] [options]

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
      (override with STILL_CACHE_DIR); copy that directory to vendor it.",
          "type": "message",
        },
        "doctor": {
          "message": "Usage: still doctor

      Options:
        -h, --help  Show this help

      Doctor checks Node, Still packages, config, TRMNL environment keys, zip, and trmnlp.
      Missing TRMNL keys, zip, or trmnlp are warnings and still exit 0.
      Node, package, or config failures exit 1. Doctor never uploads.",
          "type": "message",
        },
        "doctorShort": {
          "message": "Usage: still doctor

      Options:
        -h, --help  Show this help

      Doctor checks Node, Still packages, config, TRMNL environment keys, zip, and trmnlp.
      Missing TRMNL keys, zip, or trmnlp are warnings and still exit 0.
      Node, package, or config failures exit 1. Doctor never uploads.",
          "type": "message",
        },
        "preview": {
          "message": "Usage: still preview <entry> [options]

      Options:
        -o, --output <path>  Write Framework HTML to a .html or .liquid file
        -h, --help           Show this help

      Without --output, the generated HTML is written to stdout.",
          "type": "message",
        },
        "previewShort": {
          "message": "Usage: still preview <entry> [options]

      Options:
        -o, --output <path>  Write Framework HTML to a .html or .liquid file
        -h, --help           Show this help

      Without --output, the generated HTML is written to stdout.",
          "type": "message",
        },
        "validate": {
          "message": "Usage: still validate

      Options:
        -h, --help  Show this help

      Validate reads defineConfig or its defaults, checks config schema and illegal trees, and never uploads to TRMNL.",
          "type": "message",
        },
        "validateShort": {
          "message": "Usage: still validate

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
      stdout: parseCliArgs(["preview", "src/Dashboard.tsx"], cwd),
      html: parseCliArgs(
        ["preview", "src/Dashboard.tsx", "-o", "output/dashboard.HTML"],
        cwd,
      ),
      liquid: parseCliArgs(
        ["preview", "src/Dashboard.tsx", "--output", "plugin/full.LIQUID"],
        cwd,
      ),
      dev: parseCliArgs(
        ["dev", "src/Dashboard.tsx", "--output", "plugin/full.liquid"],
        cwd,
      ),
      devDefault: parseCliArgs(["dev"], cwd),
      devNoServe: parseCliArgs(
        ["dev", "src/Dashboard.tsx", "--no-serve", "-o", "plugin/full.liquid"],
        cwd,
      ),
      devPreviewFlags: parseCliArgs(
        [
          "dev",
          "-p",
          "5000",
          "--host",
          "0.0.0.0",
          "--no-open",
          "--present",
          "--framework-dir",
          "vendor/trmnl",
          "--offline",
          "--rerender",
          "60",
          "--notes",
          "NOTES.md",
        ],
        cwd,
      ),
      validate: parseCliArgs(["validate"], cwd),
      doctor: parseCliArgs(["doctor"], cwd),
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
            "offline": false,
            "open": true,
            "outputPath": "/workspace/project/plugin/full.liquid",
            "present": false,
            "refreshFramework": false,
            "serve": true,
          },
          "type": "command",
        },
        "devDefault": {
          "options": {
            "command": "dev",
            "offline": false,
            "open": true,
            "present": false,
            "refreshFramework": false,
            "serve": true,
          },
          "type": "command",
        },
        "devNoServe": {
          "options": {
            "command": "dev",
            "entryPath": "/workspace/project/src/Dashboard.tsx",
            "outputPath": "/workspace/project/plugin/full.liquid",
            "serve": false,
          },
          "type": "command",
        },
        "devPreviewFlags": {
          "options": {
            "command": "dev",
            "frameworkDirectory": "/workspace/project/vendor/trmnl",
            "host": "0.0.0.0",
            "notesPath": "/workspace/project/NOTES.md",
            "offline": true,
            "open": false,
            "port": 5000,
            "present": true,
            "refreshFramework": false,
            "rerenderSeconds": 60,
            "serve": true,
          },
          "type": "command",
        },
        "doctor": {
          "options": {
            "command": "doctor",
          },
          "type": "command",
        },
        "html": {
          "options": {
            "command": "preview",
            "entryPath": "/workspace/project/src/Dashboard.tsx",
            "outputPath": "/workspace/project/output/dashboard.HTML",
          },
          "type": "command",
        },
        "liquid": {
          "options": {
            "command": "preview",
            "entryPath": "/workspace/project/src/Dashboard.tsx",
            "outputPath": "/workspace/project/plugin/full.LIQUID",
          },
          "type": "command",
        },
        "stdout": {
          "options": {
            "command": "preview",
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
      captureError(["render"]),
      captureError(["preview"]),
      captureError(["dev", "--no-serve"]),
      captureError(["preview", "one.tsx", "two.tsx"]),
      captureError(["dev", "Dashboard.tsx", "--no-serve"]),
      captureError(["dev", "one.tsx", "two.tsx"]),
      captureError(["dev", "--port", "80a"]),
      captureError(["dev", "--port", "70000"]),
      captureError(["dev", "--host", " "]),
      captureError(["dev", "Dashboard.tsx", "--no-serve", "-o", "full.liquid", "--port", "4567"]),
      captureError(["dev", "--offline", "--refresh-framework"]),
      captureError(["dev", "--rerender", "0"]),
      captureError(["dev", "--rerender", "1.5"]),
      captureError(["preview", "Dashboard.tsx", "--output", "   "]),
      captureError(["preview", "Dashboard.tsx", "--output", "frame.png"]),
      captureError(["preview", "Dashboard.tsx", "--unknown"]),
      captureError(["build", "Dashboard.tsx"]),
      captureError(["build", "--output", "   "]),
      captureError(["build", "--unknown"]),
      captureError(["validate", "Dashboard.tsx"]),
      captureError(["validate", "Dashboard.tsx", "--help"]),
      captureError(["validate", "--output", "dist"]),
      captureError(["validate", "--unknown"]),
      captureError(["doctor", "Dashboard.tsx"]),
      captureError(["doctor", "--unknown"]),
    ]).toMatchInlineSnapshot(`
      [
        {
          "hint": "Run still --help to list the available commands.",
          "message": "Unknown command "render".",
          "name": "CliError",
        },
        {
          "hint": "Try still preview src/Dashboard.tsx.",
          "message": "The preview command needs a dashboard entry file.",
          "name": "CliError",
        },
        {
          "hint": "Try still dev src/Dashboard.tsx --no-serve --output plugin/src/full.liquid.",
          "message": "The dev command needs a dashboard entry file.",
          "name": "CliError",
        },
        {
          "hint": undefined,
          "message": "Expected one dashboard entry file, received 2.",
          "name": "CliError",
        },
        {
          "hint": "Try still dev src/Dashboard.tsx --output plugin/src/full.liquid, or drop --no-serve for the browser preview.",
          "message": "The dev command needs --output <path> with --no-serve.",
          "name": "CliError",
        },
        {
          "hint": undefined,
          "message": "Expected one dashboard entry file, received 2.",
          "name": "CliError",
        },
        {
          "hint": undefined,
          "message": "Port must be a whole number from 1 to 65535; received "80a".",
          "name": "CliError",
        },
        {
          "hint": undefined,
          "message": "Port must be a whole number from 1 to 65535; received "70000".",
          "name": "CliError",
        },
        {
          "hint": undefined,
          "message": "Host must not be empty.",
          "name": "CliError",
        },
        {
          "hint": undefined,
          "message": "--port only applies to the preview server, which --no-serve turns off.",
          "name": "CliError",
        },
        {
          "hint": undefined,
          "message": "--offline and --refresh-framework cannot be combined.",
          "name": "CliError",
        },
        {
          "hint": undefined,
          "message": "--rerender takes a whole number of seconds, 1 or more; received "0".",
          "name": "CliError",
        },
        {
          "hint": undefined,
          "message": "--rerender takes a whole number of seconds, 1 or more; received "1.5".",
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
          "hint": "Run still preview --help for usage.",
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
          "hint": "Run still build --help for usage.",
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
          "hint": "Run still validate --help for usage.",
          "message": "Unknown option '--output'",
          "name": "CliError",
        },
        {
          "hint": "Run still validate --help for usage.",
          "message": "Unknown option '--unknown'",
          "name": "CliError",
        },
        {
          "hint": undefined,
          "message": "The doctor command does not accept an entry argument.",
          "name": "CliError",
        },
        {
          "hint": "Run still doctor --help for usage.",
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
