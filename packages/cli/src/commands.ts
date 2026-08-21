import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { buildArtifact } from "./build.js";
import { formatError } from "./errors.js";
import type {
  BuildCommandOptions,
  CommandOptions,
  DevCommandOptions,
  RenderCommandOptions,
} from "./parseArgs.js";
import { renderEntry } from "./renderEntry.js";
import { createTrmnlMarkupPush } from "./trmnlMarkupPush.js";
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
): Promise<void> {
  if (options.command === "build") {
    await runBuildCommand(options, cwd, io);
    return;
  }
  if (options.command === "dev") {
    await runDevCommand(options, cwd, io);
    return;
  }
  if (options.command === "validate") {
    const result = await validateProject({ cwd });
    io.stdout.write(`[react-trmnl] Validated ${result.layouts.join(", ")}.\n`);
    return;
  }
  await runRenderCommand(options, cwd, io);
}

async function runBuildCommand(
  options: BuildCommandOptions,
  cwd: string,
  io: CliIo,
): Promise<void> {
  await buildArtifact({ outputPath: options.outputPath, cwd });
  io.stdout.write(
    `[react-trmnl] Wrote artifact to ${displayPath(options.outputPath, cwd)}\n`,
  );
  io.stdout.write(
    `[react-trmnl] Manifest: ${displayPath(join(options.outputPath, "manifest.json"), cwd)}\n`,
  );
}

async function runRenderCommand(
  options: RenderCommandOptions,
  cwd: string,
  io: CliIo,
): Promise<void> {
  const rendered = await renderEntry(options.entryPath, cwd);
  if (rendered.logs !== undefined) {
    io.stderr.write(`[react-trmnl] Dashboard output:\n${rendered.logs}\n`);
  }

  if (options.outputPath === undefined) {
    io.stdout.write(`${rendered.markup}\n`);
    return;
  }

  await mkdir(dirname(options.outputPath), { recursive: true });
  await writeFile(options.outputPath, `${rendered.markup}\n`, "utf8");
  io.stdout.write(
    `[react-trmnl] Rendered Framework HTML in ${rendered.durationMs} ms\n`,
  );
  io.stdout.write(`[react-trmnl] Output: ${displayPath(options.outputPath, cwd)}\n`);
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
          io.stderr.write(`[react-trmnl] Dashboard output:\n${rendered.logs}\n`);
        }
        io.stdout.write(
          `[react-trmnl] Rendered Framework HTML in ${rendered.durationMs} ms\n`,
        );
        io.stdout.write(
          `[react-trmnl] Output: ${displayPath(options.outputPath, cwd)}\n`,
        );
        markupPush?.push(dirname(options.outputPath));
      },
    });
    io.stdout.write(
      `[react-trmnl] Watching ${displayPath(options.entryPath, cwd)}\n`,
    );
    io.stdout.write(
      "[react-trmnl] In another terminal: cd examples/plugin && trmnlp serve\n",
    );
    io.stdout.write("[react-trmnl] Then open http://localhost:4567\n");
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
