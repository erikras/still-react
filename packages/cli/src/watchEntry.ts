import { access, mkdir, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { renderEntry } from "./renderEntry.js";
import type { RenderedMarkup } from "./types.js";
import { hasErrorCode, watchSources } from "./watchSources.js";

const DASHBOARD_ENTRY = "Dashboard.tsx";
const MASHUP_TARGETS = [
  ["HalfHorizontal.tsx", "half_horizontal.liquid"],
  ["HalfVertical.tsx", "half_vertical.liquid"],
  ["Quadrant.tsx", "quadrant.liquid"],
] as const;

export type RenderFunction = (
  entryPath: string,
  cwd: string,
) => Promise<RenderedMarkup>;

export interface WatchEntryOptions {
  entryPath: string;
  outputPath: string;
  cwd?: string;
  signal?: AbortSignal;
  debounceMs?: number;
  /** Defaults to a fresh one-shot renderer per entry. */
  render?: RenderFunction;
  onError?: (error: unknown) => void;
  onRender?: (rendered: RenderedMarkup) => void;
}

export interface EntryWatchHandle {
  close(): Promise<void>;
}

export interface RenderTarget {
  entryPath: string;
  outputPath: string;
}

export async function watchEntry(
  options: WatchEntryOptions,
): Promise<EntryWatchHandle> {
  const cwd = options.cwd ?? process.cwd();
  const entryPath = resolve(options.entryPath);
  const outputPath = resolve(options.outputPath);
  const render = options.render ?? renderEntry;

  return watchSources({
    entryPath,
    directory: dirname(entryPath),
    ignoredPaths: [outputPath],
    ...(options.signal === undefined ? {} : { signal: options.signal }),
    ...(options.debounceMs === undefined
      ? {}
      : { debounceMs: options.debounceMs }),
    ...(options.onError === undefined ? {} : { onError: options.onError }),
    run: renderAndWrite,
  });

  async function renderAndWrite(
    _change: unknown,
    signal: AbortSignal,
  ): Promise<void> {
    const targets = await renderTargets(entryPath, outputPath);
    const renders = await Promise.all(
      targets.map(async (target) => ({
        ...target,
        rendered: await render(target.entryPath, cwd),
      })),
    );
    if (signal.aborted) {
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
}

/**
 * The Full entry writes to outputPath. A Dashboard.tsx entry also writes any
 * mashup siblings that exist next to it into the same plugin directory.
 */
export async function renderTargets(
  entryPath: string,
  outputPath: string,
): Promise<RenderTarget[]> {
  const targets = [{ entryPath, outputPath }];
  if (basename(entryPath) !== DASHBOARD_ENTRY) {
    return targets;
  }

  const entryDirectory = dirname(entryPath);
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
