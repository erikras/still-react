import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CliError } from "../errors.js";
import { renderEntry } from "../renderEntry.js";

const mocks = vi.hoisted(() => ({
  access: vi.fn(),
  fork: vi.fn(),
  stat: vi.fn(),
}));

vi.mock("node:child_process", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:child_process")>()),
  fork: mocks.fork,
}));
vi.mock("node:fs/promises", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:fs/promises")>()),
  access: mocks.access,
  stat: mocks.stat,
}));

const previousTsconfigPath = process.env.TSX_TSCONFIG_PATH;

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetAllMocks();
  delete process.env.TSX_TSCONFIG_PATH;
  mocks.access.mockRejectedValue(Object.assign(new Error("not found"), {
    code: "ENOENT",
  }));
  mocks.stat.mockResolvedValue({ isFile: () => true });
});

afterEach(() => {
  vi.useRealTimers();
  if (previousTsconfigPath === undefined) {
    delete process.env.TSX_TSCONFIG_PATH;
  } else {
    process.env.TSX_TSCONFIG_PATH = previousTsconfigPath;
  }
});

describe("renderEntry", () => {
  it("rejects unreadable, non-file, and unsupported dashboard entries", async () => {
    const missing = Object.assign(new Error("missing"), { code: "ENOENT" });
    mocks.stat.mockRejectedValueOnce(missing);
    await expect(renderEntry("/repo/missing.tsx", "/repo"))
      .rejects.toMatchObject({
        name: "CliError",
        message: "Dashboard entry does not exist: /repo/missing.tsx",
        hint: "Pass the path to a .tsx, .ts, .jsx, or .js module.",
      });

    const inaccessible = Object.assign(new Error("permission denied"), {
      code: "EACCES",
    });
    mocks.stat.mockRejectedValueOnce(inaccessible);
    await expect(renderEntry("/repo/private.tsx", "/repo")).rejects.toBe(
      inaccessible,
    );

    const unknownFailure = "stat failed without an Error";
    mocks.stat.mockRejectedValueOnce(unknownFailure);
    await expect(renderEntry("/repo/unknown.tsx", "/repo")).rejects.toBe(
      unknownFailure,
    );

    mocks.stat.mockResolvedValueOnce({ isFile: () => false });
    await expect(renderEntry("/repo/dashboard", "/repo"))
      .rejects.toThrowErrorMatchingInlineSnapshot(
        `[CliError: Dashboard entry is not a file: /repo/dashboard]`,
      );

    await expect(renderEntry("/repo/Dashboard.txt"))
      .rejects.toMatchObject({
        name: "CliError",
        message: "Dashboard entry has an unsupported extension: /repo/Dashboard.txt",
        hint: "Use a .tsx, .ts, .jsx, or .js module.",
      });
    expect(mocks.fork).not.toHaveBeenCalled();
  });

  it("collects worker logs and configures explicit, discovered, and absent tsconfigs", async () => {
    process.env.TSX_TSCONFIG_PATH = "/env/tsconfig.json";
    const explicit = await startRender(
      "/repo/Dashboard.tsx",
      "/repo/Dashboard.tsx",
    );
    explicit.child.stdout.write(" dashboard log \n");
    explicit.child.stderr.write(" dashboard warning \n");
    for (const invalidMessage of [null, 42, {}, { type: "other" }]) {
      explicit.child.emit("message", invalidMessage);
    }
    explicit.child.emit("message", {
      type: "success",
      durationMs: 8,
      markup: "<div>explicit</div>",
    });
    explicit.child.emit("exit", 0, null);

    await expect(explicit.promise).resolves.toMatchInlineSnapshot(`
      {
        "durationMs": 8,
        "logs": "dashboard log
      dashboard warning",
        "markup": "<div>explicit</div>",
      }
    `);
    explicit.child.emit("exit", 1, null);

    delete process.env.TSX_TSCONFIG_PATH;
    mocks.access.mockImplementation(async (candidate: string) => {
      if (candidate === "/repo/tsconfig.json") {
        return;
      }
      throw Object.assign(new Error("not found"), { code: "ENOENT" });
    });
    const discovered = await startRender("/repo/src/Dashboard.mts", "/repo");
    discovered.child.emit("message", {
      type: "success",
      durationMs: 5,
      markup: "<div>discovered</div>",
    });
    discovered.child.emit("exit", 0, null);
    await expect(discovered.promise).resolves.toEqual({
      durationMs: 5,
      markup: "<div>discovered</div>",
    });

    mocks.access.mockRejectedValue(Object.assign(new Error("not found"), {
      code: "ENOENT",
    }));
    const absent = await startRender("/Dashboard.cts", "/");
    absent.child.emit("message", {
      type: "success",
      durationMs: 3,
      markup: "<div>absent</div>",
    });
    absent.child.emit("exit", 0, null);
    await expect(absent.promise).resolves.toEqual({
      durationMs: 3,
      markup: "<div>absent</div>",
    });

    expect(mocks.access.mock.calls.map(([path]) => path)).toEqual([
      "/repo/src/tsconfig.json",
      "/repo/tsconfig.json",
      "/tsconfig.json",
    ]);
    expect(mocks.fork.mock.calls.map(([, [request], options]) => ({
      request: JSON.parse(request as string),
      cwd: options.cwd,
      execArgv: [
        options.execArgv?.[0],
        options.execArgv?.[1]?.endsWith("/tsx/dist/loader.mjs")
          ? "<tsx loader>"
          : options.execArgv?.[1],
      ],
      stdio: options.stdio,
      tsconfigPath: options.env?.TSX_TSCONFIG_PATH,
    }))).toMatchInlineSnapshot(`
      [
        {
          "cwd": "/repo/Dashboard.tsx",
          "execArgv": [
            "--import",
            "<tsx loader>",
          ],
          "request": {
            "entryPath": "/repo/Dashboard.tsx",
            "samples": false,
          },
          "stdio": [
            "ignore",
            "pipe",
            "pipe",
            "ipc",
          ],
          "tsconfigPath": "/env/tsconfig.json",
        },
        {
          "cwd": "/repo",
          "execArgv": [
            "--import",
            "<tsx loader>",
          ],
          "request": {
            "entryPath": "/repo/src/Dashboard.mts",
            "samples": false,
          },
          "stdio": [
            "ignore",
            "pipe",
            "pipe",
            "ipc",
          ],
          "tsconfigPath": "/repo/tsconfig.json",
        },
        {
          "cwd": "/",
          "execArgv": [
            "--import",
            "<tsx loader>",
          ],
          "request": {
            "entryPath": "/Dashboard.cts",
            "samples": false,
          },
          "stdio": [
            "ignore",
            "pipe",
            "pipe",
            "ipc",
          ],
          "tsconfigPath": undefined,
        },
      ]
    `);
  });

  it("turns every worker failure shape into actionable CLI errors", async () => {
    const cases = [
      {
        message: "Dashboard entry needs a default export",
        stack: "Error: Dashboard entry needs a default export\n    at Dashboard.tsx:1:1",
        hint: "Add `export default function Dashboard() { ... }` to the entry module.",
      },
      {
        message: "Dashboard entry is missing a default-export",
        hint: "Add `export default function Dashboard() { ... }` to the entry module.",
      },
      {
        message: "Cannot find module './Widget.js'",
        hint: "Check the failing import path and install the dashboard's dependencies.",
      },
      {
        message: "ERR_MODULE_NOT_FOUND: package missing",
        hint: "Check the failing import path and install the dashboard's dependencies.",
      },
      {
        message: "A render must contain exactly one top-level <Screen>.",
        hint: "Return one <Screen> from the dashboard component.",
      },
      { message: "Dashboard exploded", hint: undefined },
    ];
    const errors: unknown[] = [];

    for (const testCase of cases) {
      const worker = await startRender("/repo/src/Dashboard.tsx", "/repo");
      if (testCase.stack !== undefined) {
        worker.child.stderr.write(" worker warning \n");
        worker.child.stdout.write(" worker output \n");
      }
      worker.child.emit("message", {
        type: "error",
        message: testCase.message,
        ...(testCase.stack === undefined ? {} : { stack: testCase.stack }),
      });
      worker.child.emit("exit", 1, null);
      errors.push(await rejected(worker.promise));
    }

    const codedExit = await startRender("/repo/src/Dashboard.tsx", "/repo");
    codedExit.child.emit("exit", 17, null);
    errors.push(await rejected(codedExit.promise));

    const signaledExit = await startRender("/repo/src/Dashboard.tsx", "/repo");
    signaledExit.child.emit("exit", null, "SIGTERM");
    errors.push(await rejected(signaledExit.promise));

    expect(errors.map(normalizeError)).toMatchInlineSnapshot(`
      [
        {
          "cause": undefined,
          "detail": "at Dashboard.tsx:1:1
      worker warning
      worker output",
          "hint": "Add \`export default function Dashboard() { ... }\` to the entry module.",
          "message": "Could not render \"src/Dashboard.tsx\": Dashboard entry needs a default export",
          "name": "CliError",
        },
        {
          "cause": undefined,
          "detail": undefined,
          "hint": "Add \`export default function Dashboard() { ... }\` to the entry module.",
          "message": "Could not render \"src/Dashboard.tsx\": Dashboard entry is missing a default-export",
          "name": "CliError",
        },
        {
          "cause": undefined,
          "detail": undefined,
          "hint": "Check the failing import path and install the dashboard's dependencies.",
          "message": "Could not render \"src/Dashboard.tsx\": Cannot find module './Widget.js'",
          "name": "CliError",
        },
        {
          "cause": undefined,
          "detail": undefined,
          "hint": "Check the failing import path and install the dashboard's dependencies.",
          "message": "Could not render \"src/Dashboard.tsx\": ERR_MODULE_NOT_FOUND: package missing",
          "name": "CliError",
        },
        {
          "cause": undefined,
          "detail": undefined,
          "hint": "Return one <Screen> from the dashboard component.",
          "message": "Could not render \"src/Dashboard.tsx\": A render must contain exactly one top-level <Screen>.",
          "name": "CliError",
        },
        {
          "cause": undefined,
          "detail": undefined,
          "hint": undefined,
          "message": "Could not render \"src/Dashboard.tsx\": Dashboard exploded",
          "name": "CliError",
        },
        {
          "cause": undefined,
          "detail": undefined,
          "hint": undefined,
          "message": "Could not render \"src/Dashboard.tsx\": Renderer exited with code 17.",
          "name": "CliError",
        },
        {
          "cause": undefined,
          "detail": undefined,
          "hint": undefined,
          "message": "Could not render \"src/Dashboard.tsx\": Renderer exited after SIGTERM.",
          "name": "CliError",
        },
      ]
    `);
  });

  it("rejects renderer startup errors and kills timed-out workers once", async () => {
    const failedStart = await startRender("/repo/src/Dashboard.tsx", "/repo");
    const startFailure = new Error("fork failed");
    const startResult = failedStart.promise.catch((error: unknown) => error);
    failedStart.child.emit("error", startFailure);
    failedStart.child.emit("exit", 1, null);

    expect(normalizeError(await startResult)).toMatchInlineSnapshot(`
      {
        "cause": [Error: fork failed],
        "detail": "fork failed",
        "hint": undefined,
        "message": "Could not start the renderer for \"src/Dashboard.tsx\".",
        "name": "CliError",
      }
    `);

    const timedOut = await startRender("/repo/src/Dashboard.tsx", "/repo");
    const timeoutResult = timedOut.promise.catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(30_000);
    timedOut.child.emit("message", {
      type: "success",
      durationMs: 30_001,
      markup: "<div>too late</div>",
    });
    timedOut.child.emit("exit", 0, null);

    expect({
      error: normalizeError(await timeoutResult),
      killCalls: timedOut.child.kill.mock.calls,
    }).toMatchInlineSnapshot(`
      {
        "error": {
          "cause": undefined,
          "detail": undefined,
          "hint": "Check the dashboard module for unfinished data loading or open handles.",
          "message": "Rendering \"src/Dashboard.tsx\" timed out after 30 seconds.",
          "name": "CliError",
        },
        "killCalls": [
          [
            "SIGKILL",
          ],
        ],
      }
    `);
  });
});

class FakeChild extends EventEmitter {
  readonly stdout = new PassThrough();
  readonly stderr = new PassThrough();
  readonly kill = vi.fn(() => true);
}

async function startRender(
  entryPath: string,
  cwd: string,
): Promise<{
  child: FakeChild;
  promise: ReturnType<typeof renderEntry>;
}> {
  const child = new FakeChild();
  const previousForkCalls = mocks.fork.mock.calls.length;
  mocks.fork.mockReturnValueOnce(child);
  const promise = renderEntry(entryPath, cwd);
  await vi.waitFor(() => {
    expect(mocks.fork).toHaveBeenCalledTimes(previousForkCalls + 1);
  });
  return { child, promise };
}

async function rejected(promise: ReturnType<typeof renderEntry>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error("Expected renderEntry to reject.");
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
    cause: error.cause,
  };
}
