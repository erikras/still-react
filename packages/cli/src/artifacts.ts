import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { OutputFormat, RenderedFrame } from "./types.js";

export async function writeDebugArtifacts(
  directory: string | false,
  frame: RenderedFrame,
): Promise<string[]> {
  if (directory === false) {
    return [];
  }
  await mkdir(directory, { recursive: true });
  const files = [
    join(directory, "tree.json"),
    join(directory, "layout.json"),
    join(directory, "frame.svg"),
    join(directory, "frame.debug.svg"),
    join(directory, "frame.png"),
  ];
  await Promise.all([
    writeFile(files[0] as string, `${JSON.stringify(frame.tree, null, 2)}\n`, "utf8"),
    writeFile(files[1] as string, `${JSON.stringify(frame.layout, null, 2)}\n`, "utf8"),
    writeFile(files[2] as string, frame.svg, "utf8"),
    writeFile(files[3] as string, frame.debugSvg, "utf8"),
    writeFile(files[4] as string, frame.png),
  ]);
  return files;
}

export async function writeOutput(
  outputPath: string,
  format: OutputFormat,
  frame: RenderedFrame,
): Promise<void> {
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, format === "png" ? frame.png : frame.svg);
}
