import { mkdir, writeFile } from "node:fs/promises";
import { dirname, relative } from "node:path";
import type { RenderCommandOptions } from "./parseArgs.js";
import { renderEntry } from "./renderEntry.js";

export interface CliIo {
  stdout: Pick<NodeJS.WriteStream, "write">;
  stderr: Pick<NodeJS.WriteStream, "write">;
}

export async function runCommand(
  options: RenderCommandOptions,
  cwd: string,
  io: CliIo,
): Promise<void> {
  const rendered = await renderEntry(options.entryPath, cwd);
  if (rendered.logs !== undefined) {
    io.stderr.write(`[react-trmnl] Dashboard output:\n${rendered.logs}\n`);
  }

  if (options.outputPath === undefined) {
    io.stdout.write(`${rendered.markup}\n`);
    return;
  }

  await mkdir(dirname(options.outputPath), { recursive: true });
  await writeFile(options.outputPath, `${rendered.markup}\n`, "utf8");
  io.stdout.write(
    `[react-trmnl] Rendered Framework HTML in ${rendered.durationMs} ms\n`,
  );
  io.stdout.write(`[react-trmnl] Output: ${displayPath(options.outputPath, cwd)}\n`);
}

function displayPath(path: string, cwd: string): string {
  const displayed = relative(cwd, path);
  return displayed.length === 0 ? "." : displayed;
}
