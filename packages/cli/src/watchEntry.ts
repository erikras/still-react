import { watch, type FSWatcher } from "node:fs";
import { access, mkdir, readdir, stat, writeFile } from "node:fs/promises";
import { basename, dirname, extname, join, relative, resolve } from "node:path";
import { CliError } from "./errors.js";
import { renderEntry } from "./renderEntry.js";
import type { RenderedMarkup } from "./types.js";

const SOURCE_EXTENSIONS = new Set([".js", ".jsx", ".ts", ".tsx"]);
const IGNORED_DIRECTORIES = new Set([".git", "dist", "node_modules"]);
const DEFAULT_DEBOUNCE_MS = 75;
const DIRECTORY_POLL_INTERVAL_MS = 250;
const DASHBOARD_ENTRY = "Dashboard.tsx";
const MASHUP_TARGETS = [
  ["HalfHorizontal.tsx", "half_horizontal.liquid"],
  ["HalfVertical.tsx", "half_vertical.liquid"],
  ["Quadrant.tsx", "quadrant.liquid"],
] as const;
type WatchListener = (
  eventType: "change" | "rename",
  filename: string | null,
) => void;

export interface WatchEntryOptions {
  entryPath: string;
  outputPath: string;
  cwd?: string;
  signal?: AbortSignal;
  debounceMs?: number;
  onError?: (error: unknown) => void;
  onRender?: (rendered: RenderedMarkup) => void;
}

export interface EntryWatchHandle {
  close(): Promise<void>;
}

export async function watchEntry(
  options: WatchEntryOptions,
): Promise<EntryWatchHandle> {
  const cwd = options.cwd ?? process.cwd();
  const entryPath = resolve(options.entryPath);
  const entryDirectory = dirname(entryPath);
  const outputPath = resolve(options.outputPath);
  const debounceMs = options.debounceMs ?? DEFAULT_DEBOUNCE_MS;
  const abortController = new AbortController();
  const watchers: FSWatcher[] = [];
  let activeRender: Promise<void> | undefined;
  let closePromise: Promise<void> | undefined;
  let debounceTimer: NodeJS.Timeout | undefined;
  let pollTimer: NodeJS.Timeout | undefined;
  let polling = false;
  let pollingStarted = false;
  let pollingSnapshot = new Map<string, string>();
  let rerenderRequested = false;
  let closed = false;

  const closeOnAbort = (): void => {
    void close();
  };
  if (options.signal?.aborted === true) {
    abortController.abort();
    closed = true;
  } else {
    options.signal?.addEventListener("abort", closeOnAbort, { once: true });
  }

  const handle: EntryWatchHandle = { close };

  try {
    if (closed) {
      return handle;
    }
    try {
      pollingSnapshot = await sourceSnapshot();
    } catch {
      // A successful filesystem watcher does not need the polling baseline.
    }
    if (closed) {
      return handle;
    }
    const entryWatcher = createEntryWatcher();
    if (entryWatcher !== undefined) {
      watchers.push(entryWatcher);
    }
    const directoryWatcher = createDirectoryWatcher();
    if (directoryWatcher !== undefined) {
      watchers.push(directoryWatcher);
    }
    await beginRender(false);
    return handle;
  } catch (error) {
    await close();
    throw error;
  }

  function createEntryWatcher(): FSWatcher | undefined {
    try {
      let entryWatcher: FSWatcher;
      entryWatcher = createWatcher(
        entryPath,
        false,
        () => scheduleRender(),
        () => entryWatcher.close(),
      );
      return entryWatcher;
    } catch {
      return undefined;
    }
  }

  function createDirectoryWatcher(): FSWatcher | undefined {
    const listener: WatchListener = (_eventType, filename) => {
      if (isWatchedSource(filename)) {
        scheduleRender();
      }
    };
    try {
      let recursiveWatcher: FSWatcher;
      recursiveWatcher = createWatcher(
        entryDirectory,
        true,
        listener,
        () => {
          if (closed) {
            return;
          }
          recursiveWatcher.close();
          startPollingDirectory();
        },
      );
      return recursiveWatcher;
    } catch {
      startPollingDirectory();
      return undefined;
    }
  }

  function startPollingDirectory(): void {
    if (pollingStarted || closed) {
      return;
    }
    pollingStarted = true;
    void sourceSnapshot()
      .then((snapshot) => {
        if (closed) {
          return;
        }
        if (snapshotsDiffer(pollingSnapshot, snapshot)) {
          scheduleRender();
        }
        pollingSnapshot = snapshot;
        pollTimer = setInterval(() => {
          void pollDirectory();
        }, DIRECTORY_POLL_INTERVAL_MS);
      })
      .catch((error: unknown) => {
        if (!closed) {
          options.onError?.(watchError(entryDirectory, error));
        }
      });
  }

  async function pollDirectory(): Promise<void> {
    if (polling || closed) {
      return;
    }
    polling = true;
    try {
      const nextSnapshot = await sourceSnapshot();
      if (snapshotsDiffer(pollingSnapshot, nextSnapshot)) {
        scheduleRender();
      }
      pollingSnapshot = nextSnapshot;
    } catch (error) {
      if (pollTimer !== undefined) {
        clearInterval(pollTimer);
        pollTimer = undefined;
      }
      if (!closed) {
        options.onError?.(watchError(entryDirectory, error));
      }
    } finally {
      polling = false;
    }
  }

  async function sourceSnapshot(): Promise<Map<string, string>> {
    const snapshot = new Map<string, string>();
    await visit(entryDirectory);
    return snapshot;

    async function visit(directory: string): Promise<void> {
      for (const entry of await readdir(directory, { withFileTypes: true })) {
        const path = join(directory, entry.name);
        if (entry.isDirectory()) {
          if (!IGNORED_DIRECTORIES.has(entry.name)) {
            await visit(path);
          }
          continue;
        }
        if (
          !entry.isFile() ||
          path === outputPath ||
          !SOURCE_EXTENSIONS.has(extname(path).toLowerCase())
        ) {
          continue;
        }
        try {
          const fileStat = await stat(path);
          snapshot.set(
            path,
            `${fileStat.mtimeMs}:${fileStat.ctimeMs}:${fileStat.size}`,
          );
        } catch (error) {
          if (!hasErrorCode(error, "ENOENT")) {
            throw error;
          }
        }
      }
    }
  }

  function snapshotsDiffer(
    previous: ReadonlyMap<string, string>,
    next: ReadonlyMap<string, string>,
  ): boolean {
    if (previous.size !== next.size) {
      return true;
    }
    for (const [path, signature] of previous) {
      if (next.get(path) !== signature) {
        return true;
      }
    }
    return false;
  }

  function hasErrorCode(error: unknown, code: string): boolean {
    return (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === code
    );
  }

  function watchError(path: string, error: unknown): CliError {
    return new CliError(`Could not continue watching ${JSON.stringify(path)}.`, {
      cause: error,
      detail: error instanceof Error ? error.message : String(error),
      hint: "Restart react-trmnl dev after checking the watched path.",
    });
  }

  function createWatcher(
    path: string,
    recursive: boolean,
    listener: WatchListener,
    onError: (error: Error) => void,
  ): FSWatcher {
    const watcher = watch(
      path,
      { encoding: "utf8", recursive, signal: abortController.signal },
      listener,
    );
    watcher.on("error", onError);
    return watcher;
  }

  function isWatchedSource(filename: string | null): boolean {
    if (filename === null) {
      return false;
    }
    const changedPath = resolve(entryDirectory, filename.toString());
    if (changedPath === outputPath) {
      return false;
    }
    const relativePath = relative(entryDirectory, changedPath);
    if (
      relativePath.startsWith("..") ||
      relativePath.split(/[\\/]/u).some((part) => IGNORED_DIRECTORIES.has(part))
    ) {
      return false;
    }
    return SOURCE_EXTENSIONS.has(extname(changedPath).toLowerCase());
  }

  function scheduleRender(): void {
    if (closed) {
      return;
    }
    if (debounceTimer !== undefined) {
      clearTimeout(debounceTimer);
    }
    debounceTimer = setTimeout(() => {
      debounceTimer = undefined;
      void beginRender(true);
    }, debounceMs);
  }

  function beginRender(reportError: boolean): Promise<void> {
    if (activeRender !== undefined) {
      rerenderRequested = true;
      return activeRender;
    }

    const render = renderAndWrite()
      .catch((error: unknown) => {
        if (!reportError) {
          throw error;
        }
        options.onError?.(error);
      })
      .finally(() => {
        activeRender = undefined;
        if (rerenderRequested && !closed) {
          rerenderRequested = false;
          scheduleRender();
        }
      });
    activeRender = render;
    return render;
  }

  async function renderAndWrite(): Promise<void> {
    const targets = await renderTargets();
    const renders = await Promise.all(
      targets.map(async (target) => ({
        ...target,
        rendered: await renderEntry(target.entryPath, cwd),
      })),
    );
    if (closed) {
      return;
    }
    await mkdir(dirname(outputPath), { recursive: true });
    await Promise.all(
      renders.map(({ outputPath: targetOutputPath, rendered }) =>
        writeFile(targetOutputPath, `${rendered.markup}\n`, "utf8"),
      ),
    );
    options.onRender?.(renders[0]!.rendered);
  }

  async function renderTargets(): Promise<
    { entryPath: string; outputPath: string }[]
  > {
    const targets = [{ entryPath, outputPath }];
    if (basename(entryPath) !== DASHBOARD_ENTRY) {
      return targets;
    }

    const mashupTargets = await Promise.all(
      MASHUP_TARGETS.map(async ([entryBasename, outputBasename]) => {
        const siblingEntryPath = join(entryDirectory, entryBasename);
        try {
          await access(siblingEntryPath);
          return [
            {
              entryPath: siblingEntryPath,
              outputPath: join(dirname(outputPath), outputBasename),
            },
          ];
        } catch (error) {
          if (!hasErrorCode(error, "ENOENT")) {
            throw error;
          }
          return [];
        }
      }),
    );
    return [...targets, ...mashupTargets.flat()];
  }

  function close(): Promise<void> {
    if (closePromise !== undefined) {
      return closePromise;
    }
    closePromise = (async () => {
      closed = true;
      rerenderRequested = false;
      if (debounceTimer !== undefined) {
        clearTimeout(debounceTimer);
        debounceTimer = undefined;
      }
      if (pollTimer !== undefined) {
        clearInterval(pollTimer);
        pollTimer = undefined;
      }
      options.signal?.removeEventListener("abort", closeOnAbort);
      for (const watcher of watchers) {
        watcher.close();
      }
      abortController.abort();
      try {
        await activeRender;
      } catch {
        // Rendering errors are surfaced by the initial call or onError callback.
      }
    })();
    return closePromise;
  }
}
