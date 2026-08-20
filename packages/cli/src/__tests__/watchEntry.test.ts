import type { Dirent, FSWatcher } from "node:fs";
import { basename } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CliError } from "../errors.js";
import { watchEntry } from "../watchEntry.js";

const mocks = vi.hoisted(() => ({
  access: vi.fn(),
  watch: vi.fn(),
  mkdir: vi.fn(),
  readdir: vi.fn(),
  stat: vi.fn(),
  writeFile: vi.fn(),
  renderEntry: vi.fn(),
}));

vi.mock("node:fs", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:fs")>()),
  watch: mocks.watch,
}));
vi.mock("node:fs/promises", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:fs/promises")>()),
  access: mocks.access,
  mkdir: mocks.mkdir,
  readdir: mocks.readdir,
  stat: mocks.stat,
  writeFile: mocks.writeFile,
}));
vi.mock("../renderEntry.js", () => ({ renderEntry: mocks.renderEntry }));

type WatchListener = (
  eventType: "change" | "rename",
  filename: string | null,
) => void;

type WatchRecord = {
  path: string;
  listener: WatchListener;
  close: ReturnType<typeof vi.fn>;
  emitError(error: Error): void;
};

let watchRecords: WatchRecord[];

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetAllMocks();
  watchRecords = [];
  installWatchers();
  mocks.readdir.mockResolvedValue([]);
  mocks.access.mockRejectedValue(
    Object.assign(new Error("not found"), { code: "ENOENT" }),
  );
  mocks.stat.mockResolvedValue({ mtimeMs: 1, ctimeMs: 2, size: 3 });
  mocks.mkdir.mockResolvedValue(undefined);
  mocks.writeFile.mockResolvedValue(undefined);
  mocks.renderEntry.mockResolvedValue(rendered("initial"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("watchEntry", () => {
  it("filters watched paths, debounces source changes, and closes on abort", async () => {
    mocks.readdir.mockImplementation(async (path: string) => {
      if (path === "/repo/src/nested") {
        return [file("Widget.js")];
      }
      return [
        file("Dashboard.tsx"),
        file("disappeared.ts"),
        file("full.liquid"),
        file("README.md"),
        directory("nested"),
        directory("node_modules"),
        directory("dist"),
        directory(".git"),
        other("socket.ts"),
      ];
    });
    mocks.stat.mockImplementation(async (path: string) => {
      if (path.endsWith("disappeared.ts")) {
        throw Object.assign(new Error("gone"), { code: "ENOENT" });
      }
      return { mtimeMs: 1, ctimeMs: 2, size: 3 };
    });
    const abortController = new AbortController();
    const onRender = vi.fn();

    const handle = await watchEntry({
      entryPath: "/repo/src/Dashboard.tsx",
      outputPath: "/repo/src/full.liquid",
      cwd: "/repo",
      signal: abortController.signal,
      debounceMs: 5,
      onRender,
    });

    const directoryWatcher = watchRecords[1] as WatchRecord;
    for (const filename of [
      null,
      "full.liquid",
      "README.md",
      "node_modules/ignored.ts",
      "dist/ignored.tsx",
      ".git/ignored.js",
      "../outside.ts",
    ]) {
      directoryWatcher.listener("change", filename);
    }
    await vi.advanceTimersByTimeAsync(5);
    expect(mocks.renderEntry).toHaveBeenCalledTimes(1);

    directoryWatcher.listener("rename", "nested/Widget.TSX");
    directoryWatcher.listener("change", "nested/Widget.TSX");
    await vi.advanceTimersByTimeAsync(5);
    expect(mocks.renderEntry).toHaveBeenCalledTimes(2);

    (watchRecords[0] as WatchRecord).listener("change", null);
    await vi.advanceTimersByTimeAsync(5);
    expect(mocks.renderEntry).toHaveBeenCalledTimes(3);

    abortController.abort();
    await handle.close();
    await handle.close();
    directoryWatcher.listener("change", "after-close.ts");
    directoryWatcher.emitError(new Error("after close"));
    await vi.advanceTimersByTimeAsync(5);

    expect({
      watchedPaths: watchRecords.map((record) => record.path),
      statPaths: mocks.stat.mock.calls.map(([path]) => path),
      renders: mocks.renderEntry.mock.calls,
      writes: mocks.writeFile.mock.calls,
      onRenderCalls: onRender.mock.calls,
      watcherCloseCalls: watchRecords.map((record) => record.close.mock.calls),
    }).toMatchInlineSnapshot(`
      {
        "onRenderCalls": [
          [
            {
              "durationMs": 1,
              "markup": "<div>initial</div>",
            },
          ],
          [
            {
              "durationMs": 1,
              "markup": "<div>initial</div>",
            },
          ],
          [
            {
              "durationMs": 1,
              "markup": "<div>initial</div>",
            },
          ],
        ],
        "renders": [
          [
            "/repo/src/Dashboard.tsx",
            "/repo",
          ],
          [
            "/repo/src/Dashboard.tsx",
            "/repo",
          ],
          [
            "/repo/src/Dashboard.tsx",
            "/repo",
          ],
        ],
        "statPaths": [
          "/repo/src/Dashboard.tsx",
          "/repo/src/disappeared.ts",
          "/repo/src/nested/Widget.js",
        ],
        "watchedPaths": [
          "/repo/src/Dashboard.tsx",
          "/repo/src",
        ],
        "watcherCloseCalls": [
          [
            [],
          ],
          [
            [],
          ],
        ],
        "writes": [
          [
            "/repo/src/full.liquid",
            "<div>initial</div>
      ",
            "utf8",
          ],
          [
            "/repo/src/full.liquid",
            "<div>initial</div>
      ",
            "utf8",
          ],
          [
            "/repo/src/full.liquid",
            "<div>initial</div>
      ",
            "utf8",
          ],
        ],
      }
    `);
  });

  it("falls back from a recursive watcher to polling and reports poll errors", async () => {
    mocks.readdir
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([file("Added.ts")])
      .mockRejectedValueOnce(new Error("directory disappeared"));
    const errors: unknown[] = [];
    const handle = await watchEntry({
      entryPath: "/repo/src/Dashboard.tsx",
      outputPath: "/repo/full.liquid",
      debounceMs: 5,
      onError(error) {
        errors.push(error);
      },
    });

    (watchRecords[1] as WatchRecord).emitError(new Error("recursive unavailable"));
    (watchRecords[1] as WatchRecord).emitError(new Error("duplicate watcher error"));
    await flushPromises();
    await vi.advanceTimersByTimeAsync(5);
    expect(mocks.renderEntry).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(250);
    await flushPromises();

    expect({
      errors: errors.map(normalizeError),
      directoryWatcherCloseCalls: (watchRecords[1] as WatchRecord).close.mock.calls,
      renderCalls: mocks.renderEntry.mock.calls.length,
      readdirCalls: mocks.readdir.mock.calls.length,
    }).toMatchInlineSnapshot(`
      {
        "directoryWatcherCloseCalls": [
          [],
          [],
        ],
        "errors": [
          {
            "causeMessage": "directory disappeared",
            "detail": "directory disappeared",
            "hint": "Restart react-trmnl dev after checking the watched path.",
            "message": "Could not continue watching \"/repo/src\".",
            "name": "CliError",
          },
        ],
        "readdirCalls": 3,
        "renderCalls": 2,
      }
    `);

    await handle.close();
  });

  it("falls back when filesystem watchers cannot be created", async () => {
    mocks.watch.mockImplementation(() => {
      throw new Error("watch unsupported");
    });
    mocks.readdir
      .mockResolvedValueOnce([])
      .mockRejectedValueOnce("permission denied");
    const onError = vi.fn();

    const handle = await watchEntry({
      entryPath: "/repo/src/Dashboard.tsx",
      outputPath: "/repo/full.liquid",
      onError,
    });
    await flushPromises();

    expect({
      watchAttempts: mocks.watch.mock.calls.map(([path, options]) => ({
        path,
        recursive: options.recursive,
      })),
      errors: onError.mock.calls.map(([error]) => normalizeError(error)),
    }).toMatchInlineSnapshot(`
      {
        "errors": [
          {
            "cause": "permission denied",
            "detail": "permission denied",
            "hint": "Restart react-trmnl dev after checking the watched path.",
            "message": "Could not continue watching \"/repo/src\".",
            "name": "CliError",
          },
        ],
        "watchAttempts": [
          {
            "path": "/repo/src/Dashboard.tsx",
            "recursive": false,
          },
          {
            "path": "/repo/src",
            "recursive": true,
          },
        ],
      }
    `);

    await handle.close();
  });

  it("returns an inert handle when its signal is already aborted", async () => {
    const abortController = new AbortController();
    abortController.abort();

    const handle = await watchEntry({
      entryPath: "/repo/src/Dashboard.tsx",
      outputPath: "/repo/full.liquid",
      signal: abortController.signal,
    });
    await handle.close();

    expect({
      watchCalls: mocks.watch.mock.calls,
      readdirCalls: mocks.readdir.mock.calls,
      renderCalls: mocks.renderEntry.mock.calls,
      writeCalls: mocks.writeFile.mock.calls,
    }).toMatchInlineSnapshot(`
      {
        "readdirCalls": [],
        "renderCalls": [],
        "watchCalls": [],
        "writeCalls": [],
      }
    `);
  });

  it("keeps non-Dashboard entries on the requested output only", async () => {
    mocks.access.mockResolvedValue(undefined);

    const handle = await watchEntry({
      entryPath: "/repo/src/App.tsx",
      outputPath: "/repo/plugin/src/app.liquid",
      cwd: "/repo",
    });

    expect({
      accessCalls: mocks.access.mock.calls,
      renderCalls: mocks.renderEntry.mock.calls,
      writeCalls: mocks.writeFile.mock.calls,
    }).toMatchInlineSnapshot(`
      {
        "accessCalls": [],
        "renderCalls": [
          [
            "/repo/src/App.tsx",
            "/repo",
          ],
        ],
        "writeCalls": [
          [
            "/repo/plugin/src/app.liquid",
            "<div>initial</div>
      ",
            "utf8",
          ],
        ],
      }
    `);
    await handle.close();
  });

  it("reports only the primary Full render after writing all mashup sizes", async () => {
    mocks.access.mockResolvedValue(undefined);
    mocks.renderEntry.mockImplementation(async (entryPath: string) =>
      rendered(basename(entryPath)),
    );
    const onRender = vi.fn();

    const handle = await watchEntry({
      entryPath: "/repo/src/Dashboard.tsx",
      outputPath: "/repo/plugin/src/full.liquid",
      cwd: "/repo",
      onRender,
    });

    expect({
      renders: mocks.renderEntry.mock.calls,
      writes: mocks.writeFile.mock.calls,
      reportedMarkup: onRender.mock.calls.map(([value]) => value.markup),
    }).toMatchInlineSnapshot(`
      {
        "renders": [
          [
            "/repo/src/Dashboard.tsx",
            "/repo",
          ],
          [
            "/repo/src/HalfHorizontal.tsx",
            "/repo",
          ],
          [
            "/repo/src/HalfVertical.tsx",
            "/repo",
          ],
          [
            "/repo/src/Quadrant.tsx",
            "/repo",
          ],
        ],
        "reportedMarkup": [
          "<div>Dashboard.tsx</div>",
        ],
        "writes": [
          [
            "/repo/plugin/src/full.liquid",
            "<div>Dashboard.tsx</div>
      ",
            "utf8",
          ],
          [
            "/repo/plugin/src/half_horizontal.liquid",
            "<div>HalfHorizontal.tsx</div>
      ",
            "utf8",
          ],
          [
            "/repo/plugin/src/half_vertical.liquid",
            "<div>HalfVertical.tsx</div>
      ",
            "utf8",
          ],
          [
            "/repo/plugin/src/quadrant.liquid",
            "<div>Quadrant.tsx</div>
      ",
            "utf8",
          ],
        ],
      }
    `);

    await handle.close();
  });

  it("surfaces unexpected errors while discovering mashup siblings", async () => {
    const permissionError = Object.assign(new Error("permission denied"), {
      code: "EACCES",
    });
    mocks.access.mockRejectedValueOnce(permissionError);

    await expect(
      watchEntry({
        entryPath: "/repo/src/Dashboard.tsx",
        outputPath: "/repo/plugin/src/full.liquid",
      }),
    ).rejects.toBe(permissionError);

    expect({
      renderCalls: mocks.renderEntry.mock.calls,
      watcherCloseCalls: watchRecords.map((record) => record.close.mock.calls),
      writeCalls: mocks.writeFile.mock.calls,
    }).toMatchInlineSnapshot(`
      {
        "renderCalls": [],
        "watcherCloseCalls": [
          [
            [],
          ],
          [
            [],
          ],
        ],
        "writeCalls": [],
      }
    `);
  });

  it("stops startup when abort arrives during the initial directory scan", async () => {
    const scan = deferred<Dirent[]>();
    mocks.readdir.mockImplementationOnce(() => scan.promise);
    const abortController = new AbortController();

    const starting = watchEntry({
      entryPath: "/repo/src/Dashboard.tsx",
      outputPath: "/repo/full.liquid",
      signal: abortController.signal,
    });
    abortController.abort();
    scan.resolve([]);
    const handle = await starting;
    await handle.close();

    expect({
      watchCalls: mocks.watch.mock.calls,
      renderCalls: mocks.renderEntry.mock.calls,
      writeCalls: mocks.writeFile.mock.calls,
    }).toMatchInlineSnapshot(`
      {
        "renderCalls": [],
        "watchCalls": [],
        "writeCalls": [],
      }
    `);
  });

  it("continues when the optional polling baseline cannot be read", async () => {
    mocks.readdir
      .mockResolvedValueOnce([file("Dashboard.tsx")])
      .mockResolvedValue([]);
    mocks.stat.mockRejectedValueOnce(
      Object.assign(new Error("permission denied"), { code: "EACCES" }),
    );

    const handle = await watchEntry({
      entryPath: "/repo/src/Dashboard.tsx",
      outputPath: "/repo/full.liquid",
      cwd: "/repo",
    });

    expect({
      watchedPaths: watchRecords.map((record) => record.path),
      renderCalls: mocks.renderEntry.mock.calls,
      writeCalls: mocks.writeFile.mock.calls,
    }).toMatchInlineSnapshot(`
      {
        "renderCalls": [
          [
            "/repo/src/Dashboard.tsx",
            "/repo",
          ],
        ],
        "watchedPaths": [
          "/repo/src/Dashboard.tsx",
          "/repo/src",
        ],
        "writeCalls": [
          [
            "/repo/full.liquid",
            "<div>initial</div>
      ",
            "utf8",
          ],
        ],
      }
    `);
    await handle.close();
  });

  it("closes both filesystem watchers when the initial render fails", async () => {
    mocks.renderEntry.mockRejectedValueOnce(new Error("initial render failed"));

    await expect(
      watchEntry({
        entryPath: "/repo/src/Dashboard.tsx",
        outputPath: "/repo/full.liquid",
      }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`[Error: initial render failed]`);

    expect(watchRecords.map((record) => record.close.mock.calls))
      .toMatchInlineSnapshot(`
        [
          [
            [],
          ],
          [
            [],
          ],
        ]
      `);
  });

  it("reports a render failure after startup and keeps watching", async () => {
    mocks.renderEntry
      .mockResolvedValueOnce(rendered("initial"))
      .mockRejectedValueOnce(new Error("rerender failed"));
    const onError = vi.fn();
    const handle = await watchEntry({
      entryPath: "/repo/src/Dashboard.tsx",
      outputPath: "/repo/full.liquid",
      debounceMs: 5,
      onError,
    });

    (watchRecords[0] as WatchRecord).listener("change", null);
    await vi.advanceTimersByTimeAsync(5);

    expect({
      errors: onError.mock.calls.map(([error]) => normalizeError(error)),
      writeCalls: mocks.writeFile.mock.calls,
    }).toMatchInlineSnapshot(`
      {
        "errors": [
          [Error: rerender failed],
        ],
        "writeCalls": [
          [
            "/repo/full.liquid",
            "<div>initial</div>
      ",
            "utf8",
          ],
        ],
      }
    `);
    await handle.close();
  });

  it("does not start polling after a fallback scan finishes during close", async () => {
    const fallbackScan = deferred<Dirent[]>();
    mocks.readdir
      .mockResolvedValueOnce([])
      .mockImplementationOnce(() => fallbackScan.promise);
    const handle = await watchEntry({
      entryPath: "/repo/src/Dashboard.tsx",
      outputPath: "/repo/full.liquid",
    });
    (watchRecords[1] as WatchRecord).emitError(new Error("recursive failed"));

    const closing = handle.close();
    fallbackScan.resolve([file("Added.ts")]);
    await closing;
    await flushPromises();
    await vi.advanceTimersByTimeAsync(500);

    expect({
      renderCalls: mocks.renderEntry.mock.calls.length,
      readdirCalls: mocks.readdir.mock.calls.length,
    }).toMatchInlineSnapshot(`
      {
        "readdirCalls": 2,
        "renderCalls": 1,
      }
    `);
  });

  it("does not overlap directory polls", async () => {
    const poll = deferred<Dirent[]>();
    mocks.readdir
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockImplementationOnce(() => poll.promise);
    const handle = await watchEntry({
      entryPath: "/repo/src/Dashboard.tsx",
      outputPath: "/repo/full.liquid",
    });
    (watchRecords[1] as WatchRecord).emitError(new Error("recursive failed"));
    await flushPromises();

    await vi.advanceTimersByTimeAsync(250);
    expect(mocks.readdir).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(250);
    expect(mocks.readdir).toHaveBeenCalledTimes(3);
    poll.resolve([]);
    await flushPromises();

    expect(mocks.renderEntry.mock.calls).toHaveLength(1);
    await handle.close();
  });

  it("queues one trailing render when a change arrives during rendering", async () => {
    const secondRender = deferred<ReturnType<typeof rendered>>();
    mocks.renderEntry
      .mockResolvedValueOnce(rendered("first"))
      .mockImplementationOnce(() => secondRender.promise)
      .mockResolvedValueOnce(rendered("trailing"));
    const onRender = vi.fn();
    const handle = await watchEntry({
      entryPath: "/repo/src/Dashboard.tsx",
      outputPath: "/repo/full.liquid",
      debounceMs: 5,
      onRender,
    });

    (watchRecords[0] as WatchRecord).listener("change", null);
    await vi.advanceTimersByTimeAsync(5);
    expect(mocks.renderEntry).toHaveBeenCalledTimes(2);

    (watchRecords[1] as WatchRecord).listener("change", "Content.tsx");
    await vi.advanceTimersByTimeAsync(5);
    expect(mocks.renderEntry).toHaveBeenCalledTimes(2);
    secondRender.resolve(rendered("second"));
    await flushPromises();
    await vi.advanceTimersByTimeAsync(5);

    expect({
      renderCalls: mocks.renderEntry.mock.calls.length,
      writes: mocks.writeFile.mock.calls.map(([, value]) => value),
      renderedMarkup: onRender.mock.calls.map(([frame]) => frame.markup),
    }).toMatchInlineSnapshot(`
      {
        "renderCalls": 3,
        "renderedMarkup": [
          "<div>first</div>",
          "<div>second</div>",
          "<div>trailing</div>",
        ],
        "writes": [
          "<div>first</div>
      ",
          "<div>second</div>
      ",
          "<div>trailing</div>
      ",
        ],
      }
    `);

    await handle.close();
  });

  it("does not write a render that finishes after close begins", async () => {
    const inFlight = deferred<ReturnType<typeof rendered>>();
    mocks.renderEntry
      .mockResolvedValueOnce(rendered("first"))
      .mockImplementationOnce(() => inFlight.promise);
    const onRender = vi.fn();
    const handle = await watchEntry({
      entryPath: "/repo/src/Dashboard.tsx",
      outputPath: "/repo/full.liquid",
      debounceMs: 5,
      onRender,
    });

    (watchRecords[0] as WatchRecord).listener("change", null);
    await vi.advanceTimersByTimeAsync(5);
    const closing = handle.close();
    inFlight.resolve(rendered("too late"));
    await closing;

    expect({
      writeCalls: mocks.writeFile.mock.calls,
      onRenderCalls: onRender.mock.calls,
    }).toMatchInlineSnapshot(`
      {
        "onRenderCalls": [
          [
            {
              "durationMs": 1,
              "markup": "<div>first</div>",
            },
          ],
        ],
        "writeCalls": [
          [
            "/repo/full.liquid",
            "<div>first</div>
      ",
            "utf8",
          ],
        ],
      }
    `);
  });

  it("cancels a pending debounced render during close", async () => {
    const handle = await watchEntry({
      entryPath: "/repo/src/Dashboard.tsx",
      outputPath: "/repo/full.liquid",
      debounceMs: 5,
    });

    (watchRecords[1] as WatchRecord).listener("change", "Content.tsx");
    await handle.close();
    await vi.advanceTimersByTimeAsync(5);

    expect({
      renderCalls: mocks.renderEntry.mock.calls.length,
      writeCalls: mocks.writeFile.mock.calls.length,
    }).toMatchInlineSnapshot(`
      {
        "renderCalls": 1,
        "writeCalls": 1,
      }
    `);
  });

  it("absorbs the active render rejection while abort closes startup", async () => {
    const initialRender = deferred<ReturnType<typeof rendered>>();
    mocks.renderEntry.mockImplementationOnce(() => initialRender.promise);
    const abortController = new AbortController();
    const starting = watchEntry({
      entryPath: "/repo/src/App.tsx",
      outputPath: "/repo/full.liquid",
      signal: abortController.signal,
    });
    await flushPromises();
    expect(mocks.renderEntry).toHaveBeenCalledOnce();

    abortController.abort();
    initialRender.reject(new Error("initial render failed during abort"));

    await expect(starting).rejects.toThrowErrorMatchingInlineSnapshot(
      `[Error: initial render failed during abort]`,
    );
    expect(watchRecords.map((record) => record.close.mock.calls)).toEqual([
      [[]],
      [[]],
    ]);
  });
});

function installWatchers(): void {
  mocks.watch.mockImplementation(
    (path: string, _options: unknown, listener: WatchListener) => {
      let errorListener: ((error: Error) => void) | undefined;
      const close = vi.fn();
      const watcher = {
        close,
        on(event: string, callback: (error: Error) => void) {
          if (event === "error") {
            errorListener = callback;
          }
          return watcher;
        },
      } as unknown as FSWatcher;
      watchRecords.push({
        path,
        listener,
        close,
        emitError(error) {
          errorListener?.(error);
        },
      });
      return watcher;
    },
  );
}

function rendered(label: string): { durationMs: number; markup: string } {
  return { durationMs: 1, markup: `<div>${label}</div>` };
}

function file(name: string): Dirent {
  return {
    name,
    isDirectory: () => false,
    isFile: () => true,
  } as Dirent;
}

function directory(name: string): Dirent {
  return {
    name,
    isDirectory: () => true,
    isFile: () => false,
  } as Dirent;
}

function other(name: string): Dirent {
  return {
    name,
    isDirectory: () => false,
    isFile: () => false,
  } as Dirent;
}

function normalizeError(error: unknown): unknown {
  if (!(error instanceof CliError)) {
    return error;
  }
  return {
    name: error.name,
    message: error.message,
    detail: error.detail,
    hint: error.hint,
    ...(error.cause instanceof Error
      ? { causeMessage: error.cause.message }
      : { cause: error.cause }),
  };
}

function deferred<T>(): {
  promise: Promise<T>;
  resolve(value: T): void;
  reject(error: unknown): void;
} {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((promiseResolve, promiseReject) => {
    resolve = promiseResolve;
    reject = promiseReject;
  });
  return { promise, reject, resolve };
}

async function flushPromises(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}
