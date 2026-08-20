import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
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
  it("loads a TSX entry and writes Framework HTML", async () => {
    const directory = await temporaryDirectory();
    const outputPath = join(directory, "dashboard.html");
    const output = captureOutput();

    const exitCode = await runCli(
      ["render", dashboardPath, "--output", outputPath],
      repositoryRoot,
      output.io,
    );

    expect(exitCode, output.stderr).toBe(0);
    await expect(readFile(outputPath, "utf8")).resolves.toContain(
      '<div class="layout layout--col',
    );
    expect(output.stdout).toContain("Rendered Framework HTML");
    expect(output.stderr).toBe("");
  });

  it("prints only Framework HTML to stdout when output is omitted", async () => {
    const output = captureOutput();

    const exitCode = await runCli(
      ["render", dashboardPath],
      repositoryRoot,
      output.io,
    );

    expect(exitCode, output.stderr).toBe(0);
    expect(output.stdout).toMatch(/^<div class="layout layout--col[\s\S]*<\/div>\n$/u);
    expect(output.stderr).toBe("");
  });

  it("loads TSX when no tsconfig exists", async () => {
    const directory = await temporaryDirectory();
    const entryPath = join(directory, "Dashboard.tsx");
    const primitivesUrl = pathToFileURL(
      join(repositoryRoot, "packages/primitives/src/index.ts"),
    ).href;
    await writeFile(
      entryPath,
      `import { Screen, Text } from ${JSON.stringify(primitivesUrl)};\nexport default function Dashboard() { return <Screen><Text>No config</Text></Screen>; }\n`,
    );
    const output = captureOutput();

    const exitCode = await runCli(["render", entryPath], directory, output.io);

    expect(exitCode, output.stderr).toBe(0);
    expect(output.stdout).toContain(">No config</span>");
    expect(output.stderr).toBe("");
  });

  it("returns actionable errors for missing entries and image output paths", async () => {
    const missing = captureOutput();
    const missingExitCode = await runCli(
      ["render", "missing-dashboard.tsx"],
      repositoryRoot,
      missing.io,
    );
    expect(missingExitCode).toBe(1);
    expect(missing.stderr).toContain("Dashboard entry does not exist");
    expect(missing.stderr).toContain("Pass the path to a .tsx");

    const image = captureOutput();
    const imageExitCode = await runCli(
      ["render", dashboardPath, "--output", "dashboard.png"],
      repositoryRoot,
      image.io,
    );
    expect(imageExitCode).toBe(1);
    expect(image.stderr).toContain("Output path must end in .html");
  });

  it("does not expose image preview commands", async () => {
    const output = captureOutput();

    const exitCode = await runCli(["dev", dashboardPath], repositoryRoot, output.io);

    expect(exitCode).toBe(1);
    expect(output.stderr).toContain('Unknown command "dev"');
  });
});

async function temporaryDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), "react-trmnl-cli-"));
  temporaryDirectories.push(directory);
  return directory;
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
