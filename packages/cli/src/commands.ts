import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { createTrmnlMarkupPush } from "@still-react/trmnl";
import { buildArtifact } from "./build.js";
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
  const rendered = await renderEntry(options.entryPath, cwd);
  if (rendered.logs !== undefined) {
    io.stderr.write(`[still] Dashboard output:\n${rendered.logs}\n`);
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
