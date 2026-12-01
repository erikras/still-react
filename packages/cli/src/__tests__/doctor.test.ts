import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  formatDoctorReport,
  runDoctor,
  type DoctorCheck,
  type DoctorReport,
} from "../doctor.js";

const repositoryRoot = fileURLToPath(new URL("../../../../", import.meta.url));
const temporaryDirectories: string[] = [];
const allBinariesFound = async (binary: string): Promise<string> =>
  `/tools/${binary}`;

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) =>
      rm(directory, { recursive: true, force: true }),
    ),
  );
});

describe("runDoctor", () => {
  it("fails below the default Node 20 minimum and still runs every check", async () => {
    const directory = await externalTemporaryDirectory();

    const report = await runDoctor({
      cwd: directory,
      env: configuredEnvironment(),
      nodeVersion: "v18.19.0",
      lookPath: allBinariesFound,
    });

    expect(snapshot(report)).toMatchInlineSnapshot(`
      {
        "exitCode": 1,
        "output": "[still] doctor
      [still] fail Node: v18.19.0 is below default requirement >=20.0.0 (no engines.node found)
      [still] fail packages: missing from cwd: @still-react/core, @still-react/react, @still-react/trmnl, @still-react/cli
      [still] ok config: using defaults (no still.config file found)
      [still] ok TRMNL_PLUGIN_ID: set from environment, ending in 0001
      [still] ok TRMNL_API_KEY: set from environment (value hidden)
      [still] ok zip: archive upload can create plugin.zip
      [still] ok trmnlp: available; still dev also has a built-in preview",
      }
    `);
  });

  it("fails when Node is below the nearest package.json engine minimum", async () => {
    const directory = await repositoryTemporaryDirectory();
    await writeFile(
      join(directory, "package.json"),
      JSON.stringify({ engines: { node: ">=22" } }),
      "utf8",
    );

    const report = await runDoctor({
      cwd: directory,
      env: configuredEnvironment(),
      nodeVersion: "v20.0.0",
      lookPath: allBinariesFound,
    });

    expect(snapshot(report)).toMatchInlineSnapshot(`
      {
        "exitCode": 1,
        "output": "[still] doctor
      [still] fail Node: v20.0.0 is below package.json engines.node >=22
      [still] ok packages: resolved @still-react/core, @still-react/react, @still-react/trmnl, @still-react/cli
      [still] ok config: using defaults (no still.config file found)
      [still] ok TRMNL_PLUGIN_ID: set from environment, ending in 0001
      [still] ok TRMNL_API_KEY: set from environment (value hidden)
      [still] ok zip: archive upload can create plugin.zip
      [still] ok trmnlp: available; still dev also has a built-in preview",
      }
    `);
  });

  it("accepts the default minimum and supported engines.node forms", async () => {
    const defaultDirectory = await repositoryTemporaryDirectory();
    await writeFile(join(defaultDirectory, "package.json"), "{}", "utf8");
    const defaultReport = await runDoctor({
      cwd: defaultDirectory,
      env: configuredEnvironment(),
      nodeVersion: "v20.0.0",
      lookPath: allBinariesFound,
    });
    const engineChecks: DoctorCheck[] = [];

    for (const [engine, nodeVersion] of [
      [">=20", "v20.0.0"],
      [">=20.0.0", "v20.0.0"],
      ["^20", "v20.0.0"],
      ["20", "v20.0.0"],
      [">=20.11.0", "v20.11.0"],
    ] as const) {
      const directory = await repositoryTemporaryDirectory();
      await writeFile(
        join(directory, "package.json"),
        JSON.stringify({ engines: { node: engine } }),
        "utf8",
      );
      const report = await runDoctor({
        cwd: directory,
        env: configuredEnvironment(),
        nodeVersion,
        lookPath: allBinariesFound,
      });
      engineChecks.push(check(report, "Node"));
    }

    expect({
      defaultExitCode: defaultReport.exitCode,
      defaultNode: check(defaultReport, "Node"),
      engineChecks,
    }).toMatchInlineSnapshot(`
      {
        "defaultExitCode": 0,
        "defaultNode": {
          "message": "v20.0.0 meets default requirement >=20.0.0 (no engines.node found)",
          "name": "Node",
          "status": "ok",
        },
        "engineChecks": [
          {
            "message": "v20.0.0 meets package.json engines.node >=20",
            "name": "Node",
            "status": "ok",
          },
          {
            "message": "v20.0.0 meets package.json engines.node >=20.0.0",
            "name": "Node",
            "status": "ok",
          },
          {
            "message": "v20.0.0 meets package.json engines.node ^20",
            "name": "Node",
            "status": "ok",
          },
          {
            "message": "v20.0.0 meets package.json engines.node 20",
            "name": "Node",
            "status": "ok",
          },
          {
            "message": "v20.11.0 meets package.json engines.node >=20.11.0",
            "name": "Node",
            "status": "ok",
          },
        ],
      }
    `);
  });

  it("reports malformed Node and package engine inputs without aborting", async () => {
    const invalidVersionDirectory = await repositoryTemporaryDirectory();
    const unsupportedEngineDirectory = await repositoryTemporaryDirectory();
    await writeFile(
      join(unsupportedEngineDirectory, "package.json"),
      JSON.stringify({ engines: { node: "~20" } }),
      "utf8",
    );
    const invalidJsonDirectory = await repositoryTemporaryDirectory();
    await writeFile(join(invalidJsonDirectory, "package.json"), "{", "utf8");
    const nonObjectDirectory = await repositoryTemporaryDirectory();
    await writeFile(join(nonObjectDirectory, "package.json"), "[]", "utf8");

    const reports = await Promise.all([
      runDoctor({
        cwd: invalidVersionDirectory,
        env: configuredEnvironment(),
        nodeVersion: "not-a-version",
        lookPath: allBinariesFound,
      }),
      runDoctor({
        cwd: unsupportedEngineDirectory,
        env: configuredEnvironment(),
        nodeVersion: "v20.0.0",
        lookPath: allBinariesFound,
      }),
      runDoctor({
        cwd: invalidJsonDirectory,
        env: configuredEnvironment(),
        nodeVersion: "v20.0.0",
        lookPath: allBinariesFound,
      }),
      runDoctor({
        cwd: nonObjectDirectory,
        env: configuredEnvironment(),
        nodeVersion: "v20.0.0",
        lookPath: allBinariesFound,
      }),
    ]);

    expect({
      invalidVersion: check(reports[0] as DoctorReport, "Node"),
      unsupportedEngine: check(reports[1] as DoctorReport, "Node"),
      invalidJson: {
        status: check(reports[2] as DoctorReport, "Node").status,
        mentionsUnreadablePackage: check(
          reports[2] as DoctorReport,
          "Node",
        ).message.includes("nearest package.json could not be read"),
      },
      nonObject: check(reports[3] as DoctorReport, "Node"),
      checkCounts: reports.map((report) => report.checks.length),
    }).toMatchInlineSnapshot(`
      {
        "checkCounts": [
          7,
          7,
          7,
          7,
        ],
        "invalidJson": {
          "mentionsUnreadablePackage": true,
          "status": "fail",
        },
        "invalidVersion": {
          "message": "not-a-version is not a recognizable Node version",
          "name": "Node",
          "status": "fail",
        },
        "nonObject": {
          "message": "v20.0.0 found, but the nearest package.json could not be read: package.json must contain an object",
          "name": "Node",
          "status": "fail",
        },
        "unsupportedEngine": {
          "message": "v20.0.0 found, but package.json engines.node ~20 is unsupported",
          "name": "Node",
          "status": "fail",
        },
      }
    `);
  });

  it("accepts a major-only current Node version", async () => {
    const directory = await repositoryTemporaryDirectory();
    await writeFile(join(directory, "package.json"), "{}", "utf8");

    const report = await runDoctor({
      cwd: directory,
      env: configuredEnvironment(),
      nodeVersion: "v20",
      lookPath: allBinariesFound,
    });

    expect({ exitCode: report.exitCode, node: check(report, "Node") })
      .toMatchInlineSnapshot(`
        {
          "exitCode": 0,
          "node": {
            "message": "v20 meets default requirement >=20.0.0 (no engines.node found)",
            "name": "Node",
            "status": "ok",
          },
        }
      `);
  });

  it("fails all four package resolutions in an empty directory", async () => {
    const directory = await externalTemporaryDirectory();

    const report = await runDoctor({
      cwd: directory,
      env: configuredEnvironment(),
      nodeVersion: "v20.0.0",
      lookPath: allBinariesFound,
    });

    expect({ exitCode: report.exitCode, packages: check(report, "packages") })
      .toMatchInlineSnapshot(`
        {
          "exitCode": 1,
          "packages": {
            "message": "missing from cwd: @still-react/core, @still-react/react, @still-react/trmnl, @still-react/cli",
            "name": "packages",
            "status": "fail",
          },
        }
      `);
  });

  it("resolves all four Still packages from the real repository root", async () => {
    const report = await runDoctor({
      cwd: repositoryRoot,
      env: configuredEnvironment(),
      nodeVersion: "v20.0.0",
      lookPath: allBinariesFound,
    });

    expect({ exitCode: report.exitCode, packages: check(report, "packages") })
      .toMatchInlineSnapshot(`
        {
          "exitCode": 0,
          "packages": {
            "message": "resolved @still-react/core, @still-react/react, @still-react/trmnl, @still-react/cli",
            "name": "packages",
            "status": "ok",
          },
        }
      `);
  });

  it("uses config defaults when no Still config file exists", async () => {
    const directory = await repositoryTemporaryDirectory();

    const report = await runDoctor({
      cwd: directory,
      env: configuredEnvironment(),
      nodeVersion: "v20.0.0",
      lookPath: allBinariesFound,
    });

    expect({ exitCode: report.exitCode, config: check(report, "config") })
      .toMatchInlineSnapshot(`
        {
          "config": {
            "message": "using defaults (no still.config file found)",
            "name": "config",
            "status": "ok",
          },
          "exitCode": 0,
        }
      `);
  });

  it("loads valid TypeScript and JavaScript config files without rendering", async () => {
    const typescriptDirectory = await repositoryTemporaryDirectory();
    await writeFile(
      join(typescriptDirectory, "still.config.ts"),
      "export default { refresh: 15 };\n",
      "utf8",
    );
    const javascriptDirectory = await repositoryTemporaryDirectory();
    await writeFile(
      join(javascriptDirectory, "still.config.js"),
      "module.exports = { refresh: 30 };\n",
      "utf8",
    );

    const reports = await Promise.all(
      [typescriptDirectory, javascriptDirectory].map((cwd) =>
        runDoctor({
          cwd,
          env: configuredEnvironment(),
          nodeVersion: "v20.0.0",
          lookPath: allBinariesFound,
        }),
      ),
    );

    expect(reports.map((report) => check(report, "config")))
      .toMatchInlineSnapshot(`
        [
          {
            "message": "loaded still.config.ts",
            "name": "config",
            "status": "ok",
          },
          {
            "message": "loaded still.config.js",
            "name": "config",
            "status": "ok",
          },
        ]
      `);
  });

  it("reports unknown config keys and continues through later checks", async () => {
    const directory = await repositoryTemporaryDirectory();
    await writeFile(
      join(directory, "still.config.js"),
      "module.exports = { unknown: true };\n",
      "utf8",
    );

    const report = await runDoctor({
      cwd: directory,
      env: {},
      nodeVersion: "v20.0.0",
      lookPath: async () => undefined,
    });

    expect(snapshot(report)).toMatchInlineSnapshot(`
      {
        "exitCode": 1,
        "output": "[still] doctor
      [still] ok Node: v20.0.0 meets package.json engines.node >=20
      [still] ok packages: resolved @still-react/core, @still-react/react, @still-react/trmnl, @still-react/cli
      [still] fail config: Unknown Still config keys: unknown.
      [still] warn TRMNL_PLUGIN_ID: not set; archive upload needs the numeric plugin_settings id
      [still] warn TRMNL_API_KEY: not set; archive upload needs an API key
      [still] warn zip: not found on PATH; archive upload needs zip
      [still] warn trmnlp: not found on PATH; optional, since still dev has a built-in preview",
      }
    `);
  });

  it("reports a non-object config default export", async () => {
    const directory = await repositoryTemporaryDirectory();
    await writeFile(
      join(directory, "still.config.js"),
      "module.exports = 'not an object';\n",
      "utf8",
    );

    const report = await runDoctor({
      cwd: directory,
      env: configuredEnvironment(),
      nodeVersion: "v20.0.0",
      lookPath: allBinariesFound,
    });

    expect({ exitCode: report.exitCode, config: check(report, "config") })
      .toMatchInlineSnapshot(`
        {
          "config": {
            "message": "Still config default export must be an object: CONFIG_PATH.",
            "name": "config",
            "status": "fail",
          },
          "exitCode": 1,
        }
      `);
  });

  it("warns for missing TRMNL credentials without failing preview-only machines", async () => {
    const directory = await repositoryTemporaryDirectory();

    const report = await runDoctor({
      cwd: directory,
      env: {},
      nodeVersion: "v20.0.0",
      lookPath: allBinariesFound,
    });

    expect({
      exitCode: report.exitCode,
      pluginId: check(report, "TRMNL_PLUGIN_ID"),
      apiKey: check(report, "TRMNL_API_KEY"),
    }).toMatchInlineSnapshot(`
      {
        "apiKey": {
          "message": "not set; archive upload needs an API key",
          "name": "TRMNL_API_KEY",
          "status": "warn",
        },
        "exitCode": 0,
        "pluginId": {
          "message": "not set; archive upload needs the numeric plugin_settings id",
          "name": "TRMNL_PLUGIN_ID",
          "status": "warn",
        },
      }
    `);
  });

  it("loads trimmed credentials from cwd .env without exposing them", async () => {
    const directory = await repositoryTemporaryDirectory();
    await writeFile(
      join(directory, ".env"),
      "TRMNL_PLUGIN_ID= 450264 \nTRMNL_API_KEY= user_fake \n",
      "utf8",
    );

    const report = await runDoctor({
      cwd: directory,
      env: {},
      nodeVersion: "v20.0.0",
      lookPath: allBinariesFound,
    });
    const output = formatDoctorReport(report);

    expect({
      exitCode: report.exitCode,
      pluginId: check(report, "TRMNL_PLUGIN_ID"),
      apiKey: check(report, "TRMNL_API_KEY"),
    }).toMatchInlineSnapshot(`
      {
        "apiKey": {
          "message": "set from .env (value hidden)",
          "name": "TRMNL_API_KEY",
          "status": "ok",
        },
        "exitCode": 0,
        "pluginId": {
          "message": "set from .env, ending in 0264",
          "name": "TRMNL_PLUGIN_ID",
          "status": "ok",
        },
      }
    `);
    expect(output).not.toContain("450264");
    expect(output).not.toContain("user_fake");
  });

  it("prefers process environment credentials over cwd .env", async () => {
    const directory = await repositoryTemporaryDirectory();
    await writeFile(
      join(directory, ".env"),
      "TRMNL_PLUGIN_ID= 450264 \nTRMNL_API_KEY= file_fake \n",
      "utf8",
    );

    const report = await runDoctor({
      cwd: directory,
      env: {
        TRMNL_PLUGIN_ID: "12345678",
        TRMNL_API_KEY: "environment_fake",
      },
      nodeVersion: "v20.0.0",
      lookPath: allBinariesFound,
    });
    const output = formatDoctorReport(report);

    expect({
      pluginId: check(report, "TRMNL_PLUGIN_ID"),
      apiKey: check(report, "TRMNL_API_KEY"),
    }).toMatchInlineSnapshot(`
      {
        "apiKey": {
          "message": "set from environment (value hidden)",
          "name": "TRMNL_API_KEY",
          "status": "ok",
        },
        "pluginId": {
          "message": "set from environment, ending in 5678",
          "name": "TRMNL_PLUGIN_ID",
          "status": "ok",
        },
      }
    `);
    expect(output).not.toContain("12345678");
    expect(output).not.toContain("environment_fake");
    expect(output).not.toContain("450264");
    expect(output).not.toContain("file_fake");
  });

  it("warns for a non-numeric plugin id without exposing it", async () => {
    const directory = await repositoryTemporaryDirectory();
    const nonNumericPluginId = "example-webhook-value-that-must-stay-hidden";

    const report = await runDoctor({
      cwd: directory,
      env: {
        TRMNL_PLUGIN_ID: nonNumericPluginId,
        TRMNL_API_KEY: "api_key_that_must_stay_hidden",
      },
      nodeVersion: "v20.0.0",
      lookPath: allBinariesFound,
    });
    const output = formatDoctorReport(report);

    expect({
      exitCode: report.exitCode,
      pluginId: check(report, "TRMNL_PLUGIN_ID"),
    }).toMatchInlineSnapshot(`
      {
        "exitCode": 0,
        "pluginId": {
          "message": "must be the numeric plugin_settings id (value hidden)",
          "name": "TRMNL_PLUGIN_ID",
          "status": "warn",
        },
      }
    `);
    expect(output).not.toContain(nonNumericPluginId);
    expect(output).not.toContain("api_key_that_must_stay_hidden");
  });

  it("does not reveal a numeric plugin id with four or fewer digits", async () => {
    const directory = await repositoryTemporaryDirectory();

    const report = await runDoctor({
      cwd: directory,
      env: {
        TRMNL_PLUGIN_ID: "1234",
        TRMNL_API_KEY: "api_key_that_must_stay_hidden",
      },
      nodeVersion: "v20.0.0",
      lookPath: allBinariesFound,
    });
    const output = formatDoctorReport(report);

    expect(check(report, "TRMNL_PLUGIN_ID")).toMatchInlineSnapshot(`
      {
        "message": "set from environment",
        "name": "TRMNL_PLUGIN_ID",
        "status": "ok",
      }
    `);
    expect(output).not.toContain("1234");
  });

  it("reports injected zip and trmnlp lookup results as optional extras", async () => {
    const directory = await repositoryTemporaryDirectory();
    const zipFound = vi.fn(async (binary: string) =>
      binary === "zip" ? "/tools/zip" : undefined,
    );
    const trmnlpFound = vi.fn(async (binary: string) =>
      binary === "trmnlp" ? "/tools/trmnlp" : undefined,
    );

    const reports = await Promise.all([
      runDoctor({
        cwd: directory,
        env: configuredEnvironment(),
        nodeVersion: "v20.0.0",
        lookPath: zipFound,
      }),
      runDoctor({
        cwd: directory,
        env: configuredEnvironment(),
        nodeVersion: "v20.0.0",
        lookPath: trmnlpFound,
      }),
    ]);

    expect({
      firstExitCode: reports[0]?.exitCode,
      firstExtras: reports[0]?.checks.slice(-2),
      secondExitCode: reports[1]?.exitCode,
      secondExtras: reports[1]?.checks.slice(-2),
      zipFoundCalls: zipFound.mock.calls,
      trmnlpFoundCalls: trmnlpFound.mock.calls,
    }).toMatchInlineSnapshot(`
      {
        "firstExitCode": 0,
        "firstExtras": [
          {
            "message": "archive upload can create plugin.zip",
            "name": "zip",
            "status": "ok",
          },
          {
            "message": "not found on PATH; optional, since still dev has a built-in preview",
            "name": "trmnlp",
            "status": "warn",
          },
        ],
        "secondExitCode": 0,
        "secondExtras": [
          {
            "message": "not found on PATH; archive upload needs zip",
            "name": "zip",
            "status": "warn",
          },
          {
            "message": "available; still dev also has a built-in preview",
            "name": "trmnlp",
            "status": "ok",
          },
        ],
        "trmnlpFoundCalls": [
          [
            "zip",
          ],
          [
            "trmnlp",
          ],
        ],
        "zipFoundCalls": [
          [
            "zip",
          ],
          [
            "trmnlp",
          ],
        ],
      }
    `);
  });

  it("turns a PATH lookup error into a warning and continues", async () => {
    const directory = await repositoryTemporaryDirectory();

    const report = await runDoctor({
      cwd: directory,
      env: configuredEnvironment(),
      nodeVersion: "v20.0.0",
      lookPath: async (binary) => {
        if (binary === "zip") {
          throw new Error("lookup failed");
        }
        return "/tools/trmnlp";
      },
    });

    expect({ exitCode: report.exitCode, extras: report.checks.slice(-2) })
      .toMatchInlineSnapshot(`
        {
          "exitCode": 0,
          "extras": [
            {
              "message": "could not check PATH",
              "name": "zip",
              "status": "warn",
            },
            {
              "message": "available; still dev also has a built-in preview",
              "name": "trmnlp",
              "status": "ok",
            },
          ],
        }
      `);
  });

  it("formats non-Error config failures safely and continues", async () => {
    const directory = await repositoryTemporaryDirectory();
    await writeFile(
      join(directory, "still.config.mjs"),
      "export default new Proxy({}, { ownKeys() { throw 'plain config failure'; } });\n",
      "utf8",
    );

    const report = await runDoctor({
      cwd: directory,
      env: configuredEnvironment(),
      nodeVersion: "v20.0.0",
      lookPath: allBinariesFound,
    });

    expect({ exitCode: report.exitCode, config: check(report, "config") })
      .toMatchInlineSnapshot(`
        {
          "config": {
            "message": "plain config failure",
            "name": "config",
            "status": "fail",
          },
          "exitCode": 1,
        }
      `);
  });

  it("includes Node, package, config, environment, and tool results in a mixed failure", async () => {
    const directory = await externalTemporaryDirectory();
    await writeFile(
      join(directory, "still.config.mjs"),
      "export default { unknown: true };\n",
      "utf8",
    );

    const report = await runDoctor({
      cwd: directory,
      env: {},
      nodeVersion: "v20.0.0",
      lookPath: async () => undefined,
    });

    expect(snapshot(report)).toMatchInlineSnapshot(`
      {
        "exitCode": 1,
        "output": "[still] doctor
      [still] ok Node: v20.0.0 meets default requirement >=20.0.0 (no engines.node found)
      [still] fail packages: missing from cwd: @still-react/core, @still-react/react, @still-react/trmnl, @still-react/cli
      [still] fail config: Unknown Still config keys: unknown.
      [still] warn TRMNL_PLUGIN_ID: not set; archive upload needs the numeric plugin_settings id
      [still] warn TRMNL_API_KEY: not set; archive upload needs an API key
      [still] warn zip: not found on PATH; archive upload needs zip
      [still] warn trmnlp: not found on PATH; optional, since still dev has a built-in preview",
      }
    `);
  });

  it("uses the default PATH lookup for found, missing, and empty PATH cases", async () => {
    const directory = await repositoryTemporaryDirectory();
    const executableDirectory = await externalTemporaryDirectory();
    await Promise.all(
      ["zip", "trmnlp"].map(async (binary) => {
        const path = join(executableDirectory, binary);
        await writeFile(path, "#!/bin/sh\n", "utf8");
        await chmod(path, 0o755);
      }),
    );
    const emptyDirectory = await externalTemporaryDirectory();

    const reports = await Promise.all([
      runDoctor({
        cwd: directory,
        env: configuredEnvironment({ PATH: executableDirectory }),
        nodeVersion: "v20.0.0",
      }),
      runDoctor({
        cwd: directory,
        env: configuredEnvironment({ PATH: emptyDirectory }),
        nodeVersion: "v20.0.0",
      }),
      runDoctor({
        cwd: directory,
        env: configuredEnvironment({ PATH: "" }),
        nodeVersion: "v20.0.0",
      }),
    ]);

    expect(reports.map((report) => report.checks.slice(-2)))
      .toMatchInlineSnapshot(`
        [
          [
            {
              "message": "archive upload can create plugin.zip",
              "name": "zip",
              "status": "ok",
            },
            {
              "message": "available; still dev also has a built-in preview",
              "name": "trmnlp",
              "status": "ok",
            },
          ],
          [
            {
              "message": "not found on PATH; archive upload needs zip",
              "name": "zip",
              "status": "warn",
            },
            {
              "message": "not found on PATH; optional, since still dev has a built-in preview",
              "name": "trmnlp",
              "status": "warn",
            },
          ],
          [
            {
              "message": "not found on PATH; archive upload needs zip",
              "name": "zip",
              "status": "warn",
            },
            {
              "message": "not found on PATH; optional, since still dev has a built-in preview",
              "name": "trmnlp",
              "status": "warn",
            },
          ],
        ]
      `);
  });

  it("skips empty PATH entries and same-named directories", async () => {
    const directory = await repositoryTemporaryDirectory();
    const binaryDirectory = await externalTemporaryDirectory();
    await mkdir(join(binaryDirectory, "zip"));
    const trmnlpPath = join(binaryDirectory, "trmnlp");
    await writeFile(trmnlpPath, "#!/bin/sh\n", "utf8");
    await chmod(trmnlpPath, 0o755);

    const report = await runDoctor({
      cwd: directory,
      env: configuredEnvironment({
        PATH: `${delimiter}${binaryDirectory}`,
      }),
      nodeVersion: "v20.0.0",
    });

    expect(report.checks.slice(-2)).toMatchInlineSnapshot(`
      [
        {
          "message": "not found on PATH; archive upload needs zip",
          "name": "zip",
          "status": "warn",
        },
        {
          "message": "available; still dev also has a built-in preview",
          "name": "trmnlp",
          "status": "ok",
        },
      ]
    `);
  });
});

function configuredEnvironment(
  overrides: NodeJS.ProcessEnv = {},
): NodeJS.ProcessEnv {
  return {
    TRMNL_PLUGIN_ID: "10001",
    TRMNL_API_KEY: "test_key_that_is_never_reported",
    ...overrides,
  };
}

async function externalTemporaryDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), "still-doctor-test-"));
  temporaryDirectories.push(directory);
  return directory;
}

async function repositoryTemporaryDirectory(): Promise<string> {
  const directory = await mkdtemp(join(repositoryRoot, ".still-doctor-test-"));
  temporaryDirectories.push(directory);
  return directory;
}

function check(report: DoctorReport, name: string): DoctorCheck {
  const result = report.checks.find((candidate) => candidate.name === name);
  if (result === undefined) {
    throw new Error(`Missing doctor check ${name}.`);
  }
  if (name === "config") {
    return {
      ...result,
      message: result.message.replace(
        /Still config default export must be an object: .*still\.config\.js\./u,
        "Still config default export must be an object: CONFIG_PATH.",
      ),
    };
  }
  return result;
}

function snapshot(report: DoctorReport): {
  exitCode: 0 | 1;
  output: string;
} {
  return { exitCode: report.exitCode, output: formatDoctorReport(report) };
}
