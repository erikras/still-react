import { mkdir, mkdtemp, readFile, rm, stat, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LayoutPayload } from "../devServer.js";
import {
  commonDirectory,
  errorPayload,
  formatPreviewError,
  saveTime,
  startDevPreview,
  type DevPreviewHandle,
  type DevPreviewOptions,
} from "../devPreview.js";
import { CliError } from "../errors.js";
import { openEvents, type EventStream } from "./sse.js";

const cleanups: Array<() => Promise<void>> = [];

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) {
    await cleanup();
  }
});

describe("startDevPreview", () => {
  it("renders every available layout, re-renders on save, and reports save-to-repaint time", async () => {
    const project = await temporaryProject({
      "data.ts": `export const greeting = "Morning";`,
      "Dashboard.tsx": `import { greeting } from "./data.js";
export default () => <screen><text>{greeting}</text></screen>;`,
      "HalfVertical.tsx": `export default () => <screen><text>Half</text></screen>;`,
    });
    const openBrowser = vi.fn();
    const { preview, output } = await start(project, { openBrowser, open: true, present: true });
    const events = await listen(preview, "full");

    const hello = (await events.next("hello")).data as { layouts: Record<string, LayoutPayload> };
    const startup = output.stdout;
    await writeFile(join(project, "data.ts"), `export const greeting = "Evening";`);
    const update = (await events.next("layout")).data as LayoutPayload;
    await paint(preview, update);
    const latency = (await events.next("latency")).data as { totalMs: number; breakdown: string };

    expect({
      startup: startup
        .replace(preview.url, "<url>/")
        .replace(/in \d+ ms/u, "in <n> ms"),
      opened: openBrowser.mock.calls,
      layouts: Object.keys(hello.layouts).sort(),
      fullHtml: hello.layouts.full?.html,
      halfHtml: hello.layouts["half-vertical"]?.html,
      update: {
        generation: update.generation,
        text: /<span[^>]*>([^<]*)</u.exec(update.html ?? "")?.[1],
        timing: Object.keys(update.timing ?? {}).sort(),
      },
      latencyLine: /\[still\] data\.ts saved -> Full repainted in \d+ ms \(watch \d+ \+ debounce \d+ \+ render \d+ \(import \d+, renderToMarkup \d+\) \+ browser \d+ \(TRMNL runtime 9\) ms\)/u.test(
        output.stdout,
      ),
      latencyEvent: latency.totalMs >= 0 && latency.breakdown.startsWith("watch "),
      stderr: output.stderr,
    }).toEqual({
      startup: `[still] Rendered 2 of 2 layouts in <n> ms
[still] Watching . (Full, Half vertical)
[still] TRMNL Framework 3.4.7 (vendored)
[still] Preview: <url>/?present=1
`,
      opened: [[`${preview.url}?present=1`]],
      layouts: ["full", "half-vertical"],
      fullHtml: `<div class="view view--full">
<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <span class="text--base">Morning</span>
</div>
</div>`,
      halfHtml: `<div class="mashup mashup--1Lx1R">
<div class="view view--half_vertical">
<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <span class="text--base">Half</span>
</div>
</div>
<div class="view view--half_vertical still-slot" aria-hidden="true"></div>
</div>`,
      update: {
        generation: 2,
        text: "Evening",
        timing: ["detectedAt", "importMs", "renderMs", "renderStartedAt", "renderedAt", "savedAt"],
      },
      latencyLine: true,
      latencyEvent: true,
      stderr: "",
    });
  }, 30_000);

  it("keeps the last good screen under an error and recovers on the next good save", async () => {
    const project = await temporaryProject({
      "Dashboard.tsx": `export default () => <screen><text>Good</text></screen>;`,
    });
    const { preview, output } = await start(project);
    const events = await listen(preview, "full");
    await events.next("hello");

    await writeFile(
      join(project, "Dashboard.tsx"),
      `export default () => <screen><text>Broken</screen>;`,
    );
    const broken = (await events.next("layout")).data as LayoutPayload;
    await writeFile(
      join(project, "Dashboard.tsx"),
      `export default () => <screen><text>Fixed</text></screen>;`,
    );
    const fixed = (await events.next("layout")).data as LayoutPayload;
    await paint(preview, fixed);
    await vi.waitFor(() => expect(output.stdout).toContain("Fixed. Dashboard.tsx saved -> Full repainted"));

    expect({
      broken: {
        generation: broken.generation,
        keptHtmlFrom: broken.htmlGeneration,
        keptText: broken.html?.includes(">Good<"),
        message: broken.error?.message,
        where: [broken.error?.frame?.file, broken.error?.frame?.line, broken.error?.frame?.column],
        frameLines: broken.error?.frame?.lines.map((line) => line.number),
      },
      fixed: { error: fixed.error, text: fixed.html?.includes(">Fixed<") },
      terminal: output.stderr.split("\n").slice(0, 4),
    }).toEqual({
      broken: {
        generation: 2,
        keptHtmlFrom: 1,
        keptText: true,
        message: 'Unexpected closing "screen" tag does not match opening "text" tag (and 1 more)',
        // esbuild's 0-based column 43 is the "s" of "</screen>"; shown 1-based.
        where: ["Dashboard.tsx", 1, 44],
        frameLines: [1],
      },
      fixed: { error: undefined, text: true },
      terminal: [
        expect.stringMatching(/^\[still\] Full failed to render: Unexpected closing "screen" tag/u),
        "  Dashboard.tsx:1:44",
        "  > 1 | export default () => <screen><text>Broken</screen>;",
        "      |                                            ^",
      ],
    });
  }, 30_000);

  it("shows an error overlay when the very first render fails", async () => {
    const project = await temporaryProject({ "Dashboard.tsx": `export const nothing = 1;` });
    const { preview, output } = await start(project);
    const events = await listen(preview, "full");
    const hello = (await events.next("hello")).data as { layouts: Record<string, LayoutPayload> };

    expect({
      html: hello.layouts.full?.html,
      error: hello.layouts.full?.error?.message,
      hint: hello.layouts.full?.error?.hint,
      startup: output.stdout.split("\n")[0]?.replace(/\d+ ms/u, "<n> ms"),
    }).toEqual({
      html: undefined,
      error: "Dashboard entry must default-export a React component or React element.",
      hint: "Add `export default function Dashboard() { ... }` to the entry module.",
      startup: "[still] Rendered 0 of 1 layout in <n> ms",
    });
  }, 30_000);

  it("writes Liquid and uploads only when every --output target renders", async () => {
    const project = await temporaryProject({
      "Dashboard.tsx": `export default () => <screen><text>Full</text></screen>;`,
      "HalfVertical.tsx": `export default () => <screen><text>Half</text></screen>;`,
    });
    const markupPush = { push: vi.fn(), close: vi.fn() };
    const outputPath = join(project, "plugin", "full.liquid");
    const { output } = await start(project, { outputPath, markupPush });
    const written = {
      full: await readFile(outputPath, "utf8"),
      half: await readFile(join(project, "plugin", "half_vertical.liquid"), "utf8"),
    };

    await writeFile(join(project, "HalfVertical.tsx"), `export default 42;`);
    await vi.waitFor(() =>
      expect(output.stderr).toContain(
        "[still] Kept the previous Liquid files because HalfVertical.tsx did not render.",
      ),
    );

    expect({
      written,
      pushes: markupPush.push.mock.calls,
      outputLine: output.stdout.includes("[still] Output: plugin/full.liquid (+1 mashup file)"),
    }).toEqual({
      written: {
        full: `<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">\n  <span class="text--base">Full</span>\n</div>\n`,
        half: `<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">\n  <span class="text--base">Half</span>\n</div>\n`,
      },
      pushes: [[join(project, "plugin")]],
      outputLine: true,
    });
  }, 30_000);

  it("reports props TRMNL ignores once per change, in the terminal and the payload", async () => {
    const project = await temporaryProject({
      "Dashboard.tsx": `export default () => <screen><text letterSpacing={2}>a</text><text letterSpacing={2}>b</text></screen>;`,
    });
    const { preview, output } = await start(project);
    const events = await listen(preview, "full");
    const hello = (await events.next("hello")).data as { layouts: Record<string, LayoutPayload> };

    await writeFile(
      join(project, "Dashboard.tsx"),
      `export default () => <screen><text letterSpacing={2}>a</text><text letterSpacing={2}>c</text></screen>;`,
    );
    const same = (await events.next("layout")).data as LayoutPayload;
    await writeFile(
      join(project, "Dashboard.tsx"),
      `export default () => <screen><text>a</text></screen>;`,
    );
    const clean = (await events.next("layout")).data as LayoutPayload;

    expect({
      first: hello.layouts.full?.warnings,
      same: same.warnings,
      clean: clean.warnings,
      stderr: output.stderr,
    }).toEqual({
      first: [
        "Text letterSpacing is ignored on TRMNL: TRMNL sets letter spacing for each text size. (2 times)",
      ],
      same: [
        "Text letterSpacing is ignored on TRMNL: TRMNL sets letter spacing for each text size. (2 times)",
      ],
      clean: undefined,
      stderr: `[still] Full: 1 prop is ignored on TRMNL:
  Text letterSpacing is ignored on TRMNL: TRMNL sets letter spacing for each text size. (2 times)
[still] Full: every prop now reaches TRMNL.
`,
    });
  }, 30_000);

  it("reloads when a project file outside the entries' folder changes", async () => {
    const project = await temporaryProject({});
    await mkdir(join(project, "src"));
    await mkdir(join(project, "preview"));
    await writeFile(join(project, "src", "Widget.tsx"), `export const label = "before";`);
    await writeFile(
      join(project, "preview", "Dashboard.tsx"),
      `import { label } from "../src/Widget.js";
export default () => <screen><text>{label}</text></screen>;`,
    );
    const { preview } = await start(project, {
      layouts: {
        full: join(project, "preview", "Dashboard.tsx"),
        "half-horizontal": join(project, "preview", "HalfHorizontal.tsx"),
        "half-vertical": join(project, "preview", "HalfVertical.tsx"),
        quadrant: join(project, "preview", "Quadrant.tsx"),
      },
      projectRoot: project,
    });
    const events = await listen(preview, "full");
    const first = (await events.next("hello")).data as { layouts: Record<string, LayoutPayload> };

    await writeFile(join(project, "src", "Widget.tsx"), `export const label = "after";`);
    const update = (await events.next("layout")).data as LayoutPayload;

    expect({
      first: first.layouts.full?.html?.includes(">before<"),
      update: update.html?.includes(">after<"),
    }).toEqual({ first: true, update: true });
  }, 30_000);

  it("re-renders on a timer and repaints only the layouts that changed", async () => {
    const project = await temporaryProject({
      "status.txt": "Calm",
      "Dashboard.tsx": `import { readFileSync } from "node:fs";
export default () => <screen><text>{readFileSync(new URL("./status.txt", import.meta.url), "utf8")}</text></screen>;`,
      "HalfVertical.tsx": `export default () => <screen><text>Half</text></screen>;`,
    });
    const { preview, output } = await start(project, { rerenderMs: 50 });
    const events = await listen(preview, "full");
    const first = (await events.next("hello")).data as { layouts: Record<string, LayoutPayload> };

    // .txt is not a source file, so only the timer can pick this up.
    await writeFile(join(project, "status.txt"), "Busy");
    const update = (await events.next("layout")).data as LayoutPayload;
    await vi.waitFor(() => expect(output.stdout).toContain("Re-rendered"));

    expect({
      first: first.layouts.full?.html?.includes(">Calm<"),
      update: { layout: update.layout, busy: update.html?.includes(">Busy<") },
      log: output.stdout.match(/\[still\] Re-render.*/gu),
      stderr: output.stderr,
    }).toEqual({
      first: true,
      update: { layout: "full", busy: true },
      log: ["[still] Re-rendering every 0.05 s", "[still] Re-rendered: Full changed"],
      stderr: "",
    });
  }, 30_000);

  it("sends every screen of an entry that exports an array, and keeps them under an error", async () => {
    const project = await temporaryProject({
      "Dashboard.tsx": `const slide = (text: string) => () => <screen><text>{text}</text></screen>;
export default [slide("Hello"), slide("World")];`,
    });
    const { preview } = await start(project);
    const events = await listen(preview, "full");
    const text = (html: string | undefined) => /<span[^>]*>([^<]*)</u.exec(html ?? "")?.[1];

    const hello = (await events.next("hello")).data as { layouts: Record<string, LayoutPayload> };
    await writeFile(
      join(project, "Dashboard.tsx"),
      `const slide = (text: string) => () => <screen><text>{text}</text></screen>;
export default [slide("Hello"), slide("again"), slide("World")];`,
    );
    const update = (await events.next("layout")).data as LayoutPayload;
    await writeFile(join(project, "Dashboard.tsx"), `export default [() => { throw new Error("Broken slide"); }];`);
    const broken = (await events.next("layout")).data as LayoutPayload;

    expect({
      first: { html: text(hello.layouts.full?.html), screens: hello.layouts.full?.screens?.map(text) },
      update: { html: text(update.html), screens: update.screens?.map(text) },
      broken: { error: broken.error?.message, screens: broken.screens?.map(text) },
      wrapped: update.screens?.every((html) => html.startsWith('<div class="view view--full">')),
    }).toEqual({
      first: { html: "Hello", screens: ["Hello", "World"] },
      update: { html: "Hello", screens: ["Hello", "again", "World"] },
      broken: { error: "Broken slide", screens: ["Hello", "again", "World"] },
      wrapped: true,
    });
  }, 30_000);

  it("sends speaker notes with hello and again when the notes file is saved", async () => {
    const project = await temporaryProject({
      "Dashboard.tsx": `export default [() => <screen><text>One</text></screen>, () => <screen><text>Two</text></screen>];`,
      "NOTES.md": "## 1. Open\n\nHello.\n",
    });
    const { preview, output } = await start(project, { notesPath: join(project, "NOTES.md") });
    const events = await listen(preview, "full");

    const hello = (await events.next("hello")).data as { notes: unknown };
    await writeFile(join(project, "NOTES.md"), "## 1. Open\n\nHello.\n\n## 2. Close\n\nBye.\n");
    const saved = (await events.next("notes")).data;
    const page = await fetch(`${preview.url}speaker`);

    expect({
      hello: hello.notes,
      saved,
      speaker: { status: page.status, title: /<title>([^<]*)</u.exec(await page.text())?.[1] },
      logged: output.stdout.includes(`[still] Speaker view: ${preview.url}speaker`),
    }).toEqual({
      hello: { file: "NOTES.md", screens: { 1: { title: "Open", html: "<p>Hello.</p>" } } },
      saved: {
        file: "NOTES.md",
        screens: {
          1: { title: "Open", html: "<p>Hello.</p>" },
          2: { title: "Close", html: "<p>Bye.</p>" },
        },
      },
      speaker: { status: 200, title: "Speaker view - Dashboard.tsx" },
      logged: true,
    });
  }, 30_000);

  it("refuses to start when the notes file is missing", async () => {
    const project = await temporaryProject({ "Dashboard.tsx": "export default () => <screen />;" });
    const error = await start(project, { notesPath: join(project, "NOTES.md") }).catch(
      (caught: unknown) => caught,
    );
    expect(error).toBeInstanceOf(CliError);
    expect((error as CliError).message).toBe("Could not read the notes file NOTES.md.");
  }, 30_000);

  it("refuses to start without a Full entry", async () => {
    const project = await temporaryProject({});
    const error = await start(project).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(CliError);
    expect((error as CliError).message).toMatch(/^Dashboard entry does not exist: /u);
  });
});

describe("dev preview helpers", () => {
  it("dates a change by the saved file's mtime unless the clock looks wrong", async () => {
    const project = await temporaryProject({ "a.ts": "", "b.ts": "" });
    const a = join(project, "a.ts");
    const b = join(project, "b.ts");
    await utimes(a, new Date(10_000), new Date(10_000));
    await utimes(b, new Date(10_250), new Date(10_250));
    const bMtime = (await stat(b)).mtimeMs;

    expect({
      newest: await saveTime({ paths: [a, b], firstEventAt: 10_300 }, 20_000),
      stale: await saveTime({ paths: [a], firstEventAt: 50_000 }, 60_000),
      future: await saveTime({ paths: [b], firstEventAt: 10_300 }, 10_000),
      missing: await saveTime({ paths: [join(project, "gone.ts")], firstEventAt: 7 }, 9),
      none: await saveTime({ paths: [], firstEventAt: 7 }, 9),
    }).toEqual({ newest: bMtime, stale: 50_000, future: 10_300, missing: 7, none: 7 });
  });

  it("finds the directory that holds every layout", () => {
    expect({
      same: commonDirectory(["/repo/docs", "/repo/docs"]),
      nested: commonDirectory(["/repo/docs", "/repo/docs/mashups"]),
      siblings: commonDirectory(["/repo/docs/a", "/repo/docs/b"]),
      prefix: commonDirectory(["/repo/doc", "/repo/docs"]),
      root: commonDirectory(["/a", "/b"]),
    }).toEqual({
      same: "/repo/docs",
      nested: "/repo/docs",
      siblings: "/repo/docs",
      prefix: "/repo",
      root: "/",
    });
  });

  it("turns failures into overlay payloads with project-only code frames", async () => {
    const project = await temporaryProject({
      "Dashboard.tsx": "line one\n\tline two\nline three\nline four\nline five\n",
    });
    const file = join(project, "Dashboard.tsx");
    const transform = await errorPayload(
      new CliError(`Could not render "Dashboard.tsx": Transform failed with 1 error:\n${file}:2:1: ERROR: Unexpected "}"`, {
        detail: `${file}:2:1: ERROR: Unexpected "}"`,
        hint: "Fix it.",
      }),
      project,
      project,
    );
    const runtime = new Error("boom");
    runtime.stack = `Error: boom\n    at f (/elsewhere/node_modules/lib/index.js:1:1)\n    at Dashboard (file://${file}:4:3)`;
    const stack = await errorPayload(runtime, project, project);
    const internal = await errorPayload(
      new CliError('Could not render "Dashboard.tsx": Renderer exited with code 7.'),
      project,
      project,
    );
    const outside = await errorPayload(new Error(`at /etc/hosts.ts:1:1`), project, project);

    expect({
      transform,
      stackFrame: { file: stack.frame?.file, line: stack.frame?.line, column: stack.frame?.column },
      internal,
      outsideFrame: outside.frame,
      terminal: formatPreviewError("Full", transform),
      noFrame: formatPreviewError("Quadrant", {
        message: "boom",
        detail: "at Dashboard (/p/Dashboard.tsx)\nat run (node:internal/x:1:1)\nat lib (/p/node_modules/x.js:1:1)",
      }),
    }).toEqual({
      transform: {
        message: 'Unexpected "}"',
        detail: `${file}:2:1: ERROR: Unexpected "}"`,
        hint: "Fix it.",
        frame: {
          file: "Dashboard.tsx",
          line: 2,
          column: 2,
          lines: [
            { number: 1, text: "line one" },
            { number: 2, text: "  line two" },
            { number: 3, text: "line three" },
            { number: 4, text: "line four" },
          ],
        },
      },
      stackFrame: { file: "Dashboard.tsx", line: 4, column: 3 },
      internal: { message: "Renderer exited with code 7." },
      outsideFrame: undefined,
      terminal: [
        '[still] Full failed to render: Unexpected "}"',
        "  Dashboard.tsx:2:2",
        "    1 | line one",
        "  > 2 |   line two",
        "      |  ^",
        "    3 | line three",
        "    4 | line four",
        "Hint: Fix it.",
      ].join("\n"),
      noFrame: "[still] Quadrant failed to render: boom\n  at Dashboard (/p/Dashboard.tsx)",
    });
  });
});

async function temporaryProject(files: Record<string, string>): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), "still-preview-"));
  cleanups.push(() => rm(directory, { recursive: true, force: true }));
  await Promise.all(
    Object.entries(files).map(([name, source]) => writeFile(join(directory, name), source)),
  );
  return directory;
}

async function start(
  project: string,
  overrides: Partial<DevPreviewOptions> = {},
): Promise<{ preview: DevPreviewHandle; output: { stdout: string; stderr: string } }> {
  const framework = join(project, ".framework");
  await mkdir(framework, { recursive: true });
  await writeFile(join(framework, "plugins.css"), ".screen{}");
  await writeFile(join(framework, "plugins.js"), "window.__TRMNL_BUILD__ = 'plugins.js v3.4.7';");
  const output = { stdout: "", stderr: "" };
  const preview = await startDevPreview({
    cwd: project,
    layouts: {
      full: join(project, "Dashboard.tsx"),
      "half-horizontal": join(project, "HalfHorizontal.tsx"),
      "half-vertical": join(project, "HalfVertical.tsx"),
      quadrant: join(project, "Quadrant.tsx"),
    },
    port: 0,
    host: "127.0.0.1",
    open: false,
    framework: { vendoredDirectory: framework },
    io: {
      stdout: { write: (chunk: string) => ((output.stdout += chunk), true) },
      stderr: { write: (chunk: string) => ((output.stderr += chunk), true) },
    },
    ...overrides,
  });
  cleanups.push(() => preview.close());
  return { preview, output };
}

async function listen(preview: DevPreviewHandle, layout: string): Promise<EventStream> {
  const events = await openEvents(`${preview.url}__still/events?client=test&layout=${layout}`);
  cleanups.push(events.close);
  return events;
}

async function paint(preview: DevPreviewHandle, payload: LayoutPayload): Promise<void> {
  const response = await fetch(`${preview.url}__still/painted`, {
    method: "POST",
    body: JSON.stringify({
      client: "test",
      layout: payload.layout,
      generation: payload.generation,
      clientMs: 5,
      runtimeMs: 9,
    }),
  });
  await response.text();
}
