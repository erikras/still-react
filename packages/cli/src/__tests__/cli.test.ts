import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { runCli } from "../runCli.js";
import { watchEntry } from "../watchEntry.js";

const repositoryRoot = fileURLToPath(new URL("../../../../", import.meta.url));
const dashboardPath = join(
  repositoryRoot,
  "docs/starter-dashboard/Dashboard.tsx",
);
const temporaryDirectories: string[] = [];

afterEach(async () => {
  vi.unstubAllEnvs();
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) =>
      rm(directory, { recursive: true, force: true }),
    ),
  );
});

describe("still CLI", () => {
  it.each(["html", "liquid"])(
    "loads a TSX entry and writes Framework HTML to .%s",
    async (extension) => {
      const directory = await temporaryDirectory();
      const outputPath = join(directory, `dashboard.${extension}`);
      const output = captureOutput();

      const exitCode = await runCli(
        ["preview", dashboardPath, "--output", outputPath],
        repositoryRoot,
        output.io,
      );

      expect(exitCode, output.stderr).toBe(0);
      await expect(readFile(outputPath, "utf8")).resolves.toContain(
        '<div class="layout layout--col',
      );
      await expect(readdir(directory)).resolves.toEqual([
        `dashboard.${extension}`,
      ]);
      expect(output.stdout).toContain("Rendered Framework HTML");
      expect(unexpectedStderr(output.stderr)).toEqual([]);
    },
  );

  it("prints only Framework HTML to stdout when output is omitted", async () => {
    const output = captureOutput();

    const exitCode = await runCli(
      ["preview", dashboardPath],
      repositoryRoot,
      output.io,
    );

    expect(exitCode, output.stderr).toBe(0);
    expect(output.stdout).toMatch(/^<div class="layout layout--col[\s\S]*<\/div>\n$/u);
    expect(unexpectedStderr(output.stderr)).toEqual([]);
  });

  it("loads TSX when no tsconfig exists", async () => {
    const directory = await temporaryDirectory();
    const entryPath = join(directory, "Dashboard.tsx");
    const primitivesUrl = pathToFileURL(
      join(repositoryRoot, "packages/react/src/index.ts"),
    ).href;
    await writeFile(
      entryPath,
      `import { Screen, Text } from ${JSON.stringify(primitivesUrl)};\nexport default function Dashboard() { return <Screen><Text>No config</Text></Screen>; }\n`,
    );
    const output = captureOutput();

    const exitCode = await runCli(["preview", entryPath], directory, output.io);

    expect(exitCode, output.stderr).toBe(0);
    expect(output.stdout).toContain(">No config</span>");
    expect(output.stderr).toBe("");
  });

  it("returns actionable errors for missing entries and image output paths", async () => {
    const missing = captureOutput();
    const missingExitCode = await runCli(
      ["preview", "missing-dashboard.tsx"],
      repositoryRoot,
      missing.io,
    );
    expect(missingExitCode).toBe(1);
    expect(missing.stderr).toContain("Dashboard entry does not exist");
    expect(missing.stderr).toContain("Pass the path to a .tsx");

    for (const extension of ["png", "svg"]) {
      const image = captureOutput();
      const imageExitCode = await runCli(
        ["preview", dashboardPath, "--output", `dashboard.${extension}`],
        repositoryRoot,
        image.io,
      );
      expect(imageExitCode).toBe(1);
      expect(image.stderr).toContain("Output path must end in .html or .liquid");
    }
  });

  it("lists all commands in help and requires the dev output path without the server", async () => {
    const help = captureOutput();
    const helpExitCode = await runCli(["--help"], repositoryRoot, help.io);
    expect(helpExitCode).toBe(0);
    expect(help.stdout).toContain("still preview <entry>");
    expect(help.stdout).toContain("still dev [entry] [options]");
    expect(help.stdout).toContain("still build [options]");
    expect(help.stdout).toContain("still validate");
    expect(help.stdout).toContain("still doctor");

    const output = captureOutput();

    const exitCode = await runCli(
      ["dev", dashboardPath, "--no-serve"],
      repositoryRoot,
      output.io,
    );

    expect(exitCode).toBe(1);
    expect(output.stderr).toContain("The dev command needs --output <path>");
    expect(output.stderr).toContain("plugin/src/full.liquid");
  });

  it("runs doctor at the repository root without exposing credentials", async () => {
    vi.stubEnv("TRMNL_PLUGIN_ID", "12345678");
    vi.stubEnv("TRMNL_API_KEY", "user_super_secret_key_value");
    const output = captureOutput();

    const exitCode = await runCli(["doctor"], repositoryRoot, output.io);

    expect(exitCode).toBe(0);
    expect(output.stdout).toContain("Node");
    expect(output.stdout).toContain("@still-react/core");
    expect(output.stdout).toContain("@still-react/react");
    expect(output.stdout).toContain("@still-react/trmnl");
    expect(output.stdout).toContain("@still-react/cli");
    expect(output.stdout).not.toContain("user_super_secret_key_value");
    expect(output.stdout).not.toContain("12345678");
    expect(output.stderr).not.toContain("user_super_secret_key_value");
    expect(output.stderr).not.toContain("12345678");
    expect(output.stderr).toBe("");
  });

  it("rerenders when a TSX file in the entry directory changes", async () => {
    const directory = await temporaryDirectory();
    const entryPath = join(directory, "Dashboard.tsx");
    const contentPath = join(directory, "Content.tsx");
    const outputPath = join(directory, "full.liquid");
    const primitivesUrl = pathToFileURL(
      join(repositoryRoot, "packages/react/src/index.ts"),
    ).href;
    const abortController = new AbortController();
    await writeFile(entryPath, dashboardSource(primitivesUrl));
    await writeFile(contentPath, contentSource(primitivesUrl, "First render"));

    const watcher = await watchEntry({
      entryPath,
      outputPath,
      cwd: directory,
      signal: abortController.signal,
    });

    try {
      await expect(readFile(outputPath, "utf8")).resolves.toContain(
        ">First render</span>",
      );
      await writeFile(contentPath, contentSource(primitivesUrl, "Hot reload"));
      await waitForFileText(outputPath, ">Hot reload</span>");
    } finally {
      abortController.abort();
      await watcher.close();
    }
  }, 20_000);

  it("writes and updates named mashup siblings while watching Dashboard.tsx", async () => {
    const directory = await temporaryDirectory();
    const primitivesUrl = pathToFileURL(
      join(repositoryRoot, "packages/react/src/index.ts"),
    ).href;
    const entryPath = join(directory, "Dashboard.tsx");
    const halfHorizontalPath = join(directory, "HalfHorizontal.tsx");
    const outputPaths = {
      full: join(directory, "plugin/full.liquid"),
      halfHorizontal: join(directory, "plugin/half_horizontal.liquid"),
      halfVertical: join(directory, "plugin/half_vertical.liquid"),
      quadrant: join(directory, "plugin/quadrant.liquid"),
    };
    const abortController = new AbortController();

    await Promise.all([
      writeFile(
        entryPath,
        standaloneDashboardSource(primitivesUrl, "Dashboard", "Full dashboard"),
      ),
      writeFile(
        halfHorizontalPath,
        nestedDashboardSource(
          primitivesUrl,
          "HalfHorizontal",
          "row",
          "column",
          "Half horizontal",
        ),
      ),
      writeFile(
        join(directory, "HalfVertical.tsx"),
        nestedDashboardSource(
          primitivesUrl,
          "HalfVertical",
          "column",
          "row",
          "Half vertical",
        ),
      ),
      writeFile(
        join(directory, "Quadrant.tsx"),
        nestedDashboardSource(
          primitivesUrl,
          "Quadrant",
          "row",
          "column",
          "Quadrant",
        ),
      ),
    ]);

    const watcher = await watchEntry({
      entryPath,
      outputPath: outputPaths.full,
      cwd: directory,
      signal: abortController.signal,
    });

    try {
      await expect(
        Promise.all(
          Object.values(outputPaths).map((path) => readFile(path, "utf8")),
        ),
      ).resolves.toEqual([
        `<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <span class="text--base">Full dashboard</span>
</div>\n`,
        `<div class="layout layout--row layout--stretch-cross layout--justify-start gap--none">
  <div class="flex flex--col flex--stretch-x flex--top gap--none">
    <span class="text--base">Half horizontal</span>
  </div>
</div>\n`,
        `<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <div class="flex flex--row flex--stretch-y flex--content-start gap--none">
    <span class="text--base">Half vertical</span>
  </div>
</div>\n`,
        `<div class="layout layout--row layout--stretch-cross layout--justify-start gap--none">
  <div class="flex flex--col flex--stretch-x flex--top gap--none">
    <span class="text--base">Quadrant</span>
  </div>
</div>\n`,
      ]);

      await writeFile(
        halfHorizontalPath,
        nestedDashboardSource(
          primitivesUrl,
          "HalfHorizontal",
          "row",
          "column",
          "Half horizontal updated",
        ),
      );
      await waitForFileText(
        outputPaths.halfHorizontal,
        ">Half horizontal updated</span>",
      );
    } finally {
      abortController.abort();
      await watcher.close();
    }
  }, 30_000);
});

async function temporaryDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), "still-cli-"));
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

/** Stderr lines other than TRMNL ignored-prop warnings. */
function unexpectedStderr(stderr: string): string[] {
  return stderr
    .split("\n")
    .filter((line) => line.length > 0 && !line.startsWith("[still] Warning: "));
}

function dashboardSource(primitivesUrl: string): string {
  return `import { Screen } from ${JSON.stringify(primitivesUrl)};\nimport Content from "./Content.tsx";\nexport default function Dashboard() { return <Screen><Content /></Screen>; }\n`;
}

function contentSource(primitivesUrl: string, text: string): string {
  return `import { Text } from ${JSON.stringify(primitivesUrl)};\nexport default function Content() { return <Text>${text}</Text>; }\n`;
}

function standaloneDashboardSource(
  primitivesUrl: string,
  componentName: string,
  text: string,
): string {
  return `import { Screen, Text } from ${JSON.stringify(primitivesUrl)};\nexport default function ${componentName}() { return <Screen><Text>${text}</Text></Screen>; }\n`;
}

function nestedDashboardSource(
  primitivesUrl: string,
  componentName: string,
  outer: "column" | "row",
  inner: "column" | "row",
  text: string,
): string {
  const outerName = outer === "row" ? "Row" : "Column";
  const innerName = inner === "row" ? "Row" : "Column";
  return `import { Column, Row, Screen, Text } from ${JSON.stringify(primitivesUrl)};\nexport default function ${componentName}() { return <Screen><${outerName}><${innerName}><Text>${text}</Text></${innerName}></${outerName}></Screen>; }\n`;
}

async function waitForFileText(
  path: string,
  expected: string,
  timeoutMs = 10_000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      if ((await readFile(path, "utf8")).includes(expected)) {
        return;
      }
    } catch {
      // The watcher may be between creating and writing the output file.
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`Timed out waiting for ${JSON.stringify(expected)} in ${path}.`);
}
