import { mkdir, writeFile } from "node:fs/promises";
import { dirname, extname, join, relative, resolve } from "node:path";
import { createTrmnlMarkupPush } from "@still-react/trmnl";
import { buildArtifact } from "./build.js";
import { describeCloudData } from "./cloudPreview.js";
import {
  loadStillConfig,
  parseStillConfig,
  type StillLayoutName,
} from "./config.js";
import { startDevPreview, type DevPreviewHandle } from "./devPreview.js";
import { formatDoctorReport, runDoctor } from "./doctor.js";
import { formatError } from "./errors.js";
import type {
  BuildCommandOptions,
  CommandOptions,
  DevCommandOptions,
  PreviewCommandOptions,
} from "./parseArgs.js";
import { renderEntry } from "./renderEntry.js";
import { validateProject } from "./validate.js";
import { watchEntry, type EntryWatchHandle } from "./watchEntry.js";

export const DEFAULT_PREVIEW_PORT = 4567;
export const DEFAULT_PREVIEW_HOST = "127.0.0.1";

export interface CliIo {
  stdout: Pick<NodeJS.WriteStream, "write">;
  stderr: Pick<NodeJS.WriteStream, "write">;
}

export async function runCommand(
  options: CommandOptions,
  cwd: string,
  io: CliIo,
): Promise<number> {
  if (options.command === "build") {
    await runBuildCommand(options, cwd, io);
    return 0;
  }
  if (options.command === "dev") {
    await runDevCommand(options, cwd, io);
    return 0;
  }
  if (options.command === "validate") {
    const result = await validateProject({ cwd });
    io.stdout.write(`[still] Validated ${result.layouts.join(", ")}.\n`);
    for (const warning of result.warnings) {
      io.stderr.write(`[still] Warning (${warning.layout}): ${warning.message}\n`);
    }
    return 0;
  }
  if (options.command === "doctor") {
    const report = await runDoctor({ cwd });
    io.stdout.write(`${formatDoctorReport(report)}\n`);
    return report.exitCode;
  }
  await runPreviewCommand(options, cwd, io);
  return 0;
}

async function runBuildCommand(
  options: BuildCommandOptions,
  cwd: string,
  io: CliIo,
): Promise<void> {
  await buildArtifact({ outputPath: options.outputPath, cwd });
  io.stdout.write(
    `[still] Wrote artifact to ${displayPath(options.outputPath, cwd)}\n`,
  );
  io.stdout.write(
    `[still] Manifest: ${displayPath(join(options.outputPath, "manifest.json"), cwd)}\n`,
  );
}

async function runPreviewCommand(
  options: PreviewCommandOptions,
  cwd: string,
  io: CliIo,
): Promise<void> {
  // A .liquid file is what TRMNL shows, so it only ever gets real data.
  const forDevice =
    options.outputPath !== undefined && extname(options.outputPath) === ".liquid";
  const rendered = await renderEntry(options.entryPath, cwd, { samples: !forDevice });
  if (rendered.logs !== undefined) {
    io.stderr.write(`[still] Dashboard output:\n${rendered.logs}\n`);
  }
  for (const warning of rendered.warnings ?? []) {
    io.stderr.write(`[still] Warning: ${warning}\n`);
  }
  for (const line of rendered.cloud === undefined ? [] : describeCloudData(rendered.cloud)) {
    io.stderr.write(`[still] ${line}\n`);
  }

  if (options.outputPath === undefined) {
    io.stdout.write(`${rendered.markup}\n`);
    return;
  }

  await mkdir(dirname(options.outputPath), { recursive: true });
  await writeFile(options.outputPath, `${rendered.markup}\n`, "utf8");
  io.stdout.write(
    `[still] Rendered Framework HTML in ${rendered.durationMs} ms\n`,
  );
  io.stdout.write(`[still] Output: ${displayPath(options.outputPath, cwd)}\n`);
}

async function runDevCommand(
  options: DevCommandOptions,
  cwd: string,
  io: CliIo,
): Promise<void> {
  if (options.serve) {
    await runDevPreview(options, cwd, io);
    return;
  }
  await runDevWatch(
    { entryPath: options.entryPath as string, outputPath: options.outputPath as string },
    cwd,
    io,
  );
}

async function runDevPreview(
  options: DevCommandOptions,
  cwd: string,
  io: CliIo,
): Promise<void> {
  const abortController = new AbortController();
  const stop = (): void => abortController.abort();
  let preview: DevPreviewHandle | undefined;
  let markupPush: Awaited<ReturnType<typeof createTrmnlMarkupPush>> = undefined;
  process.once("SIGINT", stop);

  try {
    const { layouts, projectRoot } = await resolveDevProject(
      options.entryPath,
      cwd,
      (message) => io.stderr.write(`${message}\n`),
    );
    // Uploading needs plugin files on disk, so previews without --output never upload.
    if (options.outputPath !== undefined) {
      markupPush = await createTrmnlMarkupPush({
        cwd,
        log(message) {
          io.stdout.write(`${message}\n`);
        },
      });
    }
    if (abortController.signal.aborted) {
      return;
    }
    preview = await startDevPreview({
      cwd,
      layouts,
      ...(projectRoot === undefined ? {} : { projectRoot }),
      ...(options.outputPath === undefined ? {} : { outputPath: options.outputPath }),
      ...(markupPush === undefined ? {} : { markupPush }),
      port: options.port ?? DEFAULT_PREVIEW_PORT,
      strictPort: options.port !== undefined,
      host: options.host ?? DEFAULT_PREVIEW_HOST,
      open: options.open ?? true,
      present: options.present ?? false,
      ...(options.rerenderSeconds === undefined
        ? {}
        : { rerenderMs: options.rerenderSeconds * 1000 }),
      ...(options.notesPath === undefined ? {} : { notesPath: options.notesPath }),
      framework: {
        ...(options.frameworkDirectory === undefined
          ? {}
          : { vendoredDirectory: options.frameworkDirectory }),
        offline: options.offline ?? false,
        refresh: options.refreshFramework ?? false,
      },
      io,
      signal: abortController.signal,
    });
    await waitForAbort(abortController.signal);
  } finally {
    process.off("SIGINT", stop);
    await preview?.close();
    markupPush?.close();
  }
}

/**
 * Layout entries for the preview: still.config's layouts when the entry is
 * the configured one (or omitted), otherwise siblings named by convention.
 * The project root is the config's directory, when there is a config.
 */
export async function resolveDevProject(
  entryPath: string | undefined,
  cwd: string,
  warn: (message: string) => void = () => undefined,
): Promise<{ layouts: Record<StillLayoutName, string>; projectRoot?: string }> {
  const siblings = (entry: string): Record<StillLayoutName, string> =>
    mapLayouts(parseStillConfig({ entry: resolve(cwd, entry) }).layouts, (path) =>
      resolve(cwd, path),
    );
  let config;
  try {
    config = await loadStillConfig(cwd);
  } catch (error) {
    // An explicit entry worked without a config before the preview; keep it so.
    if (entryPath === undefined) {
      throw error;
    }
    warn(`${formatError(error)}\n[still] Using the layouts next to the entry instead.`);
    return { layouts: siblings(entryPath) };
  }
  const projectRoot =
    config.configFile === undefined ? {} : { projectRoot: dirname(config.configFile) };
  const configured = mapLayouts(config.layouts, (path) => resolve(cwd, path));
  if (entryPath === undefined || resolve(entryPath) === configured.full) {
    return { layouts: configured, ...projectRoot };
  }
  return { layouts: siblings(entryPath), ...projectRoot };
}

function mapLayouts(
  layouts: Record<StillLayoutName, string>,
  map: (path: string) => string,
): Record<StillLayoutName, string> {
  return {
    full: map(layouts.full),
    "half-horizontal": map(layouts["half-horizontal"]),
    "half-vertical": map(layouts["half-vertical"]),
    quadrant: map(layouts.quadrant),
  };
}

async function runDevWatch(
  options: { entryPath: string; outputPath: string },
  cwd: string,
  io: CliIo,
): Promise<void> {
  const abortController = new AbortController();
  const stop = (): void => abortController.abort();
  let watcher: EntryWatchHandle | undefined;
  let markupPush: Awaited<ReturnType<typeof createTrmnlMarkupPush>> = undefined;
  process.once("SIGINT", stop);

  try {
    markupPush = await createTrmnlMarkupPush({
      cwd,
      log(message) {
        io.stdout.write(`${message}\n`);
      },
    });
    watcher = await watchEntry({
      entryPath: options.entryPath,
      outputPath: options.outputPath,
      cwd,
      signal: abortController.signal,
      onError(error) {
        io.stderr.write(`${formatError(error)}\n`);
      },
      onRender(rendered) {
        if (rendered.logs !== undefined) {
          io.stderr.write(`[still] Dashboard output:\n${rendered.logs}\n`);
        }
        io.stdout.write(
          `[still] Rendered Framework HTML in ${rendered.durationMs} ms\n`,
        );
        io.stdout.write(
          `[still] Output: ${displayPath(options.outputPath, cwd)}\n`,
        );
        markupPush?.push(dirname(options.outputPath));
      },
    });
    io.stdout.write(
      `[still] Watching ${displayPath(options.entryPath, cwd)}\n`,
    );
    io.stdout.write(
      "[still] In another terminal: cd examples/plugin && trmnlp serve\n",
    );
    io.stdout.write("[still] Then open http://localhost:4567\n");
    await waitForAbort(abortController.signal);
  } finally {
    process.off("SIGINT", stop);
    await watcher?.close();
    markupPush?.close();
  }
}

function waitForAbort(signal: AbortSignal): Promise<void> {
  if (signal.aborted) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    signal.addEventListener("abort", () => resolve(), { once: true });
  });
}

function displayPath(path: string, cwd: string): string {
  const displayed = relative(cwd, path);
  return displayed.length === 0 ? "." : displayed;
}
