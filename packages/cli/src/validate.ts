import { stat } from "node:fs/promises";
import { resolve } from "node:path";
import {
  loadReactTrmnlConfig,
  type ReactTrmnlLayoutName,
} from "./config.js";
import { renderEntry } from "./renderEntry.js";

const LAYOUT_NAMES = [
  "full",
  "half-horizontal",
  "half-vertical",
  "quadrant",
] as const satisfies readonly ReactTrmnlLayoutName[];

export interface ValidateProjectOptions {
  readonly cwd?: string;
}

export interface ValidateProjectResult {
  readonly layouts: readonly ReactTrmnlLayoutName[];
}

export async function validateProject(
  options: ValidateProjectOptions = {},
): Promise<ValidateProjectResult> {
  const cwd = options.cwd ?? process.cwd();
  const config = await loadReactTrmnlConfig(cwd);
  const validatedLayouts: ReactTrmnlLayoutName[] = [];

  for (const layoutName of LAYOUT_NAMES) {
    const entryPath = resolve(cwd, config.layouts[layoutName]);
    if (layoutName !== "full" && !(await pathExists(entryPath))) {
      continue;
    }
    await renderEntry(entryPath, cwd);
    validatedLayouts.push(layoutName);
  }

  return { layouts: validatedLayouts };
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
