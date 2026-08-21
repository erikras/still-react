import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join, relative } from "node:path";
import { afterEach, beforeEach, describe, expect, expectTypeOf, it } from "vitest";
import {
  CONFIG_SCHEMA_VERSION,
  defineConfig,
  loadReactTrmnlConfig,
  parseReactTrmnlConfig,
  type LoadedReactTrmnlConfig,
} from "../index.js";

let configDirectory: string;

beforeEach(async () => {
  configDirectory = await mkdtemp(join(tmpdir(), "react-trmnl-config-"));
  await writeFile(
    join(configDirectory, "package.json"),
    JSON.stringify({ type: "module" }),
    "utf8",
  );
});

afterEach(async () => {
  await rm(configDirectory, { recursive: true, force: true });
});

describe("defineConfig", () => {
  it("is a typed identity and accepts empty configs", () => {
    const input = {
      entry: "src/CustomDashboard.tsx",
      refresh: 15,
    } as const;
    const config = defineConfig(input);

    expect(config).toBe(input);
    expect(defineConfig()).toEqual({});
    expect(defineConfig({})).toEqual({});
    expectTypeOf(config.entry).toEqualTypeOf<"src/CustomDashboard.tsx">();
  });
});

describe("parseReactTrmnlConfig", () => {
  it("applies the versioned defaults for null and undefined input", () => {
    expect({
      fromNull: parseReactTrmnlConfig(null),
      fromUndefined: parseReactTrmnlConfig(undefined),
      schemaVersionConstant: CONFIG_SCHEMA_VERSION,
    }).toMatchInlineSnapshot(`
      {
        "fromNull": {
          "entry": "src/Dashboard.tsx",
          "layouts": {
            "full": "src/Dashboard.tsx",
            "half-horizontal": "src/HalfHorizontal.tsx",
            "half-vertical": "src/HalfVertical.tsx",
            "quadrant": "src/Quadrant.tsx",
          },
          "schemaVersion": 1,
        },
        "fromUndefined": {
          "entry": "src/Dashboard.tsx",
          "layouts": {
            "full": "src/Dashboard.tsx",
            "half-horizontal": "src/HalfHorizontal.tsx",
            "half-vertical": "src/HalfVertical.tsx",
            "quadrant": "src/Quadrant.tsx",
          },
          "schemaVersion": 1,
        },
        "schemaVersionConstant": 1,
      }
    `);
  });

  it("merges a custom entry, layouts, and refresh", () => {
    expect(
      parseReactTrmnlConfig({
        entry: "dashboards/Main.mts",
        layouts: {
          full: "layouts/Full.mts",
          "half-horizontal": "layouts/Wide.mts",
          "half-vertical": "layouts/Tall.mts",
          quadrant: "layouts/Small.mts",
        },
        refresh: 30,
        schemaVersion: 1,
      }),
    ).toMatchInlineSnapshot(`
      {
        "entry": "dashboards/Main.mts",
        "layouts": {
          "full": "layouts/Full.mts",
          "half-horizontal": "layouts/Wide.mts",
          "half-vertical": "layouts/Tall.mts",
          "quadrant": "layouts/Small.mts",
        },
        "refresh": 30,
        "schemaVersion": 1,
      }
    `);
  });

  it("defaults omitted layouts and schemaVersion from a custom entry", () => {
    expect(
      parseReactTrmnlConfig({ entry: "Dashboard.jsx" }),
    ).toMatchInlineSnapshot(`
      {
        "entry": "Dashboard.jsx",
        "layouts": {
          "full": "Dashboard.jsx",
          "half-horizontal": "HalfHorizontal.jsx",
          "half-vertical": "HalfVertical.jsx",
          "quadrant": "Quadrant.jsx",
        },
        "schemaVersion": 1,
      }
    `);
  });

  it("rejects non-object inputs", () => {
    const invalidInputs = [
      [],
      "config",
      1,
      true,
      () => undefined,
    ];

    expect(
      invalidInputs.map((input) => captureError(() => parseReactTrmnlConfig(input))),
    ).toMatchInlineSnapshot(`
      [
        "CliError: React TRMNL config must be an object.",
        "CliError: React TRMNL config must be an object.",
        "CliError: React TRMNL config must be an object.",
        "CliError: React TRMNL config must be an object.",
        "CliError: React TRMNL config must be an object.",
      ]
    `);
  });

  it("rejects unknown top-level and layout keys", () => {
    expect({
      layouts: captureError(() =>
        parseReactTrmnlConfig({
          layouts: { full: "Full.tsx", portrait: "Portrait.tsx" },
        }),
      ),
      topLevel: captureError(() =>
        parseReactTrmnlConfig({ entry: "Dashboard.tsx", mode: "dark", port: 3 }),
      ),
    }).toMatchInlineSnapshot(`
      {
        "layouts": "CliError: Unknown React TRMNL layout keys: portrait.",
        "topLevel": "CliError: Unknown React TRMNL config keys: mode, port.",
      }
    `);
  });

  it("rejects unsupported schema versions", () => {
    expect([
      captureError(() => parseReactTrmnlConfig({ schemaVersion: 2 })),
      captureError(() => parseReactTrmnlConfig({ schemaVersion: "1" })),
      captureError(() => parseReactTrmnlConfig({ schemaVersion: null })),
    ]).toMatchInlineSnapshot(`
      [
        "CliError: Unsupported React TRMNL config schemaVersion. Supported schemaVersion: 1.",
        "CliError: Unsupported React TRMNL config schemaVersion. Supported schemaVersion: 1.",
        "CliError: Unsupported React TRMNL config schemaVersion. Supported schemaVersion: 1.",
      ]
    `);
  });

  it("rejects invalid entries and layouts", () => {
    expect({
      entries: ["", "   ", 12, null].map((entry) =>
        captureError(() => parseReactTrmnlConfig({ entry })),
      ),
      layoutObjects: [[], "layouts", null].map((layouts) =>
        captureError(() => parseReactTrmnlConfig({ layouts })),
      ),
      layoutValues: ["", "   ", 12, null].map((full) =>
        captureError(() => parseReactTrmnlConfig({ layouts: { full } })),
      ),
    }).toMatchInlineSnapshot(`
      {
        "entries": [
          "CliError: React TRMNL config entry must be a non-empty string.",
          "CliError: React TRMNL config entry must be a non-empty string.",
          "CliError: React TRMNL config entry must be a non-empty string.",
          "CliError: React TRMNL config entry must be a non-empty string.",
        ],
        "layoutObjects": [
          "CliError: React TRMNL config layouts must be an object.",
          "CliError: React TRMNL config layouts must be an object.",
          "CliError: React TRMNL config layouts must be an object.",
        ],
        "layoutValues": [
          "CliError: React TRMNL config layout full must be a non-empty string.",
          "CliError: React TRMNL config layout full must be a non-empty string.",
          "CliError: React TRMNL config layout full must be a non-empty string.",
          "CliError: React TRMNL config layout full must be a non-empty string.",
        ],
      }
    `);
  });

  it("rejects invalid refresh values", () => {
    const invalidRefreshValues = [
      0,
      -1,
      1.5,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      "1",
      null,
    ];

    expect(
      invalidRefreshValues.map((refresh) =>
        captureError(() => parseReactTrmnlConfig({ refresh })),
      ),
    ).toMatchInlineSnapshot(`
      [
        "CliError: React TRMNL config refresh must be a positive integer in minutes.",
        "CliError: React TRMNL config refresh must be a positive integer in minutes.",
        "CliError: React TRMNL config refresh must be a positive integer in minutes.",
        "CliError: React TRMNL config refresh must be a positive integer in minutes.",
        "CliError: React TRMNL config refresh must be a positive integer in minutes.",
        "CliError: React TRMNL config refresh must be a positive integer in minutes.",
        "CliError: React TRMNL config refresh must be a positive integer in minutes.",
      ]
    `);
  });
});

describe("loadReactTrmnlConfig", () => {
  it("uses relative defaults when no config file exists", async () => {
    expect(await loadReactTrmnlConfig()).toMatchInlineSnapshot(`
      {
        "configFile": undefined,
        "entry": "src/Dashboard.tsx",
        "layouts": {
          "full": "src/Dashboard.tsx",
          "half-horizontal": "src/HalfHorizontal.tsx",
          "half-vertical": "src/HalfVertical.tsx",
          "quadrant": "src/Quadrant.tsx",
        },
        "schemaVersion": 1,
      }
    `);
  });

  it("loads a trmnl.config.ts default export", async () => {
    await writeConfig(
      "trmnl.config.ts",
      'export default { entry: "source/Primary.tsx" };',
    );

    expect(normalizeLoaded(await loadReactTrmnlConfig(configDirectory)))
      .toMatchInlineSnapshot(`
        {
          "configFile": "trmnl.config.ts",
          "entry": "source/Primary.tsx",
          "layouts": {
            "full": "source/Primary.tsx",
            "half-horizontal": "source/HalfHorizontal.tsx",
            "half-vertical": "source/HalfVertical.tsx",
            "quadrant": "source/Quadrant.tsx",
          },
          "schemaVersion": 1,
        }
      `);
  });

  it("loads react-trmnl.config.js when trmnl.config names are absent", async () => {
    await writeConfig(
      "react-trmnl.config.js",
      'export default { entry: "fallback/Dashboard.js", refresh: 5 };',
    );

    expect(normalizeLoaded(await loadReactTrmnlConfig(configDirectory)))
      .toMatchInlineSnapshot(`
        {
          "configFile": "react-trmnl.config.js",
          "entry": "fallback/Dashboard.js",
          "layouts": {
            "full": "fallback/Dashboard.js",
            "half-horizontal": "fallback/HalfHorizontal.js",
            "half-vertical": "fallback/HalfVertical.js",
            "quadrant": "fallback/Quadrant.js",
          },
          "refresh": 5,
          "schemaVersion": 1,
        }
      `);
  });

  it("uses the first match when both config name families exist", async () => {
    await writeConfig(
      "trmnl.config.ts",
      'export default { entry: "first/Dashboard.tsx" };',
    );
    await writeConfig(
      "react-trmnl.config.ts",
      'export default { entry: "second/Dashboard.tsx" };',
    );

    const loaded = await loadReactTrmnlConfig(configDirectory);

    expect({
      configFile: basename(loaded.configFile ?? ""),
      entry: relative(configDirectory, loaded.entry),
    }).toMatchInlineSnapshot(`
      {
        "configFile": "trmnl.config.ts",
        "entry": "first/Dashboard.tsx",
      }
    `);
  });

  it("resolves custom relative paths against the config directory", async () => {
    await writeConfig(
      "trmnl.config.mts",
      `export default {
        entry: "source/Main.tsx",
        layouts: {
          full: "custom/Full.tsx",
          "half-horizontal": "custom/Wide.tsx",
          "half-vertical": "custom/Tall.tsx",
          quadrant: "custom/Small.tsx",
        },
        refresh: 10,
      };`,
    );

    expect(normalizeLoaded(await loadReactTrmnlConfig(configDirectory)))
      .toMatchInlineSnapshot(`
        {
          "configFile": "trmnl.config.mts",
          "entry": "source/Main.tsx",
          "layouts": {
            "full": "custom/Full.tsx",
            "half-horizontal": "custom/Wide.tsx",
            "half-vertical": "custom/Tall.tsx",
            "quadrant": "custom/Small.tsx",
          },
          "refresh": 10,
          "schemaVersion": 1,
        }
      `);
  });

  it("reports import, missing default export, and invalid default export failures", async () => {
    const cases = [
      {
        fileName: "trmnl.config.ts",
        source: 'throw new Error("module exploded");',
      },
      {
        fileName: "trmnl.config.mts",
        source: "export const config = {};",
      },
      {
        fileName: "trmnl.config.mjs",
        source: "export default null;",
      },
    ] as const;
    const failures: string[] = [];

    for (const testCase of cases) {
      const directory = await mkdtemp(join(tmpdir(), "react-trmnl-invalid-config-"));
      try {
        await writeFile(join(directory, testCase.fileName), testCase.source, "utf8");
        failures.push(
          await captureAsyncError(() => loadReactTrmnlConfig(directory)),
        );
      } finally {
        await rm(directory, { recursive: true, force: true });
      }
    }

    expect(
      failures.map((failure) => failure.replace(/: \/.*trmnl\.config/, ": trmnl.config")),
    ).toMatchInlineSnapshot(`
      [
        "CliError: Could not import React TRMNL config: trmnl.config.ts.",
        "CliError: React TRMNL config must have a default export: trmnl.config.mts.",
        "CliError: React TRMNL config default export must be an object: trmnl.config.mjs.",
      ]
    `);
  });
});

async function writeConfig(fileName: string, source: string): Promise<void> {
  await writeFile(join(configDirectory, fileName), source, "utf8");
}

function normalizeLoaded(config: LoadedReactTrmnlConfig) {
  return {
    ...config,
    entry: relative(configDirectory, config.entry),
    layouts: {
      full: relative(configDirectory, config.layouts.full),
      "half-horizontal": relative(
        configDirectory,
        config.layouts["half-horizontal"],
      ),
      "half-vertical": relative(
        configDirectory,
        config.layouts["half-vertical"],
      ),
      quadrant: relative(configDirectory, config.layouts.quadrant),
    },
    configFile: basename(config.configFile ?? ""),
  };
}

function captureError(action: () => unknown): string {
  try {
    action();
  } catch (error) {
    return String(error);
  }
  throw new Error("Expected action to throw.");
}

async function captureAsyncError(action: () => Promise<unknown>): Promise<string> {
  try {
    await action();
  } catch (error) {
    return String(error);
  }
  throw new Error("Expected action to throw.");
}
