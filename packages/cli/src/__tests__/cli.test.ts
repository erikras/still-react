import { readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { mkdtemp } from "node:fs/promises";
import { afterEach, describe, expect, it } from "vitest";
import { runCli } from "../runCli.js";

const repositoryRoot = fileURLToPath(new URL("../../../../", import.meta.url));
const dashboardPath = join(
  repositoryRoot,
  "examples/starter-dashboard/Dashboard.tsx",
);
const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) =>
      rm(directory, { recursive: true, force: true }),
    ),
  );
});

describe("react-trmnl CLI", () => {
  it("loads a TSX entry and writes the requested frame and diagnostics", async () => {
    const directory = await mkdtemp(join(tmpdir(), "react-trmnl-cli-"));
    temporaryDirectories.push(directory);
    const outputPath = join(directory, "dashboard.png");
    const artifactsPath = join(directory, "artifacts");
    const output = captureOutput();

    const exitCode = await runCli(
      [
        "render",
        dashboardPath,
        "--output",
        outputPath,
        "--artifacts",
        artifactsPath,
      ],
      repositoryRoot,
      output.io,
    );

    expect(exitCode, output.stderr).toBe(0);
    expect((await readFile(outputPath)).subarray(1, 4).toString("ascii")).toBe(
      "PNG",
    );
    await expect(readFile(join(artifactsPath, "tree.json"), "utf8")).resolves.toContain(
      '"kind": "screen"',
    );
    await expect(
      readFile(join(artifactsPath, "frame.debug.svg"), "utf8"),
    ).resolves.toContain('id="debug-bounds"');
    expect(output.stdout).toContain("Rendered 800×480 PNG");
    expect(output.stderr).toBe("");
  });

  it("loads TSX when no tsconfig exists", async () => {
    const directory = await mkdtemp(join(tmpdir(), "react-trmnl-no-tsconfig-"));
    temporaryDirectories.push(directory);
    const entryPath = join(directory, "Dashboard.tsx");
    const primitivesUrl = pathToFileURL(
      join(repositoryRoot, "packages/primitives/src/index.ts"),
    ).href;
    await writeFile(
      entryPath,
      `import { Screen, Text } from ${JSON.stringify(primitivesUrl)};\nexport default function Dashboard() { return <Screen><Text>No config</Text></Screen>; }\n`,
    );
    const output = captureOutput();

    const exitCode = await runCli(
      ["render", entryPath, "--output", join(directory, "dashboard.png"), "--no-artifacts"],
      directory,
      output.io,
    );

    expect(exitCode, output.stderr).toBe(0);
    expect(output.stdout).toContain("Rendered 800×480 PNG");
    expect(output.stderr).toBe("");
  });

  it("returns an actionable error for a missing entry", async () => {
    const output = captureOutput();

    const exitCode = await runCli(
      ["render", "missing-dashboard.tsx"],
      repositoryRoot,
      output.io,
    );

    expect(exitCode).toBe(1);
    expect(output.stderr).toContain("Dashboard entry does not exist");
    expect(output.stderr).toContain("Pass the path to a .tsx");
  });

  it("rejects an output extension that would disguise the generated format", async () => {
    const output = captureOutput();

    const exitCode = await runCli(
      ["render", dashboardPath, "--output", "dashboard.jpg"],
      repositoryRoot,
      output.io,
    );

    expect(exitCode).toBe(1);
    expect(output.stderr).toContain("Output path must end in .png or .svg");
  });
});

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
