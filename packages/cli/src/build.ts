import { execFile as execFileCallback } from "node:child_process";
import {
  mkdir,
  mkdtemp,
  rename,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { promisify } from "node:util";
import {
  loadReactTrmnlConfig,
  type ReactTrmnlLayoutName,
} from "./config.js";
import { CLI_VERSION } from "./parseArgs.js";
import { renderEntry } from "./renderEntry.js";

export const ARTIFACT_SCHEMA_VERSION = 1 as const;

const execFile = promisify(execFileCallback);
const LAYOUT_FILES = {
  full: "full.liquid",
  "half-horizontal": "half_horizontal.liquid",
  "half-vertical": "half_vertical.liquid",
  quadrant: "quadrant.liquid",
} as const satisfies Record<ReactTrmnlLayoutName, string>;

export interface ArtifactManifest {
  schemaVersion: typeof ARTIFACT_SCHEMA_VERSION;
  frameworkVersion: typeof CLI_VERSION;
  commitSha: string | null;
  layouts: Partial<Record<ReactTrmnlLayoutName, string>>;
  assets: [];
  runtimeVariables: [];
  createdAt: string;
}

export interface BuildArtifactOptions {
  outputPath: string;
  cwd?: string;
  now?: () => Date;
  resolveCommitSha?: (cwd: string) => Promise<string | null>;
}

export async function buildArtifact(
  options: BuildArtifactOptions,
): Promise<ArtifactManifest> {
  const cwd = options.cwd ?? process.cwd();
  const outputPath = resolve(cwd, options.outputPath);
  const now = options.now ?? (() => new Date());
  const commitShaResolver = options.resolveCommitSha ?? resolveGitCommitSha;
  const config = await loadReactTrmnlConfig(cwd);
  const renderedLayouts: Partial<Record<ReactTrmnlLayoutName, string>> = {};
  const markupFiles: Array<{ fileName: string; markup: string }> = [];

  for (const layoutName of Object.keys(LAYOUT_FILES) as ReactTrmnlLayoutName[]) {
    const entryPath = resolve(cwd, config.layouts[layoutName]);
    if (layoutName !== "full" && !(await pathExists(entryPath))) {
      continue;
    }
    const rendered = await renderEntry(entryPath, cwd);
    const fileName = LAYOUT_FILES[layoutName];
    renderedLayouts[layoutName] = fileName;
    markupFiles.push({ fileName, markup: rendered.markup });
  }

  const manifest: ArtifactManifest = {
    schemaVersion: ARTIFACT_SCHEMA_VERSION,
    frameworkVersion: CLI_VERSION,
    commitSha: await commitShaResolver(cwd),
    layouts: renderedLayouts,
    assets: [],
    runtimeVariables: [],
    createdAt: now().toISOString(),
  };

  await writeArtifactDirectory(outputPath, markupFiles, manifest);
  return manifest;
}

export async function resolveGitCommitSha(cwd: string): Promise<string | null> {
  try {
    const { stdout } = await execFile("git", ["-C", cwd, "rev-parse", "HEAD"]);
    return stdout.trim();
  } catch {
    return null;
  }
}

async function pathExists(path: string): Promise<boolean> {
  try {
    await stat(path);
    return true;
  } catch (error) {
    if (hasErrorCode(error, "ENOENT")) {
      return false;
    }
    throw error;
  }
}

async function writeArtifactDirectory(
  outputPath: string,
  markupFiles: ReadonlyArray<{ fileName: string; markup: string }>,
  manifest: ArtifactManifest,
): Promise<void> {
  const parentDirectory = dirname(outputPath);
  await mkdir(parentDirectory, { recursive: true });
  const stagingPath = await mkdtemp(
    join(parentDirectory, `${basename(outputPath)}.`),
  );
  const previousPath = `${stagingPath}.previous`;
  let ownsStagingPath = true;
  let movedPreviousArtifact = false;

  try {
    for (const { fileName, markup } of markupFiles) {
      await writeFile(join(stagingPath, fileName), `${markup}\n`, "utf8");
    }
    await writeFile(
      join(stagingPath, "manifest.json"),
      `${JSON.stringify(manifest, null, 2)}\n`,
      "utf8",
    );

    try {
      await rename(outputPath, previousPath);
      movedPreviousArtifact = true;
    } catch (error) {
      if (!hasErrorCode(error, "ENOENT")) {
        throw error;
      }
    }

    try {
      await rename(stagingPath, outputPath);
      ownsStagingPath = false;
      if (movedPreviousArtifact) {
        await rm(previousPath, { recursive: true, force: true });
        movedPreviousArtifact = false;
      }
    } catch (error) {
      if (movedPreviousArtifact) {
        try {
          if (!ownsStagingPath) {
            await rm(outputPath, { recursive: true, force: true });
          }
          await rename(previousPath, outputPath);
          movedPreviousArtifact = false;
        } catch {
          // Keep the previous artifact aside if restoring it also fails.
        }
      }
      throw error;
    }
  } finally {
    if (ownsStagingPath) {
      await rm(stagingPath, { recursive: true, force: true });
    }
  }
}

function hasErrorCode(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}
