import { stat } from "node:fs/promises";
import { resolve } from "node:path";
import {
  loadStillConfig,
  type StillLayoutName,
} from "./config.js";
import { renderEntry } from "./renderEntry.js";

const LAYOUT_NAMES = [
  "full",
  "half-horizontal",
  "half-vertical",
  "quadrant",
] as const satisfies readonly StillLayoutName[];

export interface ValidateProjectOptions {
  readonly cwd?: string;
}

export interface ValidateProjectResult {
  readonly layouts: readonly StillLayoutName[];
  /** Props the TRMNL target ignores, per layout. */
  readonly warnings: ReadonlyArray<{ layout: StillLayoutName; message: string }>;
}

export async function validateProject(
  options: ValidateProjectOptions = {},
): Promise<ValidateProjectResult> {
  const cwd = options.cwd ?? process.cwd();
  const config = await loadStillConfig(cwd);
  const validatedLayouts: StillLayoutName[] = [];
  const warnings: Array<{ layout: StillLayoutName; message: string }> = [];

  for (const layoutName of LAYOUT_NAMES) {
    const entryPath = resolve(cwd, config.layouts[layoutName]);
    if (layoutName !== "full" && !(await pathExists(entryPath))) {
      continue;
    }
    const rendered = await renderEntry(entryPath, cwd, { samples: true });
    validatedLayouts.push(layoutName);
    for (const message of rendered.warnings ?? []) {
      warnings.push({ layout: layoutName, message });
    }
  }

  return { layouts: validatedLayouts, warnings };
}

async function pathExists(path: string): Promise<boolean> {
  try {
    await stat(path);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return false;
    }
    throw error;
  }
}
