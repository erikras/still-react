import { access, stat } from "node:fs/promises";
import { fork } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, extname, join, parse, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { CliError } from "./errors.js";
import type { RenderedMarkup, WorkerRequest, WorkerResponse } from "./types.js";

const ENTRY_EXTENSIONS = new Set([
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".ts",
  ".tsx",
  ".mts",
  ".cts",
]);
const RENDER_TIMEOUT_MS = 30_000;

export interface RenderEntryOptions {
  /**
   * Let Still Cloud hooks show made-up data when there is no real data. Off
   * unless asked for: samples must not end up on a device.
   */
  samples?: boolean;
}

export async function renderEntry(
  entryPath: string,
  cwd = process.cwd(),
  options: RenderEntryOptions = {},
): Promise<RenderedMarkup> {
  await assertEntryFile(entryPath);
  const entryLabel = relative(cwd, entryPath) || entryPath;
  const request: WorkerRequest = { entryPath, samples: options.samples ?? false };
  const moduleExtension = extname(fileURLToPath(import.meta.url));
  const workerPath = fileURLToPath(
    new URL(`./render-worker${moduleExtension}`, import.meta.url),
  );
  const require = createRequire(import.meta.url);
  const tsxLoader = pathToFileURL(require.resolve("tsx")).href;
  const tsconfigPath =
    process.env.TSX_TSCONFIG_PATH ??
    (await findTsconfig(dirname(entryPath)));

  return new Promise((resolve, reject) => {
    const child = fork(workerPath, [JSON.stringify(request)], {
      cwd,
      execArgv: ["--import", tsxLoader],
      env: {
        ...process.env,
        ...(tsconfigPath === undefined ? {} : { TSX_TSCONFIG_PATH: tsconfigPath }),
      },
      stdio: ["ignore", "pipe", "pipe", "ipc"],
    });
    let response: WorkerResponse | undefined;
    let stdout = "";
    let stderr = "";
    let settled = false;
    const timeout = setTimeout(() => {
      child.kill("SIGKILL");
      finish(
        new CliError(`Rendering ${JSON.stringify(entryLabel)} timed out after 30 seconds.`, {
          hint: "Check the dashboard module for unfinished data loading or open handles.",
        }),
      );
    }, RENDER_TIMEOUT_MS);

    child.stdout?.setEncoding("utf8").on("data", (chunk: string) => {
      stdout += chunk;
    });
    child.stderr?.setEncoding("utf8").on("data", (chunk: string) => {
      stderr += chunk;
    });
    child.on("message", (message: unknown) => {
      if (isWorkerResponse(message)) {
        response = message;
      }
    });
    child.on("error", (error) => {
      finish(
        new CliError(`Could not start the renderer for ${JSON.stringify(entryLabel)}.`, {
          cause: error,
          detail: error.message,
        }),
      );
    });
    child.on("exit", (code, signal) => {
      if (response?.type === "success" && code === 0) {
        finish(undefined, {
          ...(response.cloud === undefined ? {} : { cloud: response.cloud }),
          durationMs: response.durationMs,
          ...(joinLogs(stdout, stderr) === undefined
            ? {}
            : { logs: joinLogs(stdout, stderr) }),
          markup: response.markup,
          ...(response.screens === undefined ? {} : { screens: response.screens }),
          ...(response.warnings === undefined ? {} : { warnings: response.warnings }),
        });
        return;
      }

      const workerMessage =
        response?.type === "error"
          ? response.message
          : `Renderer exited ${signal === null ? `with code ${String(code)}` : `after ${signal}`}.`;
      const detail = errorDetail(response, stdout, stderr);
      finish(
        new CliError(
          `Could not render ${JSON.stringify(entryLabel)}: ${workerMessage}`,
          {
            ...(detail === undefined ? {} : { detail }),
            hint: renderHint(workerMessage),
          },
        ),
      );
    });

    function finish(error?: Error, frame?: RenderedMarkup): void {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timeout);
      if (error !== undefined) {
        reject(error);
      } else if (frame !== undefined) {
        resolve(frame);
      }
    }
  });
}

export async function findTsconfig(startDirectory: string): Promise<string | undefined> {
  let directory = startDirectory;
  while (true) {
    const candidate = join(directory, "tsconfig.json");
    try {
      await access(candidate);
      return candidate;
    } catch {
      const parent = dirname(directory);
      if (parent === directory || directory === parse(directory).root) {
        return undefined;
      }
      directory = parent;
    }
  }
}

export async function assertEntryFile(entryPath: string): Promise<void> {
  let entryStat;
  try {
    entryStat = await stat(entryPath);
  } catch (error) {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? error.code
        : undefined;
    if (code === "ENOENT") {
      throw new CliError(`Dashboard entry does not exist: ${entryPath}`, {
        hint: "Pass the path to a .tsx, .ts, .jsx, or .js module.",
      });
    }
    throw error;
  }
  if (!entryStat.isFile()) {
    throw new CliError(`Dashboard entry is not a file: ${entryPath}`);
  }
  if (!ENTRY_EXTENSIONS.has(extname(entryPath).toLowerCase())) {
    throw new CliError(`Dashboard entry has an unsupported extension: ${entryPath}`, {
      hint: "Use a .tsx, .ts, .jsx, or .js module.",
    });
  }
}

function isWorkerResponse(value: unknown): value is WorkerResponse {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    (value.type === "success" || value.type === "error")
  );
}

export function errorDetail(
  response: WorkerResponse | undefined,
  stdout: string,
  stderr: string,
): string | undefined {
  const stack = response?.type === "error" ? response.stack : undefined;
  const withoutDuplicateMessage =
    stack === undefined ? undefined : stack.split("\n").slice(1).join("\n").trim();
  return joinLogs(withoutDuplicateMessage, stderr, stdout);
}

export function joinLogs(...values: Array<string | undefined>): string | undefined {
  const joined = values
    .filter((value): value is string => value !== undefined)
    .map((value) => value.trim())
    .filter(Boolean)
    .join("\n");
  return joined.length === 0 ? undefined : joined;
}

export function renderHint(message: string): string | undefined {
  if (message.includes("default export") || message.includes("default-export")) {
    return "Add `export default function Dashboard() { ... }` to the entry module.";
  }
  if (message.includes("Cannot find module") || message.includes("ERR_MODULE_NOT_FOUND")) {
    return "Check the failing import path and install the dashboard's dependencies.";
  }
  if (message.includes("Still Cloud provider is missing")) {
    return "Still Cloud supplies this data when it renders the dashboard. To preview it here, use @still-react/cloud 0.5.0 or later. Files for a device never get sample data, so --output and still build also need STILL_PREVIEW_KEY.";
  }
  if (message.includes("exactly one top-level <Screen>")) {
    return "Return one <Screen> from the dashboard component.";
  }
  return undefined;
}
