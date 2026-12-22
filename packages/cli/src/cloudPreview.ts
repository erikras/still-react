import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import type { ElementType, ReactElement } from "react";
import type { CloudData } from "./types.js";

const KEY_ENV = "STILL_PREVIEW_KEY";
const ORIGIN_ENV = "STILL_PREVIEW_ORIGIN";

/** What this file uses of @still-react/cloud/preview, an optional package. */
interface CloudPreviewModule {
  renderPreview<T>(
    view: ReactElement | ElementType,
    render: (element: ReactElement) => Promise<T>,
    options: { id: string; samples: boolean; key?: string; origin?: string },
  ): Promise<{ result: T; report?: CloudData }>;
}

export type RenderView = <T>(
  view: ReactElement | ElementType,
  id: string,
  render: (element: ReactElement) => Promise<T>,
) => Promise<{ result: T; report?: CloudData }>;

/**
 * How to render a view whose project has @still-react/cloud: with the data
 * Still Cloud would give it. Undefined for a project without the package, or
 * with a version from before it had previews.
 *
 * The project's own copy is used, so its hooks see the provider.
 */
export async function loadCloudPreview(
  entryPath: string,
  options: { samples: boolean; cwd?: string },
): Promise<RenderView | undefined> {
  let path: string;
  try {
    path = createRequire(entryPath).resolve("@still-react/cloud/preview");
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "MODULE_NOT_FOUND" || code === "ERR_PACKAGE_PATH_NOT_EXPORTED") {
      return undefined;
    }
    throw error;
  }
  const preview = (await import(pathToFileURL(path).href)) as CloudPreviewModule;
  const key = await previewKey(options.cwd ?? process.cwd());
  const origin = process.env[ORIGIN_ENV];
  return (view, id, render) =>
    preview.renderPreview(view, render, {
      id,
      samples: options.samples,
      ...(key === undefined ? {} : { key }),
      ...(origin === undefined || origin === "" ? {} : { origin }),
    });
}

/** Read for every render, so adding a key does not need a restart. */
async function previewKey(cwd: string): Promise<string | undefined> {
  const fromEnv = process.env[KEY_ENV]?.trim();
  if (fromEnv !== undefined && fromEnv !== "") {
    return fromEnv;
  }
  let file: string;
  try {
    file = await readFile(join(cwd, ".env"), "utf8");
  } catch {
    return undefined;
  }
  const value = new RegExp(`^\\s*${KEY_ENV}\\s*=([^\\r\\n]*)$`, "mu").exec(file)?.[1];
  const key = value?.trim().replace(/^(["'])(.*)\1$/u, "$2");
  return key === undefined || key === "" ? undefined : key;
}

/** One line per fact about where a render's data came from. */
export function describeCloudData(data: CloudData): string[] {
  return [
    ...(data.problem === undefined ? [] : [data.problem]),
    ...(data.sampled.length === 0
      ? []
      : [
          `Sample data: ${data.sampled.join(", ")}.${
            data.problem === undefined && data.sampled.some((hook) => hook !== "useWeather")
              ? ` Set ${KEY_ENV} in .env to see your own.`
              : ""
          }`,
        ]),
    ...(data.live.length === 0 ? [] : [`Live data: ${data.live.join(", ")}.`]),
  ];
}

export function mergeCloudData(
  reports: ReadonlyArray<CloudData | undefined>,
): CloudData | undefined {
  const present = reports.filter((report): report is CloudData => report !== undefined);
  if (present.length === 0) {
    return undefined;
  }
  const sampled = [...new Set(present.flatMap((report) => report.sampled))];
  const live = [...new Set(present.flatMap((report) => report.live))].filter(
    (hook) => !sampled.includes(hook),
  );
  const problem = present.find((report) => report.problem !== undefined)?.problem;
  return { live, sampled, ...(problem === undefined ? {} : { problem }) };
}
