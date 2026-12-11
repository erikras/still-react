import { watch, type FSWatcher } from "node:fs";
import { readdir, stat } from "node:fs/promises";
import { basename, extname, join, relative, resolve } from "node:path";
import { CliError } from "./errors.js";

const SOURCE_EXTENSIONS = new Set([".js", ".jsx", ".ts", ".tsx"]);
const IGNORED_DIRECTORIES = new Set([".git", "coverage", "dist", "node_modules"]);
const DEFAULT_DEBOUNCE_MS = 75;
const DIRECTORY_POLL_INTERVAL_MS = 250;
type WatchListener = (
  eventType: "change" | "rename",
  filename: string | null,
) => void;

export interface SourceChange {
  /** Absolute paths the watcher named; unnamed events add nothing. */
  paths: readonly string[];
  /** Wall-clock time of the first event in this batch. */
  firstEventAt: number;
}

export interface WatchSourcesOptions {
  entryPath: string;
  directory: string;
  ignoredPaths?: readonly string[];
  signal?: AbortSignal;
  debounceMs?: number;
  /**
   * Runs once at startup with no change, then once per debounced batch. Runs
   * never overlap; changes during a run queue one trailing run. The signal
   * aborts when the watcher closes.
   */
  run(change: SourceChange | undefined, signal: AbortSignal): Promise<void>;
  onError?: (error: unknown) => void;
}

export interface SourceWatchHandle {
  /**
   * Runs again with no change, unless a run is active or a batch is waiting:
   * that run renders the latest sources anyway.
   */
  rerun(): void;
  close(): Promise<void>;
}

export async function watchSources(
  options: WatchSourcesOptions,
): Promise<SourceWatchHandle> {
  const entryPath = resolve(options.entryPath);
  const directory = resolve(options.directory);
  const ignoredPaths = new Set(
    (options.ignoredPaths ?? []).map((path) => resolve(path)),
  );
  const debounceMs = options.debounceMs ?? DEFAULT_DEBOUNCE_MS;
  const abortController = new AbortController();
  const watchers: FSWatcher[] = [];
  let activeRun: Promise<void> | undefined;
  let closePromise: Promise<void> | undefined;
  let debounceTimer: NodeJS.Timeout | undefined;
  let pollTimer: NodeJS.Timeout | undefined;
  let polling = false;
  let pollingStarted = false;
  let pollingSnapshot = new Map<string, string>();
  let pending: { paths: Set<string>; firstEventAt: number } | undefined;
  let rerunRequested = false;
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

  const handle: SourceWatchHandle = { rerun, close };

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
    await beginRun(false);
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
        () => scheduleRun([entryPath]),
        () => entryWatcher.close(),
      );
      return entryWatcher;
    } catch {
      return undefined;
    }
  }

  function createDirectoryWatcher(): FSWatcher | undefined {
    const listener: WatchListener = (_eventType, filename) => {
      const changedPath = watchedSource(filename);
      if (changedPath !== undefined) {
        scheduleRun([changedPath]);
      }
    };
    try {
      let recursiveWatcher: FSWatcher;
      recursiveWatcher = createWatcher(directory, true, listener, () => {
        if (closed) {
          return;
        }
        recursiveWatcher.close();
        startPollingDirectory();
      });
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
        const changedPaths = snapshotChanges(pollingSnapshot, snapshot);
        if (changedPaths.length > 0) {
          scheduleRun(changedPaths);
        }
        pollingSnapshot = snapshot;
        pollTimer = setInterval(() => {
          void pollDirectory();
        }, DIRECTORY_POLL_INTERVAL_MS);
      })
      .catch((error: unknown) => {
        if (!closed) {
          options.onError?.(watchError(directory, error));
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
      const changedPaths = snapshotChanges(pollingSnapshot, nextSnapshot);
      if (changedPaths.length > 0) {
        scheduleRun(changedPaths);
      }
      pollingSnapshot = nextSnapshot;
    } catch (error) {
      if (pollTimer !== undefined) {
        clearInterval(pollTimer);
        pollTimer = undefined;
      }
      if (!closed) {
        options.onError?.(watchError(directory, error));
      }
    } finally {
      polling = false;
    }
  }

  async function sourceSnapshot(): Promise<Map<string, string>> {
    const snapshot = new Map<string, string>();
    await visit(directory);
    return snapshot;

    async function visit(current: string): Promise<void> {
      for (const entry of await readdir(current, { withFileTypes: true })) {
        const path = join(current, entry.name);
        if (entry.isDirectory()) {
          if (!IGNORED_DIRECTORIES.has(entry.name)) {
            await visit(path);
          }
          continue;
        }
        if (
          !entry.isFile() ||
          ignoredPaths.has(path) ||
          isEditorTemporaryFile(entry.name) ||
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

  function watchedSource(filename: string | null): string | undefined {
    if (filename === null) {
      return undefined;
    }
    const changedPath = resolve(directory, filename.toString());
    if (ignoredPaths.has(changedPath)) {
      return undefined;
    }
    const relativePath = relative(directory, changedPath);
    if (
      relativePath.startsWith("..") ||
      relativePath.split(/[\\/]/u).some((part) => IGNORED_DIRECTORIES.has(part)) ||
      isEditorTemporaryFile(basename(changedPath))
    ) {
      return undefined;
    }
    return SOURCE_EXTENSIONS.has(extname(changedPath).toLowerCase())
      ? changedPath
      : undefined;
  }

  function scheduleRun(paths: readonly string[]): void {
    if (closed) {
      return;
    }
    pending ??= { paths: new Set(), firstEventAt: Date.now() };
    for (const path of paths) {
      pending.paths.add(path);
    }
    if (debounceTimer !== undefined) {
      clearTimeout(debounceTimer);
    }
    debounceTimer = setTimeout(() => {
      debounceTimer = undefined;
      void beginRun(true);
    }, debounceMs);
  }

  function beginRun(reportError: boolean): Promise<void> {
    if (activeRun !== undefined) {
      rerunRequested = true;
      return activeRun;
    }

    const batch = pending;
    pending = undefined;
    const change: SourceChange | undefined =
      batch === undefined
        ? undefined
        : { paths: [...batch.paths], firstEventAt: batch.firstEventAt };
    const run = options
      .run(change, abortController.signal)
      .catch((error: unknown) => {
        if (!reportError) {
          throw error;
        }
        options.onError?.(error);
      })
      .finally(() => {
        activeRun = undefined;
        if (rerunRequested && !closed) {
          rerunRequested = false;
          scheduleRun([]);
        }
      });
    activeRun = run;
    return run;
  }

  function rerun(): void {
    if (closed || activeRun !== undefined || debounceTimer !== undefined) {
      return;
    }
    void beginRun(true);
  }

  function close(): Promise<void> {
    if (closePromise !== undefined) {
      return closePromise;
    }
    closePromise = (async () => {
      closed = true;
      rerunRequested = false;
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
        await activeRun;
      } catch {
        // Run errors are surfaced by the initial call or onError callback.
      }
    })();
    return closePromise;
  }
}

function snapshotChanges(
  previous: ReadonlyMap<string, string>,
  next: ReadonlyMap<string, string>,
): string[] {
  const changed = new Set<string>();
  for (const [path, signature] of next) {
    if (previous.get(path) !== signature) {
      changed.add(path);
    }
  }
  for (const path of previous.keys()) {
    if (!next.has(path)) {
      changed.add(path);
    }
  }
  return [...changed];
}

/**
 * Hidden files are editor and tool scratch files, such as the ".!123!data.ts"
 * that BSD sed -i writes or Emacs' ".#data.ts" lock, never dashboard sources.
 */
function isEditorTemporaryFile(name: string): boolean {
  return name.startsWith(".");
}

export function hasErrorCode(error: unknown, code: string): boolean {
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
    hint: "Restart still dev after checking the watched path.",
  });
}
