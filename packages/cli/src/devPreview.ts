import { spawn } from "node:child_process";
import { realpathSync, watch, type FSWatcher } from "node:fs";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { basename, dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import type { TrmnlMarkupPush } from "@still-react/trmnl";
import { describeCloudData } from "./cloudPreview.js";
import type { StillLayoutName } from "./config.js";
import {
  startPreviewServer,
  type LayoutPayload,
  type PaintReport,
  type PreviewServer,
  type RenderErrorFrame,
  type RenderErrorPayload,
} from "./devServer.js";
import { CliError, formatError } from "./errors.js";
import { PREVIEW_LAYOUTS, wrapLayoutMarkup } from "./previewMarkup.js";
import { createRenderHost, type HostRenderedMarkup, type RenderHost } from "./renderHost.js";
import { parseSpeakerNotes, type SpeakerNotes } from "./speakerNotes.js";
import { loadFrameworkAssets, type LoadFrameworkOptions } from "./trmnlFramework.js";
import { renderTargets } from "./watchEntry.js";
import { watchSources, type SourceChange, type SourceWatchHandle } from "./watchSources.js";

/** Short enough to feel instant, long enough to fold an editor's atomic save. */
export const PREVIEW_DEBOUNCE_MS = 20;
const PAINT_REPORT_TIMEOUT_MS = 3_000;
const CODE_FRAME_CONTEXT = 2;

export interface DevPreviewIo {
  stdout: Pick<NodeJS.WriteStream, "write">;
  stderr: Pick<NodeJS.WriteStream, "write">;
}

export interface DevPreviewOptions {
  cwd: string;
  /** Resolved entry per layout; full must exist, others are optional. */
  layouts: Record<StillLayoutName, string>;
  /**
   * The project directory (where still.config lives). It is watched and its
   * modules re-imported on each save, so edits outside the entries' own
   * folder still reload. Defaults to the folder holding the entries.
   */
  projectRoot?: string;
  /** When set, also write plugin Liquid here (and let markupPush upload it). */
  outputPath?: string;
  markupPush?: TrmnlMarkupPush;
  port: number;
  host: string;
  strictPort?: boolean;
  open: boolean;
  present?: boolean;
  framework: LoadFrameworkOptions;
  io: DevPreviewIo;
  signal?: AbortSignal;
  debounceMs?: number;
  /**
   * Also re-render this often without a save, so data hooks fetch again.
   * Layouts whose markup did not change are not repainted.
   */
  rerenderMs?: number;
  /** Markdown whose "## 1." section holds screen 1's notes, for /speaker. */
  notesPath?: string;
  renderTimeoutMs?: number;
  openBrowser?: (url: string) => void;
}

export interface DevPreviewHandle {
  url: string;
  close(): Promise<void>;
}

interface LayoutEntry {
  name: StillLayoutName;
  label: string;
  entryPath: string;
}

interface PendingPaint {
  label: string;
  files: string;
  fixed: boolean;
  savedAt: number;
  detectedAt: number;
  renderStartedAt: number;
  renderedAt: number;
  importMs: number;
  renderMs: number;
  timer: NodeJS.Timeout;
}

/**
 * still dev's browser preview: one watcher, one long-lived renderer, and a
 * local server that pushes each layout's Framework HTML to the browser.
 */
export async function startDevPreview(
  options: DevPreviewOptions,
): Promise<DevPreviewHandle> {
  const { cwd, io } = options;
  const entries = await availableLayouts(options.layouts);
  const fullEntry = entries.find((entry) => entry.name === "full");
  if (fullEntry === undefined) {
    throw new CliError(`Dashboard entry does not exist: ${options.layouts.full}`, {
      hint: "Pass the path to a .tsx, .ts, .jsx, or .js module, or set entry in still.config.ts.",
    });
  }
  const root = commonDirectory([
    ...entries.map((entry) => dirname(entry.entryPath)),
    ...(options.projectRoot === undefined ? [] : [options.projectRoot]),
  ]);
  const latest = new Map<StillLayoutName, LayoutPayload>();
  const pendingPaints = new Map<string, PendingPaint>();
  let server: PreviewServer | undefined;
  let watcher: SourceWatchHandle | undefined;
  let host: RenderHost | undefined;
  let rerenderTimer: NodeJS.Timeout | undefined;
  let notesWatcher: FSWatcher | undefined;
  let notesTimer: NodeJS.Timeout | undefined;
  let started = false;

  try {
    host = createRenderHost({
      cwd,
      root,
      // --output files can be uploaded to a device.
      samples: options.outputPath === undefined,
      ...(options.renderTimeoutMs === undefined ? {} : { timeoutMs: options.renderTimeoutMs }),
      onLog(text) {
        io.stderr.write(`[still] Dashboard output: ${text.trimEnd()}\n`);
      },
    });
    const [framework] = await Promise.all([
      loadFrameworkAssets({
        ...options.framework,
        log: (message) => io.stdout.write(`${message}\n`),
      }),
      host.warm().catch(() => undefined),
    ]);
    if (framework.warning !== undefined) {
      io.stderr.write(`[still] ${framework.warning}\n`);
    }

    server = await startPreviewServer({
      port: options.port,
      host: options.host,
      ...(options.strictPort === undefined ? {} : { strictPort: options.strictPort }),
      framework,
      page: {
        title: displayPath(fullEntry.entryPath, cwd),
        layouts: PREVIEW_LAYOUTS.map((layout) => ({
          name: layout.name,
          label: layout.label,
          shortLabel: layout.shortLabel,
          width: layout.width,
          height: layout.height,
          available: entries.some((entry) => entry.name === layout.name),
          file: displayPath(options.layouts[layout.name], cwd),
        })),
        framework: {
          source: framework.source,
          ...(framework.version === undefined ? {} : { version: framework.version }),
          ...(framework.warning === undefined ? {} : { warning: framework.warning }),
        },
      },
      onPainted: reportPaint,
    });
    if (options.notesPath !== undefined) {
      server.publishNotes(await readNotes(options.notesPath));
      notesWatcher = watchNotes(options.notesPath);
    }

    const startedAt = performance.now();
    watcher = await watchSources({
      entryPath: fullEntry.entryPath,
      directory: root,
      ...(options.outputPath === undefined ? {} : { ignoredPaths: [options.outputPath] }),
      debounceMs: options.debounceMs ?? PREVIEW_DEBOUNCE_MS,
      ...(options.signal === undefined ? {} : { signal: options.signal }),
      run: renderChange,
      onError(error) {
        io.stderr.write(`${formatError(error)}\n`);
      },
    });
    started = true;
    if (options.rerenderMs !== undefined) {
      rerenderTimer = setInterval(() => {
        // Nobody to show it to and no --output to write: skip the fetches.
        if (server?.clientCount() !== 0 || options.outputPath !== undefined) {
          watcher?.rerun();
        }
      }, options.rerenderMs);
      rerenderTimer.unref();
    }

    const failed = entries.filter((entry) => latest.get(entry.name)?.error !== undefined);
    io.stdout.write(
      `[still] Rendered ${entries.length - failed.length} of ${entries.length} layout${entries.length === 1 ? "" : "s"} in ${Math.round(performance.now() - startedAt)} ms\n`,
    );
    io.stdout.write(`[still] Watching ${displayPath(root, cwd)} (${entries.map((entry) => entry.label).join(", ")})\n`);
    if (options.rerenderMs !== undefined) {
      io.stdout.write(`[still] Re-rendering every ${options.rerenderMs / 1000} s\n`);
    }
    io.stdout.write(
      `[still] TRMNL Framework${framework.version === undefined ? "" : ` ${framework.version}`} (${framework.source})\n`,
    );
    const pageUrl = options.present === true ? `${server.url}?present=1` : server.url;
    io.stdout.write(`[still] Preview: ${pageUrl}\n`);
    if (options.notesPath !== undefined) {
      io.stdout.write(`[still] Speaker view: ${server.url}speaker\n`);
    }
    if (options.open) {
      (options.openBrowser ?? openBrowser)(pageUrl);
    }
  } catch (error) {
    await closeAll();
    throw error;
  }

  return { url: server.url, close: closeAll };

  async function closeAll(): Promise<void> {
    clearInterval(rerenderTimer);
    clearTimeout(notesTimer);
    notesWatcher?.close();
    for (const pending of pendingPaints.values()) {
      clearTimeout(pending.timer);
    }
    pendingPaints.clear();
    await watcher?.close();
    await server?.close();
    await host?.close();
  }

  async function readNotes(path: string): Promise<SpeakerNotes> {
    let source: string;
    try {
      source = await readFile(path, "utf8");
    } catch (error) {
      throw new CliError(`Could not read the notes file ${displayPath(path, cwd)}.`, {
        cause: error,
        hint: 'Pass --notes with a Markdown file whose "## 1." heading starts screen 1\'s notes.',
      });
    }
    return { file: displayPath(path, cwd), screens: parseSpeakerNotes(source) };
  }

  // The directory, not the file: editors save by replacing the file.
  function watchNotes(path: string): FSWatcher {
    const name = basename(path);
    return watch(dirname(path), (_event, filename) => {
      if (filename !== name) {
        return;
      }
      clearTimeout(notesTimer);
      notesTimer = setTimeout(() => {
        readNotes(path).then(
          (notes) => {
            server?.publishNotes(notes);
            io.stdout.write(`[still] ${name} saved -> speaker notes updated\n`);
          },
          (error: unknown) => io.stderr.write(`${formatError(error)}\n`),
        );
      }, options.debounceMs ?? PREVIEW_DEBOUNCE_MS);
    });
  }

  async function renderChange(
    change: SourceChange | undefined,
    signal: AbortSignal,
  ): Promise<void> {
    const activeHost = host as RenderHost;
    const activeServer = server as PreviewServer;
    const generation = activeHost.nextGeneration();
    const detectedAt = change?.firstEventAt ?? Date.now();
    const savedAt = change === undefined ? detectedAt : await saveTime(change);
    const files = change === undefined ? "" : changedFiles(change);
    // A timed re-render stays quiet unless a layout comes out different.
    const timed = change === undefined && started;
    const changed: string[] = [];
    if (!timed) {
      activeServer.broadcast("rendering", { generation });
    }

    const viewed = activeServer.viewedLayouts();
    const ordered = [...entries].sort(
      (left, right) => Number(viewed.has(right.name)) - Number(viewed.has(left.name)),
    );
    const results = new Map<string, HostRenderedMarkup | Error>();
    const reported = new Set<string>();

    for (const entry of ordered) {
      if (signal.aborted) {
        return;
      }
      const renderStartedAt = Date.now();
      const result = await renderOnce(entry.entryPath);
      const renderedAt = Date.now();
      const previous = latest.get(entry.name);

      if (result instanceof Error) {
        const error = await errorPayload(result, root, cwd);
        if (timed && previous?.error?.message === error.message) {
          continue;
        }
        // One broken shared module fails every layout; say it once.
        if (!reported.has(error.message)) {
          reported.add(error.message);
          io.stderr.write(`${formatPreviewError(entry.label, error)}\n`);
        }
        publish({
          layout: entry.name,
          generation,
          ...(previous?.html === undefined
            ? {}
            : { html: previous.html, htmlGeneration: previous.htmlGeneration as number }),
          ...(previous?.screens === undefined ? {} : { screens: previous.screens }),
          ...(previous?.warnings === undefined ? {} : { warnings: previous.warnings }),
          ...(previous?.dataNotes === undefined ? {} : { dataNotes: previous.dataNotes }),
          error,
        });
        changed.push(entry.label);
        continue;
      }

      if (result.logs !== undefined) {
        io.stderr.write(`[still] ${entry.label} output:\n${result.logs}\n`);
      }
      const timing = {
        savedAt,
        detectedAt,
        renderStartedAt,
        renderedAt,
        importMs: result.importMs,
        renderMs: result.durationMs,
      };
      const warnings = result.warnings ?? [];
      const dataNotes = result.cloud === undefined ? [] : describeCloudData(result.cloud);
      const sameDataNotes = dataNotes.join("\n") === (previous?.dataNotes ?? []).join("\n");
      const html = wrapLayoutMarkup(result.markup, entry.name);
      const screens = result.screens?.map((markup) => wrapLayoutMarkup(markup, entry.name));
      const sameWarnings = warnings.join("\n") === (previous?.warnings ?? []).join("\n");
      if (
        timed &&
        previous?.error === undefined &&
        previous?.html === html &&
        sameScreens(previous.screens, screens) &&
        sameWarnings &&
        sameDataNotes
      ) {
        continue;
      }
      // Say it when the set changes, not on every save.
      if (!sameWarnings) {
        io.stderr.write(`${formatIgnoredProps(entry.label, warnings)}\n`);
      }
      if (!sameDataNotes) {
        for (const note of dataNotes) {
          io.stdout.write(`[still] ${entry.label}: ${note}\n`);
        }
      }
      publish({
        layout: entry.name,
        generation,
        html,
        ...(screens === undefined ? {} : { screens }),
        htmlGeneration: generation,
        timing,
        ...(warnings.length === 0 ? {} : { warnings }),
        ...(dataNotes.length === 0 ? {} : { dataNotes }),
      });
      changed.push(entry.label);
      if (change !== undefined) {
        awaitPaint(entry, generation, {
          ...timing,
          label: entry.label,
          files,
          fixed: previous?.error !== undefined,
        });
      }
    }

    if (timed && changed.length > 0) {
      io.stdout.write(`[still] Re-rendered: ${changed.join(", ")} changed\n`);
    }
    if (options.outputPath !== undefined && !signal.aborted && (!timed || changed.length > 0)) {
      await writeLiquid(options.outputPath, results, renderOnce);
    }

    function renderOnce(entryPath: string): Promise<HostRenderedMarkup | Error> {
      const cached = results.get(entryPath);
      if (cached !== undefined) {
        return Promise.resolve(cached);
      }
      return activeHost.render(entryPath, generation).then(
        (rendered) => {
          results.set(entryPath, rendered);
          return rendered;
        },
        (error: unknown) => {
          const failure = error instanceof Error ? error : new Error(String(error));
          results.set(entryPath, failure);
          return failure;
        },
      );
    }
  }

  function publish(payload: LayoutPayload): void {
    latest.set(payload.layout, payload);
    server?.publishLayout(payload);
  }

  function awaitPaint(
    entry: LayoutEntry,
    generation: number,
    pending: Omit<PendingPaint, "timer">,
  ): void {
    const key = `${entry.name}:${generation}`;
    const viewed = server?.viewedLayouts().has(entry.name) === true;
    if (!viewed) {
      // Layouts nobody is looking at render quietly; with no browser at all,
      // still report the Full render so the terminal shows progress.
      if (entry.name === "full" && server?.clientCount() === 0) {
        io.stdout.write(`${renderedLine(pending)} (no browser connected)\n`);
      }
      return;
    }
    const timer = setTimeout(() => {
      pendingPaints.delete(key);
      io.stdout.write(`${renderedLine(pending)} (no repaint reported)\n`);
    }, PAINT_REPORT_TIMEOUT_MS);
    timer.unref();
    pendingPaints.set(key, { ...pending, timer });
  }

  function reportPaint(report: PaintReport): void {
    const key = `${report.layout}:${report.generation}`;
    const pending = pendingPaints.get(key);
    if (pending === undefined) {
      return;
    }
    pendingPaints.delete(key);
    clearTimeout(pending.timer);
    const totalMs = Math.max(0, Math.round(report.receivedAt - pending.savedAt));
    const parts = {
      watch: Math.max(0, Math.round(pending.detectedAt - pending.savedAt)),
      debounce: Math.max(0, Math.round(pending.renderStartedAt - pending.detectedAt)),
      render: Math.round(pending.renderedAt - pending.renderStartedAt),
      browser: Math.max(0, Math.round(report.receivedAt - pending.renderedAt)),
    };
    const runtime =
      report.runtimeMs === undefined ? "" : ` (TRMNL runtime ${Math.round(report.runtimeMs)})`;
    const breakdown = `watch ${parts.watch} + debounce ${parts.debounce} + render ${parts.render} (import ${pending.importMs}, renderToMarkup ${pending.renderMs}) + browser ${parts.browser}${runtime} ms`;
    io.stdout.write(
      `[still] ${pending.fixed ? "Fixed. " : ""}${pending.files} saved -> ${pending.label} repainted in ${totalMs} ms (${breakdown})\n`,
    );
    server?.broadcast("latency", {
      layout: report.layout,
      generation: report.generation,
      totalMs,
      breakdown: `${breakdown}. Browser time includes SSE delivery, TRMNL's runtime, and the paint.`,
    });
  }

  async function writeLiquid(
    outputPath: string,
    results: Map<string, HostRenderedMarkup | Error>,
    renderOnce: (entryPath: string) => Promise<HostRenderedMarkup | Error>,
  ): Promise<void> {
    try {
      const targets = await renderTargets(fullEntry!.entryPath, outputPath);
      const rendered = [];
      for (const target of targets) {
        const result = await renderOnce(target.entryPath);
        if (result instanceof Error) {
          if (!entries.some((entry) => entry.entryPath === target.entryPath)) {
            io.stderr.write(`${formatError(result)}\n`);
          }
          io.stderr.write(
            `[still] Kept the previous Liquid files because ${displayPath(target.entryPath, cwd)} did not render.\n`,
          );
          return;
        }
        rendered.push({ outputPath: target.outputPath, markup: result.markup });
      }
      await mkdir(dirname(outputPath), { recursive: true });
      await Promise.all(
        rendered.map((target) => writeFile(target.outputPath, `${target.markup}\n`, "utf8")),
      );
      io.stdout.write(
        `[still] Output: ${displayPath(outputPath, cwd)}${rendered.length > 1 ? ` (+${rendered.length - 1} mashup file${rendered.length === 2 ? "" : "s"})` : ""}\n`,
      );
      options.markupPush?.push(dirname(outputPath));
    } catch (error) {
      io.stderr.write(`${formatError(error)}\n`);
    }
  }
}

export function formatIgnoredProps(label: string, warnings: readonly string[]): string {
  if (warnings.length === 0) {
    return `[still] ${label}: every prop now reaches TRMNL.`;
  }
  return [
    `[still] ${label}: ${warnings.length === 1 ? "1 prop is" : `${warnings.length} props are`} ignored on TRMNL:`,
    ...warnings.map((warning) => `  ${warning}`),
  ].join("\n");
}

function sameScreens(
  left: readonly string[] | undefined,
  right: readonly string[] | undefined,
): boolean {
  return (
    left?.length === right?.length &&
    (left ?? []).every((screen, index) => screen === right?.[index])
  );
}

function renderedLine(pending: Omit<PendingPaint, "timer">): string {
  return `[still] ${pending.fixed ? "Fixed. " : ""}${pending.files} saved -> ${pending.label} rendered in ${Math.round(pending.renderedAt - pending.savedAt)} ms (render ${Math.round(pending.renderedAt - pending.renderStartedAt)}, renderToMarkup ${pending.renderMs})`;
}

async function availableLayouts(
  layouts: Record<StillLayoutName, string>,
): Promise<LayoutEntry[]> {
  const entries: LayoutEntry[] = [];
  for (const layout of PREVIEW_LAYOUTS) {
    const entryPath = resolve(layouts[layout.name]);
    try {
      if ((await stat(entryPath)).isFile()) {
        entries.push({ name: layout.name, label: layout.label, entryPath });
      }
    } catch {
      // Mashup sizes are optional; a missing full entry is reported by the caller.
    }
  }
  return entries;
}

/**
 * The file save time: the newest mtime among the changed files, unless the
 * filesystem clock looks unusable (coarse timestamps, restored files), in
 * which case the watcher's first event time stands in.
 */
export async function saveTime(change: SourceChange, now = Date.now()): Promise<number> {
  const times = await Promise.all(
    change.paths.map((path) =>
      stat(path).then(
        (fileStat) => fileStat.mtimeMs,
        () => undefined,
      ),
    ),
  );
  const plausible = times.filter(
    (time): time is number =>
      time !== undefined && time >= change.firstEventAt - 1_000 && time <= now,
  );
  return plausible.length === 0 ? change.firstEventAt : Math.max(...plausible);
}

export function commonDirectory(directories: readonly string[]): string {
  const [first, ...rest] = directories.map((directory) => resolve(directory));
  let common = first as string;
  for (const directory of rest) {
    while (
      common !== directory &&
      !directory.startsWith(common.endsWith(sep) ? common : `${common}${sep}`)
    ) {
      const parent = dirname(common);
      if (parent === common) {
        return common;
      }
      common = parent;
    }
  }
  return common;
}

function changedFiles(change: SourceChange): string {
  const names = change.paths.map((path) => basename(path));
  if (names.length === 0) {
    return "Source";
  }
  return names.length <= 2 ? names.join(", ") : `${names[0]} and ${names.length - 1} more`;
}

const LOCATION_PATTERN =
  /(file:\/\/[^\s()'"`]+?|(?:[A-Za-z]:)?[\\/][^\s:()'"`]+?\.(?:tsx|ts|jsx|js|mts|cts|mjs|cjs)):(\d+)(?::(\d+))?/gu;

/** Turns a render failure into what the browser overlay shows. */
export async function errorPayload(
  error: Error,
  root: string,
  cwd: string,
): Promise<RenderErrorPayload> {
  const cliError = error instanceof CliError ? error : undefined;
  const message = cleanMessage(
    /^Could not render "[^"]*": ([\s\S]*)$/u.exec(error.message)?.[1] ?? error.message,
  );
  // A CliError's own stack points into Still, never at the dashboard.
  const frame = await codeFrame(
    `${error.message}\n${cliError === undefined ? (error.stack ?? "") : (cliError.detail ?? "")}`,
    root,
    cwd,
  );
  return {
    message,
    ...(cliError?.detail === undefined ? {} : { detail: cliError.detail }),
    ...(cliError?.hint === undefined ? {} : { hint: cliError.hint }),
    ...(frame === undefined ? {} : { frame }),
  };
}

/**
 * Drops esbuild's "Transform failed" preamble and file paths; the location is
 * shown separately. Keeps the first error and counts the rest.
 */
function cleanMessage(message: string): string {
  if (!/^Transform failed with \d+ errors?:/u.test(message)) {
    return message.trim();
  }
  const errors = [...message.matchAll(/^(?:[^\n]*?:\d+:\d+: )?ERROR: (.*)$/gmu)].map(
    (match) => match[1] as string,
  );
  if (errors.length === 0) {
    return message.trim();
  }
  return errors.length === 1
    ? errors[0] as string
    : `${errors[0] as string} (and ${errors.length - 1} more)`;
}

/**
 * The terminal twin of the browser overlay: message, location, code frame,
 * and hint. The full stack only appears when there is no frame to show.
 */
export function formatPreviewError(label: string, payload: RenderErrorPayload): string {
  const lines = [`[still] ${label} failed to render: ${payload.message}`];
  const frame = payload.frame;
  if (frame !== undefined) {
    lines.push(`  ${frame.file}:${frame.line}${frame.column === undefined ? "" : `:${frame.column}`}`);
    const width = String(frame.lines.at(-1)?.number ?? frame.line).length;
    for (const line of frame.lines) {
      const marker = line.number === frame.line ? ">" : " ";
      lines.push(`  ${marker} ${String(line.number).padStart(width)} | ${line.text}`);
      if (line.number === frame.line && frame.column !== undefined) {
        lines.push(`    ${" ".repeat(width)} | ${" ".repeat(frame.column - 1)}^`);
      }
    }
  } else if (payload.detail !== undefined) {
    const detail = payload.detail
      .split("\n")
      .filter((line) => !/node_modules|node:internal/u.test(line))
      .join("\n")
      .trim();
    if (detail.length > 0) {
      lines.push(...detail.split("\n").map((line) => `  ${line}`));
    }
  }
  if (payload.hint !== undefined) {
    lines.push(`Hint: ${payload.hint}`);
  }
  return lines.join("\n");
}

async function codeFrame(
  text: string,
  root: string,
  cwd: string,
): Promise<RenderErrorFrame | undefined> {
  for (const match of text.matchAll(LOCATION_PATTERN)) {
    const location = match[1] as string;
    let path: string;
    try {
      path = location.startsWith("file://") ? fileURLToPath(location.replace(/\?.*$/u, "")) : location;
    } catch {
      continue;
    }
    if (!isAbsolute(path) || path.split(/[\\/]/u).includes("node_modules")) {
      continue;
    }
    // Module paths are real paths; the project may sit behind a symlink.
    const projectDirectory = [root, cwd, realPath(root), realPath(cwd)].find((directory) => {
      const relation = relative(directory, path);
      return !relation.startsWith("..") && !isAbsolute(relation);
    });
    if (projectDirectory === undefined) {
      continue;
    }
    let source: string;
    try {
      source = await readFile(path, "utf8");
    } catch {
      continue;
    }
    const lines = source.split(/\r?\n/u);
    const line = Number(match[2]);
    if (line < 1 || line > lines.length) {
      continue;
    }
    const column = match[3] === undefined ? undefined : Number(match[3]);
    const first = Math.max(1, line - CODE_FRAME_CONTEXT);
    const last = Math.min(lines.length, line + CODE_FRAME_CONTEXT);
    return {
      file: displayPath(path, projectDirectory === realPath(cwd) ? realPath(cwd) : cwd),
      line,
      // esbuild's "file:line:col: ERROR" columns are 0-based; V8 stack
      // columns are 1-based. Show 1-based.
      ...(column === undefined
        ? {}
        : {
            column: text
              .slice((match.index ?? 0) + match[0].length)
              .startsWith(": ERROR")
              ? column + 1
              : column,
          }),
      lines: lines.slice(first - 1, last).map((text, index) => ({
        number: first + index,
        text: text.replace(/\t/gu, "  "),
      })),
    };
  }
  return undefined;
}

function realPath(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    return path;
  }
}

export function openBrowser(url: string): void {
  const [command, args] =
    process.platform === "darwin"
      ? ["open", [url]]
      : process.platform === "win32"
        ? ["cmd", ["/c", "start", "", url]]
        : ["xdg-open", [url]];
  try {
    const child = spawn(command, args, { stdio: "ignore", detached: true });
    child.on("error", () => undefined);
    child.unref();
  } catch {
    // Opening a browser is a convenience; the URL is printed either way.
  }
}

function displayPath(path: string, cwd: string): string {
  const displayed = relative(cwd, path);
  return displayed.length === 0 ? "." : displayed;
}
