import { beforeEach, describe, expect, it, vi } from "vitest";
import { runCommand, type CliIo } from "../commands.js";
import { CliError } from "../errors.js";
import type { WatchEntryOptions } from "../watchEntry.js";

const mocks = vi.hoisted(() => ({
  buildArtifact: vi.fn(),
  formatDoctorReport: vi.fn(),
  mkdir: vi.fn(),
  runDoctor: vi.fn(),
  writeFile: vi.fn(),
  renderEntry: vi.fn(),
  createTrmnlMarkupPush: vi.fn(),
  validateProject: vi.fn(),
  watchEntry: vi.fn(),
  startDevPreview: vi.fn(),
  loadStillConfig: vi.fn(),
}));

vi.mock("../build.js", () => ({ buildArtifact: mocks.buildArtifact }));
vi.mock("../doctor.js", () => ({
  formatDoctorReport: mocks.formatDoctorReport,
  runDoctor: mocks.runDoctor,
}));
vi.mock("node:fs/promises", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:fs/promises")>()),
  mkdir: mocks.mkdir,
  writeFile: mocks.writeFile,
}));
vi.mock("../renderEntry.js", () => ({ renderEntry: mocks.renderEntry }));
vi.mock("@still-react/trmnl", () => ({
  createTrmnlMarkupPush: mocks.createTrmnlMarkupPush,
}));
vi.mock("../validate.js", () => ({ validateProject: mocks.validateProject }));
vi.mock("../watchEntry.js", () => ({ watchEntry: mocks.watchEntry }));
vi.mock("../devPreview.js", () => ({ startDevPreview: mocks.startDevPreview }));
vi.mock("../config.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../config.js")>()),
  loadStillConfig: mocks.loadStillConfig,
}));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.mkdir.mockResolvedValue(undefined);
  mocks.writeFile.mockResolvedValue(undefined);
  mocks.buildArtifact.mockResolvedValue({});
  mocks.formatDoctorReport.mockReturnValue("[still] mocked doctor report");
  mocks.runDoctor.mockResolvedValue({ checks: [], exitCode: 0 });
  mocks.createTrmnlMarkupPush.mockResolvedValue(undefined);
  mocks.loadStillConfig.mockResolvedValue({
    entry: "/repo/docs/Dashboard.tsx",
    layouts: {
      full: "/repo/docs/Dashboard.tsx",
      "half-horizontal": "/repo/docs/HalfHorizontal.tsx",
      "half-vertical": "/repo/docs/HalfVertical.tsx",
      quadrant: "/repo/docs/layouts/Quadrant.tsx",
    },
    schemaVersion: 1,
    configFile: "/repo/still.config.ts",
  });
  mocks.validateProject.mockResolvedValue({
    layouts: ["full", "half-horizontal", "half-vertical", "quadrant"],
    warnings: [
      { layout: "quadrant", message: "Text letterSpacing is ignored on TRMNL." },
    ],
  });
});

describe("runCommand", () => {
  it("builds locally and reports the artifact and manifest paths", async () => {
    const output = captureOutput();

    await runCommand(
      { command: "build", outputPath: "/repo/dist" },
      "/repo",
      output.io,
    );

    expect({
      buildCalls: mocks.buildArtifact.mock.calls,
      markupPushCreateCalls: mocks.createTrmnlMarkupPush.mock.calls,
      watchCalls: mocks.watchEntry.mock.calls,
      stdout: output.stdout,
      stderr: output.stderr,
    }).toMatchInlineSnapshot(`
      {
        "buildCalls": [
          [
            {
              "cwd": "/repo",
              "outputPath": "/repo/dist",
            },
          ],
        ],
        "markupPushCreateCalls": [],
        "stderr": "",
        "stdout": "[still] Wrote artifact to dist
      [still] Manifest: dist/manifest.json
      ",
        "watchCalls": [],
      }
    `);
  });

  it("reports the working directory artifact as a dot", async () => {
    const output = captureOutput();

    await runCommand(
      { command: "build", outputPath: "/repo" },
      "/repo",
      output.io,
    );

    expect(output.stdout).toMatchInlineSnapshot(`
      "[still] Wrote artifact to .
      [still] Manifest: manifest.json
      "
    `);
  });

  it("validates locally without writing, watching, or uploading", async () => {
    const output = captureOutput();

    await runCommand({ command: "validate" }, "/repo", output.io);

    expect({
      validateCalls: mocks.validateProject.mock.calls,
      mkdirCalls: mocks.mkdir.mock.calls,
      writeCalls: mocks.writeFile.mock.calls,
      markupPushCreateCalls: mocks.createTrmnlMarkupPush.mock.calls,
      watchCalls: mocks.watchEntry.mock.calls,
      stdout: output.stdout,
      stderr: output.stderr,
    }).toMatchInlineSnapshot(`
      {
        "markupPushCreateCalls": [],
        "mkdirCalls": [],
        "stderr": "[still] Warning (quadrant): Text letterSpacing is ignored on TRMNL.
      ",
        "stdout": "[still] Validated full, half-horizontal, half-vertical, quadrant.
      ",
        "validateCalls": [
          [
            {
              "cwd": "/repo",
            },
          ],
        ],
        "watchCalls": [],
        "writeCalls": [],
      }
    `);
  });

  it("prints a successful doctor report without running other commands", async () => {
    const output = captureOutput();

    const exitCode = await runCommand(
      { command: "doctor" },
      "/repo",
      output.io,
    );

    expect({
      exitCode,
      stdout: output.stdout,
      stderr: output.stderr,
      buildCalls: mocks.buildArtifact.mock.calls,
      doctorCalls: mocks.runDoctor.mock.calls,
      formatCalls: mocks.formatDoctorReport.mock.calls,
      mkdirCalls: mocks.mkdir.mock.calls,
      writeCalls: mocks.writeFile.mock.calls,
      renderCalls: mocks.renderEntry.mock.calls,
      validateCalls: mocks.validateProject.mock.calls,
      watchCalls: mocks.watchEntry.mock.calls,
      markupPushCreateCalls: mocks.createTrmnlMarkupPush.mock.calls,
    }).toMatchInlineSnapshot(`
      {
        "buildCalls": [],
        "doctorCalls": [
          [
            {
              "cwd": "/repo",
            },
          ],
        ],
        "exitCode": 0,
        "formatCalls": [
          [
            {
              "checks": [],
              "exitCode": 0,
            },
          ],
        ],
        "markupPushCreateCalls": [],
        "mkdirCalls": [],
        "renderCalls": [],
        "stderr": "",
        "stdout": "[still] mocked doctor report
      ",
        "validateCalls": [],
        "watchCalls": [],
        "writeCalls": [],
      }
    `);
  });

  it("returns a failed doctor report exit code without running other commands", async () => {
    mocks.runDoctor.mockResolvedValue({ checks: [], exitCode: 1 });
    const output = captureOutput();

    const exitCode = await runCommand(
      { command: "doctor" },
      "/repo",
      output.io,
    );

    expect({
      exitCode,
      stdout: output.stdout,
      stderr: output.stderr,
      buildCalls: mocks.buildArtifact.mock.calls,
      doctorCalls: mocks.runDoctor.mock.calls,
      formatCalls: mocks.formatDoctorReport.mock.calls,
      mkdirCalls: mocks.mkdir.mock.calls,
      writeCalls: mocks.writeFile.mock.calls,
      renderCalls: mocks.renderEntry.mock.calls,
      validateCalls: mocks.validateProject.mock.calls,
      watchCalls: mocks.watchEntry.mock.calls,
      markupPushCreateCalls: mocks.createTrmnlMarkupPush.mock.calls,
    }).toMatchInlineSnapshot(`
      {
        "buildCalls": [],
        "doctorCalls": [
          [
            {
              "cwd": "/repo",
            },
          ],
        ],
        "exitCode": 1,
        "formatCalls": [
          [
            {
              "checks": [],
              "exitCode": 1,
            },
          ],
        ],
        "markupPushCreateCalls": [],
        "mkdirCalls": [],
        "renderCalls": [],
        "stderr": "",
        "stdout": "[still] mocked doctor report
      ",
        "validateCalls": [],
        "watchCalls": [],
        "writeCalls": [],
      }
    `);
  });

  it("allows sample data in a preview, but not in a .liquid file, and says when it is used", async () => {
    mocks.renderEntry.mockResolvedValue({
      cloud: { live: [], sampled: ["useTodoist"] },
      durationMs: 11,
      markup: "<div></div>",
    });
    const output = captureOutput();

    for (const outputPath of [undefined, "/repo/out.html", "/repo/full.liquid"]) {
      await runCommand(
        {
          command: "preview",
          entryPath: "/repo/Dashboard.tsx",
          ...(outputPath === undefined ? {} : { outputPath }),
        },
        "/repo",
        output.io,
      );
    }

    expect({
      options: mocks.renderEntry.mock.calls.map((call) => call[2] as unknown),
      stderr: [...new Set(output.stderr.trim().split("\n"))],
    }).toEqual({
      options: [{ samples: true }, { samples: true }, { samples: false }],
      stderr: [
        "[still] Sample data: useTodoist. Set STILL_PREVIEW_KEY in .env to see your own.",
      ],
    });
  });

  it("writes markup and dashboard logs when preview has no output path", async () => {
    mocks.renderEntry.mockResolvedValue({
      durationMs: 11,
      logs: "dashboard log\nsecond line",
      markup: '<div class="layout layout--col"></div>',
    });
    const output = captureOutput();

    await runCommand(
      { command: "preview", entryPath: "/repo/Dashboard.tsx" },
      "/repo",
      output.io,
    );

    expect({
      renderCalls: mocks.renderEntry.mock.calls,
      mkdirCalls: mocks.mkdir.mock.calls,
      writeCalls: mocks.writeFile.mock.calls,
      stdout: output.stdout,
      stderr: output.stderr,
    }).toMatchInlineSnapshot(`
      {
        "mkdirCalls": [],
        "renderCalls": [
          [
            "/repo/Dashboard.tsx",
            "/repo",
            {
              "samples": true,
            },
          ],
        ],
        "stderr": "[still] Dashboard output:
      dashboard log
      second line
      ",
        "stdout": "<div class="layout layout--col"></div>
      ",
        "writeCalls": [],
      }
    `);
  });

  it("creates the output directory and reports a relative output path", async () => {
    mocks.renderEntry.mockResolvedValue({
      durationMs: 7,
      markup: "<div>rendered</div>",
    });
    const output = captureOutput();

    await runCommand(
      {
        command: "preview",
        entryPath: "/repo/src/Dashboard.tsx",
        outputPath: "/repo/plugin/src/full.liquid",
      },
      "/repo",
      output.io,
    );

    expect({
      mkdirCalls: mocks.mkdir.mock.calls,
      writeCalls: mocks.writeFile.mock.calls,
      markupPushCreateCalls: mocks.createTrmnlMarkupPush.mock.calls,
      stdout: output.stdout,
      stderr: output.stderr,
    }).toMatchInlineSnapshot(`
      {
        "markupPushCreateCalls": [],
        "mkdirCalls": [
          [
            "/repo/plugin/src",
            {
              "recursive": true,
            },
          ],
        ],
        "stderr": "",
        "stdout": "[still] Rendered Framework HTML in 7 ms
      [still] Output: plugin/src/full.liquid
      ",
        "writeCalls": [
          [
            "/repo/plugin/src/full.liquid",
            "<div>rendered</div>
      ",
            "utf8",
          ],
        ],
      }
    `);
  });

  it("reports the working directory itself as a dot", async () => {
    mocks.renderEntry.mockResolvedValue({
      durationMs: 3,
      markup: "<div>rendered</div>",
    });
    const output = captureOutput();

    await runCommand(
      {
        command: "preview",
        entryPath: "/repo/Dashboard.tsx",
        outputPath: "/repo",
      },
      "/repo",
      output.io,
    );

    expect(output.stdout).toMatchInlineSnapshot(`
      "[still] Rendered Framework HTML in 3 ms
      [still] Output: .
      "
    `);
  });

  it("reports dev renders and errors, then closes on SIGINT", async () => {
    let watchOptions: WatchEntryOptions | undefined;
    const close = vi.fn(async () => undefined);
    const markupPush = vi.fn();
    const markupPushClose = vi.fn();
    let writeMarkupPushLog: ((message: string) => void) | undefined;
    mocks.createTrmnlMarkupPush.mockImplementation(
      async (options: { log(message: string): void }) => {
        writeMarkupPushLog = options.log;
        return { push: markupPush, close: markupPushClose };
      },
    );
    mocks.watchEntry.mockImplementation(async (options: WatchEntryOptions) => {
      watchOptions = options;
      return { close };
    });
    const output = captureOutput();
    const previousListeners = new Set(process.listeners("SIGINT"));

    const running = runCommand(
      {
        command: "dev",
        entryPath: "/repo/src/Dashboard.tsx",
        outputPath: "/repo/plugin/src/full.liquid",
        serve: false,
      },
      "/repo",
      output.io,
    );
    await vi.waitFor(() => {
      expect(output.stdout).toContain("Watching src/Dashboard.tsx");
    });

    watchOptions?.onRender?.({
      durationMs: 13,
      logs: "dev dashboard log",
      markup: "<div>ignored by command</div>",
    });
    writeMarkupPushLog?.("[still] uploaded markup to TRMNL (204)");
    watchOptions?.onError?.(
      new CliError("Could not rerender.", {
        detail: "SyntaxError: unexpected token",
        hint: "Fix the dashboard module.",
      }),
    );
    const stop = process
      .listeners("SIGINT")
      .find((listener) => !previousListeners.has(listener));
    expect(stop).toBeDefined();
    stop?.("SIGINT");
    await running;

    expect({
      watchOptions: watchOptions === undefined
        ? undefined
        : {
            entryPath: watchOptions.entryPath,
            outputPath: watchOptions.outputPath,
            cwd: watchOptions.cwd,
            signalAborted: watchOptions.signal?.aborted,
          },
      closeCalls: close.mock.calls,
      markupPushCreateCalls: mocks.createTrmnlMarkupPush.mock.calls.map(
        ([options]) => ({ cwd: options.cwd }),
      ),
      markupPushCalls: markupPush.mock.calls,
      markupPushCloseCalls: markupPushClose.mock.calls,
      stdout: output.stdout,
      stderr: output.stderr,
    }).toMatchInlineSnapshot(`
      {
        "closeCalls": [
          [],
        ],
        "markupPushCalls": [
          [
            "/repo/plugin/src",
          ],
        ],
        "markupPushCloseCalls": [
          [],
        ],
        "markupPushCreateCalls": [
          {
            "cwd": "/repo",
          },
        ],
        "stderr": "[still] Dashboard output:
      dev dashboard log
      [still] Could not rerender.
        SyntaxError: unexpected token
      Hint: Fix the dashboard module.
      ",
        "stdout": "[still] Watching src/Dashboard.tsx
      [still] In another terminal: cd examples/plugin && trmnlp serve
      [still] Then open http://localhost:4567
      [still] Rendered Framework HTML in 13 ms
      [still] Output: plugin/src/full.liquid
      [still] uploaded markup to TRMNL (204)
      ",
        "watchOptions": {
          "cwd": "/repo",
          "entryPath": "/repo/src/Dashboard.tsx",
          "outputPath": "/repo/plugin/src/full.liquid",
          "signalAborted": true,
        },
      }
    `);
  });

  it("removes the signal listener when starting the watcher fails", async () => {
    mocks.watchEntry.mockRejectedValue(new Error("watch unavailable"));
    const output = captureOutput();
    const listenerCount = process.listenerCount("SIGINT");

    await expect(
      runCommand(
        {
          command: "dev",
          entryPath: "/repo/Dashboard.tsx",
          outputPath: "/repo/full.liquid",
          serve: false,
        },
        "/repo",
        output.io,
      ),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`[Error: watch unavailable]`);
    expect(process.listenerCount("SIGINT")).toBe(listenerCount);
  });

  it("closes cleanly when SIGINT arrives while the watcher is starting", async () => {
    const close = vi.fn(async () => undefined);
    const previousListeners = new Set(process.listeners("SIGINT"));
    mocks.watchEntry.mockImplementation(async () => {
      const stop = process
        .listeners("SIGINT")
        .find((listener) => !previousListeners.has(listener));
      stop?.("SIGINT");
      return { close };
    });
    const output = captureOutput();

    await runCommand(
      {
        command: "dev",
        entryPath: "/repo/Dashboard.tsx",
        outputPath: "/repo/full.liquid",
        serve: false,
      },
      "/repo",
      output.io,
    );

    expect({ closeCalls: close.mock.calls, stdout: output.stdout })
      .toMatchInlineSnapshot(`
        {
          "closeCalls": [
            [],
          ],
          "stdout": "[still] Watching Dashboard.tsx
        [still] In another terminal: cd examples/plugin && trmnlp serve
        [still] Then open http://localhost:4567
        ",
        }
      `);
  });
  it("serves the configured layouts and never uploads without --output", async () => {
    const close = vi.fn(async () => undefined);
    mocks.startDevPreview.mockImplementation(async () => {
      stopNextSigint();
      return { url: "http://127.0.0.1:4567/", close };
    });
    const output = captureOutput();

    await runCommand({ command: "dev", serve: true }, "/repo", output.io);

    const [options] = mocks.startDevPreview.mock.calls[0] as [Record<string, unknown>];
    expect({
      layouts: options.layouts,
      projectRoot: options.projectRoot,
      outputPath: options.outputPath,
      markupPush: options.markupPush,
      port: options.port,
      strictPort: options.strictPort,
      host: options.host,
      open: options.open,
      present: options.present,
      framework: options.framework,
      markupPushCreated: mocks.createTrmnlMarkupPush.mock.calls.length,
      closed: close.mock.calls.length,
    }).toEqual({
      layouts: {
        full: "/repo/docs/Dashboard.tsx",
        "half-horizontal": "/repo/docs/HalfHorizontal.tsx",
        "half-vertical": "/repo/docs/HalfVertical.tsx",
        quadrant: "/repo/docs/layouts/Quadrant.tsx",
      },
      projectRoot: "/repo",
      outputPath: undefined,
      markupPush: undefined,
      port: 4567,
      strictPort: false,
      host: "127.0.0.1",
      open: true,
      present: false,
      framework: { offline: false, refresh: false },
      markupPushCreated: 0,
      closed: 1,
    });
  });

  it("writes and uploads through --output while serving another entry's siblings", async () => {
    const markupPush = { push: vi.fn(), close: vi.fn() };
    mocks.createTrmnlMarkupPush.mockResolvedValue(markupPush);
    mocks.startDevPreview.mockImplementation(async () => {
      stopNextSigint();
      return { url: "http://127.0.0.1:5000/", close: async () => undefined };
    });
    const output = captureOutput();

    await runCommand(
      {
        command: "dev",
        serve: true,
        entryPath: "/repo/src/Main.tsx",
        outputPath: "/repo/plugin/full.liquid",
        port: 5000,
        host: "0.0.0.0",
        open: false,
        present: true,
        frameworkDirectory: "/repo/vendor/trmnl",
        offline: true,
      },
      "/repo",
      output.io,
    );

    const [options] = mocks.startDevPreview.mock.calls[0] as [Record<string, unknown>];
    expect({
      layouts: options.layouts,
      outputPath: options.outputPath,
      markupPush: options.markupPush === markupPush,
      port: options.port,
      strictPort: options.strictPort,
      framework: options.framework,
      markupPushClosed: markupPush.close.mock.calls.length,
    }).toEqual({
      layouts: {
        full: "/repo/src/Main.tsx",
        "half-horizontal": "/repo/src/HalfHorizontal.tsx",
        "half-vertical": "/repo/src/HalfVertical.tsx",
        quadrant: "/repo/src/Quadrant.tsx",
      },
      outputPath: "/repo/plugin/full.liquid",
      markupPush: true,
      port: 5000,
      strictPort: true,
      framework: {
        vendoredDirectory: "/repo/vendor/trmnl",
        offline: true,
        refresh: false,
      },
      markupPushClosed: 1,
    });
  });

  it("falls back to sibling layouts when an explicit entry's config cannot load", async () => {
    mocks.loadStillConfig.mockRejectedValue(
      new CliError("Could not import Still config: /repo/still.config.ts."),
    );
    mocks.startDevPreview.mockImplementation(async () => {
      stopNextSigint();
      return { url: "http://127.0.0.1:4567/", close: async () => undefined };
    });
    const output = captureOutput();

    await runCommand(
      { command: "dev", serve: true, entryPath: "/repo/src/Dashboard.tsx" },
      "/repo",
      output.io,
    );
    const withoutEntry = await runCommand(
      { command: "dev", serve: true },
      "/repo",
      captureOutput().io,
    ).catch((error: unknown) => error);

    const [options] = mocks.startDevPreview.mock.calls[0] as [Record<string, unknown>];
    expect({
      layouts: options.layouts,
      projectRoot: options.projectRoot,
      stderr: output.stderr,
      withoutEntry: (withoutEntry as Error).message,
    }).toEqual({
      layouts: {
        full: "/repo/src/Dashboard.tsx",
        "half-horizontal": "/repo/src/HalfHorizontal.tsx",
        "half-vertical": "/repo/src/HalfVertical.tsx",
        quadrant: "/repo/src/Quadrant.tsx",
      },
      projectRoot: undefined,
      stderr:
        "[still] Could not import Still config: /repo/still.config.ts.\n[still] Using the layouts next to the entry instead.\n",
      withoutEntry: "Could not import Still config: /repo/still.config.ts.",
    });
  });

  it("removes the signal listener when the preview cannot start", async () => {
    mocks.startDevPreview.mockRejectedValue(new Error("port taken"));
    const listenerCount = process.listenerCount("SIGINT");

    await expect(
      runCommand({ command: "dev", serve: true }, "/repo", captureOutput().io),
    ).rejects.toThrow("port taken");
    expect(process.listenerCount("SIGINT")).toBe(listenerCount);
  });
});

function stopNextSigint(): void {
  const listeners = process.listeners("SIGINT");
  queueMicrotask(() => listeners.at(-1)?.("SIGINT"));
}

function captureOutput(): {
  readonly stdout: string;
  readonly stderr: string;
  io: CliIo;
} {
  let stdout = "";
  let stderr = "";
  return {
    get stdout() {
      return stdout;
    },
    get stderr() {
      return stderr;
    },
    io: {
      stdout: {
        write(chunk: string | Uint8Array) {
          stdout += chunk.toString();
          return true;
        },
      },
      stderr: {
        write(chunk: string | Uint8Array) {
          stderr += chunk.toString();
          return true;
        },
      },
    },
  };
}
