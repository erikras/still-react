import {
  mkdtemp,
  mkdir,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ARTIFACT_SCHEMA_VERSION,
  buildArtifact,
  resolveGitCommitSha,
  type ArtifactManifest,
} from "../build.js";
import { runCli } from "../runCli.js";

const repositoryRoot = fileURLToPath(new URL("../../../../", import.meta.url));
const primitivesUrl = pathToFileURL(
  join(repositoryRoot, "packages/react/src/index.ts"),
).href;
const temporaryDirectories: string[] = [];

afterEach(async () => {
  vi.doUnmock("node:fs/promises");
  vi.resetModules();
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) =>
      rm(directory, { recursive: true, force: true }),
    ),
  );
});

describe("buildArtifact", () => {
  it("writes all layouts and a deterministic manifest into fresh directories", async () => {
    const directory = await temporaryDirectory();
    const outputPath = join(directory, "dist");
    await writeDefaultLayouts(directory, "First Caf\u00e9 dashboard");
    await mkdir(outputPath);
    await writeFile(join(outputPath, "old.txt"), "stale", "utf8");

    const firstManifest = await buildArtifact({
      cwd: directory,
      outputPath,
      now: () => new Date("2026-08-21T10:11:12.345Z"),
      resolveCommitSha: async () => "a".repeat(40),
    });
    const firstDirectoryStat = await stat(outputPath);
    const firstArtifact = await readArtifact(outputPath);

    expect({
      artifact: firstArtifact,
      returnedManifest: firstManifest,
      schemaVersionConstant: ARTIFACT_SCHEMA_VERSION,
    }).toMatchInlineSnapshot(`
      {
        "artifact": {
          "full.liquid": "<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
        <span class="text--base">First Caf&#233; dashboard</span>
      </div>
      ",
          "half_horizontal.liquid": "<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
        <span class="text--base">Half horizontal</span>
      </div>
      ",
          "half_vertical.liquid": "<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
        <span class="text--base">Half vertical</span>
      </div>
      ",
          "manifest.json": "{
        "schemaVersion": 1,
        "frameworkVersion": "0.2.0",
        "commitSha": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        "layouts": {
          "full": "full.liquid",
          "half-horizontal": "half_horizontal.liquid",
          "half-vertical": "half_vertical.liquid",
          "quadrant": "quadrant.liquid"
        },
        "assets": [],
        "runtimeVariables": [],
        "createdAt": "2026-08-21T10:11:12.345Z"
      }
      ",
          "quadrant.liquid": "<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
        <span class="text--base">Quadrant</span>
      </div>
      ",
        },
        "returnedManifest": {
          "assets": [],
          "commitSha": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
          "createdAt": "2026-08-21T10:11:12.345Z",
          "frameworkVersion": "0.2.0",
          "layouts": {
            "full": "full.liquid",
            "half-horizontal": "half_horizontal.liquid",
            "half-vertical": "half_vertical.liquid",
            "quadrant": "quadrant.liquid",
          },
          "runtimeVariables": [],
          "schemaVersion": 1,
        },
        "schemaVersionConstant": 1,
      }
    `);
    expect(Object.values(firstArtifact).every(isAscii)).toBe(true);

    await writeFile(
      join(directory, "src/Dashboard.tsx"),
      dashboardSource("Second dashboard"),
      "utf8",
    );
    await writeFile(join(outputPath, "obsolete.txt"), "remove me", "utf8");

    await buildArtifact({
      cwd: directory,
      outputPath,
      now: () => new Date("2026-08-21T10:12:13.456Z"),
      resolveCommitSha: async () => null,
    });

    const secondDirectoryStat = await stat(outputPath);
    const secondArtifact = await readArtifact(outputPath);
    expect({
      directoryWasReplaced: secondDirectoryStat.ino !== firstDirectoryStat.ino,
      files: Object.keys(secondArtifact),
      full: secondArtifact["full.liquid"],
      manifest: JSON.parse(secondArtifact["manifest.json"] ?? "") as unknown,
    }).toMatchInlineSnapshot(`
      {
        "directoryWasReplaced": true,
        "files": [
          "full.liquid",
          "half_horizontal.liquid",
          "half_vertical.liquid",
          "manifest.json",
          "quadrant.liquid",
        ],
        "full": "<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
        <span class="text--base">Second dashboard</span>
      </div>
      ",
        "manifest": {
          "assets": [],
          "commitSha": null,
          "createdAt": "2026-08-21T10:12:13.456Z",
          "frameworkVersion": "0.2.0",
          "layouts": {
            "full": "full.liquid",
            "half-horizontal": "half_horizontal.liquid",
            "half-vertical": "half_vertical.liquid",
            "quadrant": "quadrant.liquid",
          },
          "runtimeVariables": [],
          "schemaVersion": 1,
        },
      }
    `);
  }, 30_000);

  it("uses default config paths and omits absent mashup layouts", async () => {
    const directory = await temporaryDirectory();
    await mkdir(join(directory, "src"), { recursive: true });
    await writeFile(
      join(directory, "src/Dashboard.tsx"),
      dashboardSource("Default entry"),
      "utf8",
    );
    const previousCwd = process.cwd();

    try {
      process.chdir(directory);
      const manifest = await buildArtifact({ outputPath: "artifact" });

      expect({
        files: (await readdir(join(directory, "artifact"))).sort(),
        full: await readFile(join(directory, "artifact/full.liquid"), "utf8"),
        manifest: {
          ...manifest,
          createdAtIsIsoUtc: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u.test(
            manifest.createdAt,
          ),
          createdAt: "<dynamic>",
        },
      }).toMatchInlineSnapshot(`
        {
          "files": [
            "full.liquid",
            "manifest.json",
          ],
          "full": "<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
          <span class="text--base">Default entry</span>
        </div>
        ",
          "manifest": {
            "assets": [],
            "commitSha": null,
            "createdAt": "<dynamic>",
            "createdAtIsIsoUtc": true,
            "frameworkVersion": "0.2.0",
            "layouts": {
              "full": "full.liquid",
            },
            "runtimeVariables": [],
            "schemaVersion": 1,
          },
        }
      `);
    } finally {
      process.chdir(previousCwd);
    }
  });

  it("builds the custom entry and layouts loaded from still.config.ts", async () => {
    const directory = await temporaryDirectory();
    await Promise.all([
      mkdir(join(directory, "dashboards"), { recursive: true }),
      mkdir(join(directory, "layouts"), { recursive: true }),
    ]);
    await Promise.all([
      writeFile(
        join(directory, "still.config.ts"),
        `export default { entry: "dashboards/Main.tsx", layouts: { "half-horizontal": "layouts/Wide.tsx", quadrant: "layouts/Small.tsx" } };\n`,
        "utf8",
      ),
      writeFile(
        join(directory, "dashboards/Main.tsx"),
        dashboardSource("Configured full"),
        "utf8",
      ),
      writeFile(
        join(directory, "layouts/Wide.tsx"),
        dashboardSource("Configured wide"),
        "utf8",
      ),
      writeFile(
        join(directory, "layouts/Small.tsx"),
        dashboardSource("Configured quadrant"),
        "utf8",
      ),
    ]);

    const manifest = await buildArtifact({
      cwd: directory,
      outputPath: "release",
      now: () => new Date("2026-08-21T00:00:00.000Z"),
      resolveCommitSha: async () => null,
    });

    expect({
      artifact: await readArtifact(join(directory, "release")),
      manifest,
    }).toMatchInlineSnapshot(`
      {
        "artifact": {
          "full.liquid": "<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
        <span class="text--base">Configured full</span>
      </div>
      ",
          "half_horizontal.liquid": "<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
        <span class="text--base">Configured wide</span>
      </div>
      ",
          "manifest.json": "{
        "schemaVersion": 1,
        "frameworkVersion": "0.2.0",
        "commitSha": null,
        "layouts": {
          "full": "full.liquid",
          "half-horizontal": "half_horizontal.liquid",
          "quadrant": "quadrant.liquid"
        },
        "assets": [],
        "runtimeVariables": [],
        "createdAt": "2026-08-21T00:00:00.000Z"
      }
      ",
          "quadrant.liquid": "<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
        <span class="text--base">Configured quadrant</span>
      </div>
      ",
        },
        "manifest": {
          "assets": [],
          "commitSha": null,
          "createdAt": "2026-08-21T00:00:00.000Z",
          "frameworkVersion": "0.2.0",
          "layouts": {
            "full": "full.liquid",
            "half-horizontal": "half_horizontal.liquid",
            "quadrant": "quadrant.liquid",
          },
          "runtimeVariables": [],
          "schemaVersion": 1,
        },
      }
    `);
  });

  it("fails actionably when the Full entry is missing or is not a file", async () => {
    const missingDirectory = await temporaryDirectory();
    await mkdir(join(missingDirectory, "src"), { recursive: true });

    await expect(
      buildArtifact({
        cwd: missingDirectory,
        outputPath: "dist",
        resolveCommitSha: async () => null,
      }),
    ).rejects.toThrowError(/Dashboard entry does not exist.*src\/Dashboard\.tsx/su);

    const directoryEntryProject = await temporaryDirectory();
    await mkdir(join(directoryEntryProject, "src/Dashboard.tsx"), {
      recursive: true,
    });

    await expect(
      buildArtifact({
        cwd: directoryEntryProject,
        outputPath: "dist",
        resolveCommitSha: async () => null,
      }),
    ).rejects.toThrowError(/Dashboard entry is not a file.*src\/Dashboard\.tsx/su);
  });

  it("skips only ENOENT while discovering non-Full layouts", async () => {
    const directory = await temporaryDirectory();
    await mkdir(join(directory, "src"), { recursive: true });
    await writeFile(
      join(directory, "src/Dashboard.tsx"),
      dashboardSource("Full"),
      "utf8",
    );
    await writeFile(
      join(directory, "still.config.ts"),
      `export default { layouts: { "half-horizontal": "src/Dashboard.tsx/Nested.tsx" } };\n`,
      "utf8",
    );

    await expect(
      buildArtifact({
        cwd: directory,
        outputPath: "dist",
        resolveCommitSha: async () => null,
      }),
    ).rejects.toMatchObject({ code: "ENOTDIR" });
  });
});

describe("still build", () => {
  it("runs from the CLI with a custom output directory and never starts a watcher", async () => {
    const directory = await temporaryDirectory();
    await writeDefaultLayouts(directory, "CLI full");
    const output = captureOutput();

    const exitCode = await runCli(
      ["build", "--output", "artifacts/release"],
      directory,
      output.io,
    );
    const artifact = await readArtifact(join(directory, "artifacts/release"));
    const manifest = JSON.parse(
      artifact["manifest.json"] ?? "",
    ) as ArtifactManifest;

    expect({
      exitCode,
      files: Object.keys(artifact),
      fullIsFrameworkHtml: artifact["full.liquid"]?.startsWith(
        '<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">',
      ),
      allFilesAreAscii: Object.values(artifact).every(isAscii),
      manifest: {
        schemaVersion: manifest.schemaVersion,
        frameworkVersion: manifest.frameworkVersion,
        layouts: manifest.layouts,
        assets: manifest.assets,
        runtimeVariables: manifest.runtimeVariables,
        commitSha: manifest.commitSha,
        createdAtIsIsoUtc: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u.test(
          manifest.createdAt,
        ),
      },
      stdout: output.stdout,
      stderr: output.stderr,
    }).toMatchInlineSnapshot(`
      {
        "allFilesAreAscii": true,
        "exitCode": 0,
        "files": [
          "full.liquid",
          "half_horizontal.liquid",
          "half_vertical.liquid",
          "manifest.json",
          "quadrant.liquid",
        ],
        "fullIsFrameworkHtml": true,
        "manifest": {
          "assets": [],
          "commitSha": null,
          "createdAtIsIsoUtc": true,
          "frameworkVersion": "0.2.0",
          "layouts": {
            "full": "full.liquid",
            "half-horizontal": "half_horizontal.liquid",
            "half-vertical": "half_vertical.liquid",
            "quadrant": "quadrant.liquid",
          },
          "runtimeVariables": [],
          "schemaVersion": 1,
        },
        "stderr": "",
        "stdout": "[still] Wrote artifact to artifacts/release
      [still] Manifest: artifacts/release/manifest.json
      ",
      }
    `);
  }, 30_000);

  it("returns exit 1 with the actionable missing-Full error", async () => {
    const directory = await temporaryDirectory();
    const output = captureOutput();

    const exitCode = await runCli(["build"], directory, output.io);

    expect({
      exitCode,
      stdout: output.stdout,
      stderr: output.stderr.replaceAll(directory, "<project>"),
    })
      .toMatchInlineSnapshot(`
        {
          "exitCode": 1,
          "stderr": "[still] Dashboard entry does not exist: <project>/src/Dashboard.tsx
        Hint: Pass the path to a .tsx, .ts, .jsx, or .js module.
        ",
          "stdout": "",
        }
      `);
  });
});

describe("resolveGitCommitSha", () => {
  it("returns the repository SHA and null outside a Git repository", async () => {
    const directory = await temporaryDirectory();

    const repositorySha = await resolveGitCommitSha(repositoryRoot);

    expect({
      repositoryShaIsFullHex: /^[0-9a-f]{40}$/u.test(repositorySha ?? ""),
      nonRepositorySha: await resolveGitCommitSha(directory),
    }).toMatchInlineSnapshot(`
      {
        "nonRepositorySha": null,
        "repositoryShaIsFullHex": true,
      }
    `);
  });
});

describe("atomic artifact replacement failures", () => {
  it("keeps the current artifact when it cannot be moved aside", async () => {
    const directory = await projectWithExistingArtifact();
    const fileSystem = await vi.importActual<typeof import("node:fs/promises")>(
      "node:fs/promises",
    );
    const renameFailure = Object.assign(new Error("rename denied"), {
      code: "EACCES",
    });
    const { buildArtifact: buildWithFailure } = await loadBuildWithFileSystem({
      rename: async () => Promise.reject(renameFailure),
    });

    await expect(
      buildWithFailure(buildOptions(directory)),
    ).rejects.toBe(renameFailure);
    await expect(
      fileSystem.readFile(join(directory, "dist/old.txt"), "utf8"),
    ).resolves.toBe("previous artifact");
    expect((await fileSystem.readdir(directory)).sort()).toEqual(["dist", "src"]);
  });

  it("restores the current artifact when installing staging fails", async () => {
    const directory = await projectWithExistingArtifact();
    const fileSystem = await vi.importActual<typeof import("node:fs/promises")>(
      "node:fs/promises",
    );
    const installFailure = Object.assign(new Error("install failed"), {
      code: "EIO",
    });
    let renameCalls = 0;
    const { buildArtifact: buildWithFailure } = await loadBuildWithFileSystem({
      rename: async (from: string, to: string) => {
        renameCalls += 1;
        if (renameCalls === 2) {
          throw installFailure;
        }
        await fileSystem.rename(from, to);
      },
    });

    await expect(
      buildWithFailure(buildOptions(directory)),
    ).rejects.toBe(installFailure);
    await expect(
      fileSystem.readFile(join(directory, "dist/old.txt"), "utf8"),
    ).resolves.toBe("previous artifact");
    expect({
      renameCalls,
      projectEntries: (await fileSystem.readdir(directory)).sort(),
    }).toEqual({ renameCalls: 3, projectEntries: ["dist", "src"] });
  });

  it("restores the current artifact when removing its aside copy fails", async () => {
    const directory = await projectWithExistingArtifact();
    const fileSystem = await vi.importActual<typeof import("node:fs/promises")>(
      "node:fs/promises",
    );
    const cleanupFailure = Object.assign(new Error("cleanup failed"), {
      code: "EBUSY",
    });
    let failedPreviousRemoval = false;
    const { buildArtifact: buildWithFailure } = await loadBuildWithFileSystem({
      rm: async (path: string, options: Parameters<typeof fileSystem.rm>[1]) => {
        if (path.endsWith(".previous") && !failedPreviousRemoval) {
          failedPreviousRemoval = true;
          throw cleanupFailure;
        }
        await fileSystem.rm(path, options);
      },
    });

    await expect(
      buildWithFailure(buildOptions(directory)),
    ).rejects.toBe(cleanupFailure);
    await expect(
      fileSystem.readFile(join(directory, "dist/old.txt"), "utf8"),
    ).resolves.toBe("previous artifact");
    expect((await fileSystem.readdir(directory)).sort()).toEqual(["dist", "src"]);
  });

  it("preserves the aside copy when restoring the current artifact also fails", async () => {
    const directory = await projectWithExistingArtifact();
    const fileSystem = await vi.importActual<typeof import("node:fs/promises")>(
      "node:fs/promises",
    );
    const installFailure = Object.assign(new Error("install failed"), {
      code: "EIO",
    });
    let renameCalls = 0;
    const { buildArtifact: buildWithFailure } = await loadBuildWithFileSystem({
      rename: async (from: string, to: string) => {
        renameCalls += 1;
        if (renameCalls === 2) {
          throw installFailure;
        }
        if (renameCalls === 3) {
          throw new Error("restore failed");
        }
        await fileSystem.rename(from, to);
      },
    });

    await expect(
      buildWithFailure(buildOptions(directory)),
    ).rejects.toBe(installFailure);
    const asideName = (await fileSystem.readdir(directory)).find((name) =>
      name.endsWith(".previous"),
    );
    expect(asideName).toBeDefined();
    await expect(
      fileSystem.readFile(join(directory, asideName!, "old.txt"), "utf8"),
    ).resolves.toBe("previous artifact");
  });
});

async function temporaryDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), "still-build-"));
  temporaryDirectories.push(directory);
  return directory;
}

async function projectWithExistingArtifact(): Promise<string> {
  const directory = await temporaryDirectory();
  await mkdir(join(directory, "src"), { recursive: true });
  await writeFile(
    join(directory, "src/Dashboard.tsx"),
    dashboardSource("Replacement"),
    "utf8",
  );
  await mkdir(join(directory, "dist"));
  await writeFile(
    join(directory, "dist/old.txt"),
    "previous artifact",
    "utf8",
  );
  return directory;
}

function buildOptions(directory: string) {
  return {
    cwd: directory,
    outputPath: "dist",
    now: () => new Date("2026-08-21T00:00:00.000Z"),
    resolveCommitSha: async () => null,
  };
}

async function loadBuildWithFileSystem(overrides: Record<string, unknown>) {
  vi.resetModules();
  vi.doMock("node:fs/promises", async () => ({
    ...(await vi.importActual("node:fs/promises")),
    ...overrides,
  }));
  return import("../build.js");
}

async function writeDefaultLayouts(
  directory: string,
  fullText: string,
): Promise<void> {
  const sourceDirectory = join(directory, "src");
  await mkdir(sourceDirectory, { recursive: true });
  await Promise.all([
    writeFile(
      join(sourceDirectory, "Dashboard.tsx"),
      dashboardSource(fullText),
      "utf8",
    ),
    writeFile(
      join(sourceDirectory, "HalfHorizontal.tsx"),
      dashboardSource("Half horizontal"),
      "utf8",
    ),
    writeFile(
      join(sourceDirectory, "HalfVertical.tsx"),
      dashboardSource("Half vertical"),
      "utf8",
    ),
    writeFile(
      join(sourceDirectory, "Quadrant.tsx"),
      dashboardSource("Quadrant"),
      "utf8",
    ),
  ]);
}

function dashboardSource(text: string): string {
  return `import { Screen, Text } from ${JSON.stringify(primitivesUrl)};\nexport default function Dashboard() { return <Screen><Text>${text}</Text></Screen>; }\n`;
}

async function readArtifact(directory: string): Promise<Record<string, string>> {
  const fileNames = (await readdir(directory)).sort();
  return Object.fromEntries(
    await Promise.all(
      fileNames.map(async (fileName) => [
        fileName,
        await readFile(join(directory, fileName), "utf8"),
      ]),
    ),
  );
}

function isAscii(value: string): boolean {
  return [...value].every((character) => character.charCodeAt(0) <= 0x7f);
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
