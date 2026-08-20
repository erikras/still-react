import { relative } from "node:path";
import { formatError } from "./errors.js";
import { writeDebugArtifacts, writeOutput } from "./artifacts.js";
import type {
  CommandOptions,
  RenderCommandOptions,
  ServerCommandOptions,
} from "./parseArgs.js";
import { PreviewServer } from "./previewServer.js";
import { renderEntry } from "./renderEntry.js";
import type { RenderedFrame } from "./types.js";
import { watchDashboard } from "./watch.js";

export interface CliIo {
  stdout: Pick<NodeJS.WriteStream, "write">;
  stderr: Pick<NodeJS.WriteStream, "write">;
}

export async function runCommand(
  options: CommandOptions,
  cwd: string,
  io: CliIo,
): Promise<void> {
  switch (options.command) {
    case "render":
      await runRender(options, cwd, io);
      return;
    case "dev":
      await runDev(options, cwd, io);
      return;
    case "serve":
      await runServe(options, cwd, io);
  }
}

async function runRender(
  options: RenderCommandOptions,
  cwd: string,
  io: CliIo,
): Promise<void> {
  const frame = await renderEntry(options.entryPath, options.renderOptions, cwd);
  await Promise.all([
    writeOutput(options.outputPath, options.format, frame),
    writeDebugArtifacts(options.artifactsDir, frame),
  ]);
  writeDashboardLogs(frame, io);
  io.stdout.write(
    `[react-trmnl] Rendered ${frame.layout.layout.width}×${frame.layout.layout.height} ${options.format.toUpperCase()} in ${frame.durationMs} ms\n`,
  );
  io.stdout.write(`[react-trmnl] Output: ${displayPath(options.outputPath, cwd)}\n`);
  if (options.artifactsDir !== false) {
    io.stdout.write(
      `[react-trmnl] Debug artifacts: ${displayPath(options.artifactsDir, cwd)}/\n`,
    );
  }
}

async function runServe(
  options: ServerCommandOptions,
  cwd: string,
  io: CliIo,
): Promise<void> {
  const refreshIntervalSeconds = options.refreshIntervalSeconds ?? 900;
  const frame = await renderEntry(options.entryPath, options.renderOptions, cwd);
  await writeDebugArtifacts(options.artifactsDir, frame);
  writeDashboardLogs(frame, io);

  const server = new PreviewServer(options.entryPath, {
    retryAfterSeconds: refreshIntervalSeconds,
  });
  server.setFrame(frame);
  const port = await server.listen(options.host, options.port);
  printServerReady(options.host, port, io);
  io.stdout.write(
    `[react-trmnl] Refresh: every ${refreshIntervalSeconds} seconds\n`,
  );

  let stopped = false;
  let refreshTimer: NodeJS.Timeout | undefined;
  let refreshPromise: Promise<void> | undefined;
  const scheduleRefresh = (): void => {
    refreshTimer = setTimeout(() => {
      refreshPromise = refreshFrame();
    }, refreshIntervalSeconds * 1_000);
  };
  const refreshFrame = async (): Promise<void> => {
    if (stopped) {
      return;
    }
    server.markRendering();
    try {
      const nextFrame = await renderEntry(
        options.entryPath,
        options.renderOptions,
        cwd,
      );
      await writeDebugArtifacts(options.artifactsDir, nextFrame);
      if (!stopped) {
        server.setFrame(nextFrame);
        writeDashboardLogs(nextFrame, io);
        io.stdout.write(
          `[react-trmnl] Refreshed ${nextFrame.layout.layout.width}×${nextFrame.layout.layout.height} in ${nextFrame.durationMs} ms\n`,
        );
      }
    } catch (error) {
      const message = formatError(error);
      server.setError(message);
      io.stderr.write(`${message}\n`);
    } finally {
      refreshPromise = undefined;
      if (!stopped) {
        scheduleRefresh();
      }
    }
  };

  scheduleRefresh();
  await waitForShutdown(async () => {
    stopped = true;
    clearTimeout(refreshTimer);
    await refreshPromise;
    await server.close();
  });
}

async function runDev(
  options: ServerCommandOptions,
  cwd: string,
  io: CliIo,
): Promise<void> {
  const server = new PreviewServer(options.entryPath);
  const port = await server.listen(options.host, options.port);
  printServerReady(options.host, port, io);

  let debounce: NodeJS.Timeout | undefined;
  let buildRunning = false;
  let pendingReason: string | undefined;
  let stopped = false;

  const rebuild = async (reason: string): Promise<void> => {
    if (buildRunning) {
      pendingReason = reason;
      return;
    }
    buildRunning = true;
    let currentReason: string | undefined = reason;
    while (currentReason !== undefined && !stopped) {
      pendingReason = undefined;
      server.markRendering();
      if (currentReason !== "initial render") {
        io.stdout.write(`[react-trmnl] Change detected: ${currentReason}\n`);
      }
      try {
        const frame = await renderEntry(
          options.entryPath,
          options.renderOptions,
          cwd,
        );
        await writeDebugArtifacts(options.artifactsDir, frame);
        server.setFrame(frame);
        writeDashboardLogs(frame, io);
        io.stdout.write(
          `[react-trmnl] Rendered ${frame.layout.layout.width}×${frame.layout.layout.height} in ${frame.durationMs} ms\n`,
        );
      } catch (error) {
        const message = formatError(error);
        server.setError(message);
        io.stderr.write(`${message}\n`);
      }
      currentReason = pendingReason;
    }
    buildRunning = false;
  };

  let watcher: ReturnType<typeof watchDashboard> | undefined;
  try {
    watcher = watchDashboard(
      options.entryPath,
      cwd,
      options.artifactsDir,
      (changedPath) => {
        clearTimeout(debounce);
        debounce = setTimeout(() => {
          void rebuild(displayPath(changedPath, cwd));
        }, 75);
      },
      (error) => {
        const message = `[react-trmnl] File watcher failed: ${error.message}`;
        server.setError(message);
        io.stderr.write(`${message}\n`);
      },
    );
    io.stdout.write(`[react-trmnl] Watching ${displayPath(watcher.root, cwd)}\n`);
    await rebuild("initial render");
    await waitForShutdown(async () => {
      stopped = true;
      clearTimeout(debounce);
      await watcher?.close();
      await server.close();
    });
  } catch (error) {
    stopped = true;
    clearTimeout(debounce);
    await watcher?.close();
    await server.close();
    throw error;
  }
}

function printServerReady(host: string, port: number, io: CliIo): void {
  const browserHost = host === "0.0.0.0" || host === "::" ? "localhost" : host;
  const formattedHost = browserHost.includes(":") ? `[${browserHost}]` : browserHost;
  const baseUrl = `http://${formattedHost}:${port}`;
  io.stdout.write(`[react-trmnl] Preview: ${baseUrl}/\n`);
  io.stdout.write(`[react-trmnl] Raw PNG: ${baseUrl}/screen.png\n`);
  io.stdout.write(`[react-trmnl] Raw SVG: ${baseUrl}/screen.svg\n`);
}

function writeDashboardLogs(frame: RenderedFrame, io: CliIo): void {
  if (frame.logs !== undefined) {
    io.stdout.write(`[react-trmnl] Dashboard output:\n${frame.logs}\n`);
  }
}

function displayPath(path: string, cwd: string): string {
  const displayed = relative(cwd, path);
  return displayed.length === 0 ? "." : displayed;
}

async function waitForShutdown(cleanup: () => Promise<void>): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    let closing = false;
    const close = () => {
      if (closing) {
        return;
      }
      closing = true;
      process.off("SIGINT", close);
      process.off("SIGTERM", close);
      cleanup().then(resolve, reject);
    };
    process.on("SIGINT", close);
    process.on("SIGTERM", close);
  });
}
