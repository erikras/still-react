import {
  mkdtemp,
  mkdir,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { validateProject } from "../index.js";
import { runCli } from "../runCli.js";

const repositoryRoot = fileURLToPath(new URL("../../../../", import.meta.url));
const primitivesUrl = pathToFileURL(
  join(repositoryRoot, "packages/primitives/src/index.ts"),
).href;
const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) =>
      rm(directory, { recursive: true, force: true }),
    ),
  );
});

describe("react-trmnl validate", () => {
  it("validates all default layouts without writing files", async () => {
    const directory = await temporaryDirectory();
    await Promise.all([
      writeDashboard(directory, "src/Dashboard.tsx", "Full"),
      writeDashboard(
        directory,
        "src/HalfHorizontal.tsx",
        "Half horizontal",
      ),
      writeDashboard(directory, "src/HalfVertical.tsx", "Half vertical"),
      writeDashboard(directory, "src/Quadrant.tsx", "Quadrant"),
    ]);
    const filesBefore = await projectFiles(directory);
    const output = captureOutput();

    const exitCode = await runCli(["validate"], directory, output.io);

    expect({
      exitCode,
      stdout: output.stdout,
      stderr: output.stderr,
      filesBefore,
      filesAfter: await projectFiles(directory),
    }).toMatchInlineSnapshot(`
      {
        "exitCode": 0,
        "filesAfter": [
          "src/Dashboard.tsx",
          "src/HalfHorizontal.tsx",
          "src/HalfVertical.tsx",
          "src/Quadrant.tsx",
        ],
        "filesBefore": [
          "src/Dashboard.tsx",
          "src/HalfHorizontal.tsx",
          "src/HalfVertical.tsx",
          "src/Quadrant.tsx",
        ],
        "stderr": "",
        "stdout": "[react-trmnl] Validated full, half-horizontal, half-vertical, quadrant.
      ",
      }
    `);
  }, 30_000);

  it("uses src/Dashboard.tsx defaults and skips missing mashups", async () => {
    const directory = await temporaryDirectory();
    await writeDashboard(directory, "src/Dashboard.tsx", "Default full");
    const output = captureOutput();

    const exitCode = await runCli(["validate"], directory, output.io);
    const previousCwd = process.cwd();
    let directResult;
    try {
      process.chdir(directory);
      directResult = await validateProject();
    } finally {
      process.chdir(previousCwd);
    }

    expect({
      exitCode,
      directResult,
      stdout: output.stdout,
      stderr: output.stderr,
    }).toMatchInlineSnapshot(`
      {
        "directResult": {
          "layouts": [
            "full",
          ],
        },
        "exitCode": 0,
        "stderr": "",
        "stdout": "[react-trmnl] Validated full.
      ",
      }
    `);
  }, 30_000);

  it("validates the custom entry and layouts loaded from config", async () => {
    const directory = await temporaryDirectory();
    await Promise.all([
      writeFile(
        join(directory, "trmnl.config.ts"),
        `export default { entry: "dashboards/Main.tsx", layouts: { "half-horizontal": "layouts/Wide.tsx", quadrant: "layouts/Small.tsx" } };\n`,
        "utf8",
      ),
      writeDashboard(directory, "dashboards/Main.tsx", "Configured full"),
      writeDashboard(directory, "layouts/Wide.tsx", "Configured wide"),
      writeDashboard(directory, "layouts/Small.tsx", "Configured small"),
    ]);
    const output = captureOutput();

    const exitCode = await runCli(["validate"], directory, output.io);

    expect({ exitCode, stdout: output.stdout, stderr: output.stderr })
      .toMatchInlineSnapshot(`
        {
          "exitCode": 0,
          "stderr": "",
          "stdout": "[react-trmnl] Validated full, half-horizontal, quadrant.
        ",
        }
      `);
  }, 30_000);

  it("fails actionably when the full entry is missing or is not a file", async () => {
    const missingDirectory = await temporaryDirectory();
    await mkdir(join(missingDirectory, "src"), { recursive: true });
    const missingOutput = captureOutput();
    const missingExitCode = await runCli(
      ["validate"],
      missingDirectory,
      missingOutput.io,
    );

    const directoryEntryProject = await temporaryDirectory();
    await mkdir(join(directoryEntryProject, "src/Dashboard.tsx"), {
      recursive: true,
    });
    const directoryOutput = captureOutput();
    const directoryExitCode = await runCli(
      ["validate"],
      directoryEntryProject,
      directoryOutput.io,
    );

    expect({
      missing: {
        exitCode: missingExitCode,
        stdout: missingOutput.stdout,
        stderr: missingOutput.stderr.replaceAll(missingDirectory, "<project>"),
      },
      directory: {
        exitCode: directoryExitCode,
        stdout: directoryOutput.stdout,
        stderr: directoryOutput.stderr.replaceAll(
          directoryEntryProject,
          "<project>",
        ),
      },
    }).toMatchInlineSnapshot(`
      {
        "directory": {
          "exitCode": 1,
          "stderr": "[react-trmnl] Dashboard entry is not a file: <project>/src/Dashboard.tsx
      ",
          "stdout": "",
        },
        "missing": {
          "exitCode": 1,
          "stderr": "[react-trmnl] Dashboard entry does not exist: <project>/src/Dashboard.tsx
      Hint: Pass the path to a .tsx, .ts, .jsx, or .js module.
      ",
          "stdout": "",
        },
      }
    `);
  });

  it.each([
    [
      "an unknown config key",
      "export default { unexpected: true };\n",
      "Unknown React TRMNL config keys: unexpected.",
    ],
    [
      "an unsupported schema version",
      "export default { schemaVersion: 2 };\n",
      "Unsupported React TRMNL config schemaVersion. Supported schemaVersion: 1.",
    ],
  ])("rejects %s", async (_caseName, configSource, expectedError) => {
    const directory = await temporaryDirectory();
    await writeFile(join(directory, "trmnl.config.ts"), configSource, "utf8");
    const output = captureOutput();

    const exitCode = await runCli(["validate"], directory, output.io);

    expect(exitCode).toBe(1);
    expect(output.stdout).toBe("");
    expect(output.stderr).toContain(expectedError);
  });

  it.each([
    [
      "a non-Screen root",
      `import { Text } from ${JSON.stringify(primitivesUrl)};\nexport default function Dashboard() { return <Text>Invalid</Text>; }\n`,
      "A render must contain exactly one top-level <Screen>.",
    ],
    [
      "a nested Screen",
      `import { Screen } from ${JSON.stringify(primitivesUrl)};\nexport default function Dashboard() { return <Screen><Screen /></Screen>; }\n`,
      "<Screen> cannot contain <Screen>. A <Screen> may only appear at the root.",
    ],
  ])("rejects %s with the compiler error", async (_caseName, source, error) => {
    const directory = await temporaryDirectory();
    await writeSource(directory, "src/Dashboard.tsx", source);
    const output = captureOutput();

    const exitCode = await runCli(["validate"], directory, output.io);

    expect(exitCode).toBe(1);
    expect(output.stdout).toBe("");
    expect(output.stderr).toContain(error);
  });

  it("skips only ENOENT while discovering optional layouts", async () => {
    const directory = await temporaryDirectory();
    await Promise.all([
      writeDashboard(directory, "src/Dashboard.tsx", "Full"),
      writeFile(
        join(directory, "trmnl.config.ts"),
        `export default { layouts: { "half-horizontal": "src/Dashboard.tsx/Nested.tsx" } };\n`,
        "utf8",
      ),
    ]);

    await expect(validateProject({ cwd: directory })).rejects.toMatchObject({
      code: "ENOTDIR",
    });
  });
});

async function temporaryDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), "react-trmnl-validate-"));
  temporaryDirectories.push(directory);
  return directory;
}

async function writeDashboard(
  directory: string,
  relativePath: string,
  text: string,
): Promise<void> {
  await writeSource(
    directory,
    relativePath,
    `import { Screen, Text } from ${JSON.stringify(primitivesUrl)};\nexport default function Dashboard() { return <Screen><Text>${text}</Text></Screen>; }\n`,
  );
}

async function writeSource(
  directory: string,
  relativePath: string,
  source: string,
): Promise<void> {
  const path = join(directory, relativePath);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, source, "utf8");
}

async function projectFiles(
  directory: string,
  relativeDirectory = "",
): Promise<string[]> {
  const entries = await readdir(join(directory, relativeDirectory), {
    withFileTypes: true,
  });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const relativePath = join(relativeDirectory, entry.name);
      return entry.isDirectory()
        ? projectFiles(directory, relativePath)
        : [relativePath];
    }),
  );
  return files.flat().sort();
}

function captureOutput() {
  let stdout = "";
  let stderr = "";
  return {
    get stdout() {
      return stdout;
    },
    get stderr() {
      return stderr;
    },
    io: {
      stdout: {
        write(chunk: string | Uint8Array) {
          stdout += chunk.toString();
          return true;
        },
      },
      stderr: {
        write(chunk: string | Uint8Array) {
          stderr += chunk.toString();
          return true;
        },
      },
    },
  };
}
