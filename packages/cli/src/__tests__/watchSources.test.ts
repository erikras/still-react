import type { Dirent, FSWatcher } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { watchSources, type SourceChange } from "../watchSources.js";

const mocks = vi.hoisted(() => ({
  watch: vi.fn(),
  readdir: vi.fn(),
  stat: vi.fn(),
}));

vi.mock("node:fs", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:fs")>()),
  watch: mocks.watch,
}));
vi.mock("node:fs/promises", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:fs/promises")>()),
  readdir: mocks.readdir,
  stat: mocks.stat,
}));

type WatchListener = (
  eventType: "change" | "rename",
  filename: string | null,
) => void;

let listeners: WatchListener[];
let errorListeners: Array<(error: Error) => void>;

beforeEach(() => {
  vi.useFakeTimers({ now: 1_000 });
  vi.resetAllMocks();
  listeners = [];
  errorListeners = [];
  mocks.watch.mockImplementation(
    (_path: string, _options: unknown, listener: WatchListener) => {
      listeners.push(listener);
      const watcher = {
        close: vi.fn(),
        on(event: string, callback: (error: Error) => void) {
          if (event === "error") {
            errorListeners.push(callback);
          }
          return watcher;
        },
      } as unknown as FSWatcher;
      return watcher;
    },
  );
  mocks.readdir.mockResolvedValue([]);
  mocks.stat.mockResolvedValue({ mtimeMs: 1, ctimeMs: 1, size: 1 });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("watchSources", () => {
  it("reports named paths and the first event time for each debounced batch", async () => {
    const changes: Array<SourceChange | undefined> = [];
    const handle = await watchSources({
      entryPath: "/repo/src/Dashboard.tsx",
      directory: "/repo/src",
      ignoredPaths: ["/repo/src/full.liquid"],
      debounceMs: 10,
      async run(change) {
        changes.push(change);
      },
    });
    const [entryListener, directoryListener] = listeners as [
      WatchListener,
      WatchListener,
    ];

    vi.setSystemTime(2_000);
    directoryListener("change", "data.ts");
    vi.setSystemTime(2_004);
    directoryListener("rename", "nested/Widget.tsx");
    directoryListener("change", "data.ts");
    directoryListener("change", null);
    directoryListener("rename", ".!12049!data.ts");
    directoryListener("change", "nested/.#Widget.tsx");
    entryListener("change", null);
    await vi.advanceTimersByTimeAsync(10);

    vi.setSystemTime(3_000);
    directoryListener("change", "full.liquid");
    await vi.advanceTimersByTimeAsync(10);

    await handle.close();
    expect(changes).toEqual([
      undefined,
      {
        firstEventAt: 2_000,
        paths: [
          "/repo/src/data.ts",
          "/repo/src/nested/Widget.tsx",
          "/repo/src/Dashboard.tsx",
        ],
      },
    ]);
  });

  it("folds changes made during a run into one trailing batch", async () => {
    const changes: Array<SourceChange | undefined> = [];
    let finishRun: (() => void) | undefined;
    const handle = await watchSources({
      entryPath: "/repo/src/Dashboard.tsx",
      directory: "/repo/src",
      debounceMs: 10,
      run(change) {
        changes.push(change);
        if (change === undefined) {
          return Promise.resolve();
        }
        return new Promise((resolve) => {
          finishRun = resolve;
        });
      },
    });
    const directoryListener = listeners[1] as WatchListener;

    vi.setSystemTime(2_000);
    directoryListener("change", "a.ts");
    await vi.advanceTimersByTimeAsync(10);
    vi.setSystemTime(2_050);
    directoryListener("change", "b.ts");
    await vi.advanceTimersByTimeAsync(10);
    vi.setSystemTime(2_070);
    directoryListener("change", "c.ts");
    await vi.advanceTimersByTimeAsync(10);
    expect(changes).toHaveLength(2);

    finishRun?.();
    await vi.advanceTimersByTimeAsync(10);
    finishRun?.();
    await handle.close();

    expect(changes.slice(1)).toEqual([
      { firstEventAt: 2_000, paths: ["/repo/src/a.ts"] },
      { firstEventAt: 2_050, paths: ["/repo/src/b.ts", "/repo/src/c.ts"] },
    ]);
  });

  it("reruns with no change when idle, but not over a run or a waiting batch", async () => {
    const changes: Array<SourceChange | undefined> = [];
    const finishers: Array<() => void> = [];
    const handle = await watchSources({
      entryPath: "/repo/src/Dashboard.tsx",
      directory: "/repo/src",
      debounceMs: 10,
      run(change) {
        changes.push(change);
        if (changes.length === 1) {
          return Promise.resolve();
        }
        return new Promise((resolve) => {
          finishers.push(resolve);
        });
      },
    });
    const directoryListener = listeners[1] as WatchListener;

    handle.rerun();
    handle.rerun();
    finishers.shift()?.();
    await vi.advanceTimersByTimeAsync(0);
    vi.setSystemTime(2_000);
    directoryListener("change", "a.ts");
    handle.rerun();
    await vi.advanceTimersByTimeAsync(10);
    finishers.shift()?.();
    await vi.advanceTimersByTimeAsync(0);
    await handle.close();

    expect(changes).toEqual([
      undefined,
      undefined,
      { firstEventAt: 2_000, paths: ["/repo/src/a.ts"] },
    ]);
  });

  it("names added, changed, and removed files when polling", async () => {
    mocks.readdir
      .mockResolvedValueOnce([file("kept.ts"), file("removed.ts")])
      .mockResolvedValueOnce([file("kept.ts"), file("removed.ts")])
      .mockResolvedValueOnce([file("kept.ts"), file("added.tsx")]);
    mocks.stat.mockImplementation(async (path: string) =>
      path.endsWith("kept.ts") && mocks.readdir.mock.calls.length === 3
        ? { mtimeMs: 2, ctimeMs: 2, size: 2 }
        : { mtimeMs: 1, ctimeMs: 1, size: 1 },
    );
    const changes: Array<SourceChange | undefined> = [];
    const handle = await watchSources({
      entryPath: "/repo/src/Dashboard.tsx",
      directory: "/repo/src",
      debounceMs: 10,
      async run(change) {
        changes.push(change);
      },
    });

    errorListeners[1]?.(new Error("recursive watch unavailable"));
    await vi.advanceTimersByTimeAsync(250);
    await vi.advanceTimersByTimeAsync(10);
    await handle.close();

    expect(changes[1]?.paths).toEqual([
      "/repo/src/kept.ts",
      "/repo/src/added.tsx",
      "/repo/src/removed.ts",
    ]);
  });

  it("aborts the run signal when the watcher closes mid-run", async () => {
    let runSignal: AbortSignal | undefined;
    const handle = await watchSources({
      entryPath: "/repo/src/Dashboard.tsx",
      directory: "/repo/src",
      async run(_change, signal) {
        runSignal = signal;
      },
    });
    expect(runSignal?.aborted).toBe(false);
    await handle.close();
    expect(runSignal?.aborted).toBe(true);
  });
});

function file(name: string): Dirent {
  return {
    name,
    isDirectory: () => false,
    isFile: () => true,
  } as Dirent;
}
