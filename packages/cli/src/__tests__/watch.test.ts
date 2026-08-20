import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { watchDashboard } from "../watch.js";

const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) =>
      rm(directory, { recursive: true, force: true }),
    ),
  );
});

describe("watchDashboard", () => {
  it("reports source changes without reacting to debug artifacts", async () => {
    const directory = await mkdtemp(join(tmpdir(), "react-trmnl-watch-"));
    temporaryDirectories.push(directory);
    const entryPath = join(directory, "Dashboard.tsx");
    const artifactsPath = join(directory, ".render");
    await writeFile(entryPath, "export default function Dashboard() {}\n");
    await mkdir(artifactsPath);

    let watcherError: Error | undefined;
    const changed = new Promise<string>((resolve, reject) => {
      const timeout = setTimeout(
        () => reject(watcherError ?? new Error("Watcher did not report the source change.")),
        2_000,
      );
      const watcher = watchDashboard(
        entryPath,
        directory,
        artifactsPath,
        (path) => {
          clearTimeout(timeout);
          void watcher.close().then(() => resolve(path));
        },
        (error) => {
          watcherError = error;
        },
      );
    });

    await new Promise((resolve) => setTimeout(resolve, 25));
    await writeFile(join(artifactsPath, "frame.svg"), "<svg/>\n");
    await new Promise((resolve) => setTimeout(resolve, 25));
    await writeFile(entryPath, "export default function Dashboard() { return null; }\n");

    await expect(changed).resolves.toBe(entryPath);
  });
});
