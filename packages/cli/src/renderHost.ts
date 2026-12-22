import { fork, type ChildProcess } from "node:child_process";
import { realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { extname, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { CliError } from "./errors.js";
import { moduleHooksSupported, rootDirectoryUrl } from "./generationHooks.js";
import {
  assertEntryFile,
  errorDetail,
  findTsconfig,
  joinLogs,
  renderEntry,
  renderHint,
} from "./renderEntry.js";
import type { HostResponse, RenderedMarkup } from "./types.js";

const RENDER_TIMEOUT_MS = 30_000;
const STARTUP_TIMEOUT_MS = 30_000;
const DEFAULT_RECYCLE_AFTER = 200;

export interface RenderHostOptions {
  cwd: string;
  /** Modules under this directory are re-imported for every generation. */
  root: string;
  /** Let Still Cloud hooks show made-up data. See RenderEntryOptions. */
  samples?: boolean;
  timeoutMs?: number;
  /** Replace the worker after this many renders to bound module memory. */
  recycleAfter?: number;
  /** Worker output written while no render is running. */
  onLog?: (text: string) => void;
}

export interface HostRenderedMarkup extends RenderedMarkup {
  generation: number;
  /** Import time for the entry's module graph; 0 for one-shot renders. */
  importMs: number;
  /** Request to response, including queueing, IPC, import, and render. */
  wallMs: number;
}

export interface RenderHost {
  /**
   * Renders entryPath in the long-lived worker. Calls that share a generation
   * share one evaluation of the project's modules; omit it for a fresh one.
   */
  render(entryPath: string, generation?: number): Promise<HostRenderedMarkup>;
  nextGeneration(): number;
  /** Starts the worker ahead of the first render. */
  warm(): Promise<void>;
  close(): Promise<void>;
}

interface WorkerProcess {
  child: ChildProcess;
  ready: Promise<void>;
  renders: number;
  output: string;
  pending?: {
    id: number;
    settle(response: HostResponse | undefined, exit?: string): void;
  };
}

/**
 * Keeps one Node + tsx worker alive between renders. User code never runs in
 * the server process: a crash or exit rejects the render and the next render
 * starts a new worker, and a hung render is killed after timeoutMs.
 */
export function createRenderHost(options: RenderHostOptions): RenderHost {
  const cwd = options.cwd;
  const root = resolve(options.root);
  // Node resolves modules to real paths, so compare against the real root.
  const rootUrl = rootDirectoryUrl(realPath(root));
  const timeoutMs = options.timeoutMs ?? RENDER_TIMEOUT_MS;
  const samples = options.samples ?? false;
  const recycleAfter = options.recycleAfter ?? DEFAULT_RECYCLE_AFTER;
  const supported = moduleHooksSupported();
  let worker: WorkerProcess | undefined;
  let generation = 0;
  let nextId = 0;
  let queue: Promise<unknown> = Promise.resolve();
  let closed = false;

  return {
    render(entryPath, requestedGeneration) {
      const renderGeneration = requestedGeneration ?? nextGeneration();
      const run = queue.then(() =>
        supported
          ? renderInWorker(resolve(entryPath), renderGeneration)
          : renderOneShot(resolve(entryPath), renderGeneration),
      );
      queue = run.catch(() => undefined);
      return run;
    },
    nextGeneration,
    async warm() {
      if (supported && !closed) {
        await currentWorker().ready;
      }
    },
    async close() {
      closed = true;
      const current = worker;
      worker = undefined;
      if (current !== undefined) {
        await stopWorker(current);
      }
    },
  };

  function nextGeneration(): number {
    generation += 1;
    return generation;
  }

  async function renderOneShot(
    entryPath: string,
    renderGeneration: number,
  ): Promise<HostRenderedMarkup> {
    // Without module hooks a fresh process is the only way to see new code.
    const startedAt = performance.now();
    const rendered = await renderEntry(entryPath, cwd, { samples });
    return {
      ...rendered,
      generation: renderGeneration,
      importMs: 0,
      wallMs: Math.round(performance.now() - startedAt),
    };
  }

  async function renderInWorker(
    entryPath: string,
    renderGeneration: number,
  ): Promise<HostRenderedMarkup> {
    const startedAt = performance.now();
    await assertEntryFile(entryPath);
    if (closed) {
      throw new CliError("The renderer has been closed.");
    }
    const current = currentWorker();
    await current.ready;
    const entryLabel = relative(cwd, entryPath) || entryPath;

    const response = await new Promise<HostResponse | string>((settle) => {
      const id = ++nextId;
      const timeout = setTimeout(() => {
        current.pending = undefined;
        retire(current);
        settle("timeout");
      }, timeoutMs);
      current.output = "";
      current.pending = {
        id,
        settle(message, exit) {
          clearTimeout(timeout);
          current.pending = undefined;
          settle(message ?? exit ?? "exit");
        },
      };
      try {
        current.child.send({
          type: "render",
          id,
          entryPath,
          generation: renderGeneration,
          samples,
        });
      } catch (error) {
        current.pending.settle(
          undefined,
          `Could not reach the renderer: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    });

    const output = current.output;
    current.output = "";
    current.renders += 1;
    if (current.renders >= recycleAfter) {
      retire(current);
    }

    if (response === "timeout") {
      throw new CliError(
        `Rendering ${JSON.stringify(entryLabel)} timed out after ${formatSeconds(timeoutMs)}.`,
        {
          hint: "Check the dashboard module for unfinished data loading or an endless loop. The renderer was restarted.",
        },
      );
    }
    if (typeof response === "string") {
      const detail = joinLogs(output);
      throw new CliError(`Could not render ${JSON.stringify(entryLabel)}: ${response}`, {
        ...(detail === undefined ? {} : { detail }),
        hint: "The renderer stopped while rendering this module and restarts on the next render.",
      });
    }
    if (response.type === "error") {
      const detail = errorDetail(
        {
          type: "error",
          message: response.message,
          ...(response.stack === undefined ? {} : { stack: response.stack }),
        },
        output,
        "",
      );
      const hint = renderHint(response.message);
      throw new CliError(
        `Could not render ${JSON.stringify(entryLabel)}: ${response.message}`,
        {
          ...(detail === undefined ? {} : { detail }),
          ...(hint === undefined ? {} : { hint }),
        },
      );
    }
    if (response.type !== "success") {
      throw new CliError(`Could not render ${JSON.stringify(entryLabel)}.`);
    }
    const logs = joinLogs(output);
    return {
      ...(response.cloud === undefined ? {} : { cloud: response.cloud }),
      durationMs: response.durationMs,
      importMs: response.importMs,
      markup: response.markup,
      ...(response.screens === undefined ? {} : { screens: response.screens }),
      ...(response.warnings.length === 0 ? {} : { warnings: response.warnings }),
      generation: renderGeneration,
      wallMs: Math.round(performance.now() - startedAt),
      ...(logs === undefined ? {} : { logs }),
    };
  }

  function currentWorker(): WorkerProcess {
    worker ??= spawnWorker();
    return worker;
  }

  function retire(target: WorkerProcess): void {
    if (worker === target) {
      worker = undefined;
    }
    target.child?.kill("SIGKILL");
  }

  function spawnWorker(): WorkerProcess {
    const moduleExtension = extname(fileURLToPath(import.meta.url));
    const workerPath = fileURLToPath(
      new URL(`./render-host-worker${moduleExtension}`, import.meta.url),
    );
    const require = createRequire(import.meta.url);
    const tsxLoader = pathToFileURL(require.resolve("tsx")).href;
    let markReady!: () => void;
    let failReady!: (error: Error) => void;
    const ready = new Promise<void>((resolveReady, rejectReady) => {
      markReady = resolveReady;
      failReady = rejectReady;
    });
    // Callers await ready only when they render; avoid unhandled rejections.
    ready.catch(() => undefined);

    const startup = (async () => {
      const tsconfigPath =
        process.env.TSX_TSCONFIG_PATH ?? (await findTsconfig(root));
      return fork(workerPath, [rootUrl], {
        cwd,
        execArgv: ["--import", tsxLoader],
        env: {
          ...process.env,
          ...(tsconfigPath === undefined
            ? {}
            : { TSX_TSCONFIG_PATH: tsconfigPath }),
        },
        stdio: ["ignore", "pipe", "pipe", "ipc"],
      });
    })();

    const target: WorkerProcess = {
      child: undefined as unknown as ChildProcess,
      ready: startup.then(
        (child) => {
          target.child = child;
          attach(target, markReady, failReady);
          return ready;
        },
        (error: unknown) => {
          if (worker === target) {
            worker = undefined;
          }
          throw error;
        },
      ),
      renders: 0,
      output: "",
    };
    target.ready.catch(() => undefined);
    return target;
  }

  function attach(
    target: WorkerProcess,
    markReady: () => void,
    failReady: (error: Error) => void,
  ): void {
    const { child } = target;
    let isReady = false;
    let startupOutput = "";
    const startupTimeout = setTimeout(() => {
      failReady(
        new CliError(
          `The renderer did not start within ${formatSeconds(STARTUP_TIMEOUT_MS)}.`,
        ),
      );
      retire(target);
    }, STARTUP_TIMEOUT_MS);

    const collect = (chunk: string): void => {
      if (target.pending !== undefined) {
        target.output += chunk;
      } else if (!isReady) {
        startupOutput += chunk;
      } else {
        options.onLog?.(chunk);
      }
    };
    child.stdout?.setEncoding("utf8").on("data", collect);
    child.stderr?.setEncoding("utf8").on("data", collect);
    child.on("message", (message: unknown) => {
      if (!isHostResponse(message)) {
        return;
      }
      if (message.type === "ready") {
        isReady = true;
        clearTimeout(startupTimeout);
        markReady();
        return;
      }
      if (target.pending?.id === message.id) {
        target.pending.settle(message);
      }
    });
    child.on("error", (error) => {
      clearTimeout(startupTimeout);
      if (worker === target) {
        worker = undefined;
      }
      failReady(
        new CliError("Could not start the renderer.", {
          cause: error,
          detail: error.message,
        }),
      );
      target.pending?.settle(undefined, `Renderer failed: ${error.message}.`);
    });
    child.on("exit", (code, signal) => {
      clearTimeout(startupTimeout);
      if (worker === target) {
        worker = undefined;
      }
      const description = `Renderer exited ${signal === null ? `with code ${String(code)}` : `after ${signal}`}.`;
      if (!isReady) {
        const detail = joinLogs(startupOutput);
        failReady(
          new CliError(`Could not start the renderer. ${description}`, {
            ...(detail === undefined ? {} : { detail }),
          }),
        );
      }
      target.pending?.settle(undefined, description);
    });
  }

  async function stopWorker(target: WorkerProcess): Promise<void> {
    try {
      await target.ready;
    } catch {
      return;
    }
    const { child } = target;
    if (child.exitCode !== null || child.signalCode !== null) {
      return;
    }
    await new Promise<void>((resolveExit) => {
      child.once("exit", () => resolveExit());
      child.kill("SIGKILL");
    });
  }
}

function realPath(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    return path;
  }
}

function isHostResponse(value: unknown): value is HostResponse {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    (value.type === "ready" ||
      ((value.type === "success" || value.type === "error") && "id" in value))
  );
}

function formatSeconds(milliseconds: number): string {
  const seconds = milliseconds / 1000;
  return `${seconds} second${seconds === 1 ? "" : "s"}`;
}
