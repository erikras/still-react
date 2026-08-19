import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

const browserRuntimePackages = new Set([
  "@playwright/test",
  "happy-dom",
  "jsdom",
  "playwright",
  "playwright-core",
  "puppeteer",
  "puppeteer-core",
  "react-dom",
]);

describe("dependency graph", () => {
  it("does not install a browser runtime", async () => {
    const lockfile = await readFile(
      new URL("../../../../pnpm-lock.yaml", import.meta.url),
      "utf8",
    );
    const snapshots = lockfile.split("\nsnapshots:\n")[1];
    expect(snapshots, "pnpm lockfile must have a snapshots section").toBeDefined();

    const installedPackageNames = snapshots
      ?.split("\n")
      .filter((line) => /^ {2}\S.*:$/.test(line))
      .map((line) => packageNameFromSnapshot(line.trim().replace(/:$/, "")));

    expect(installedPackageNames).toBeDefined();
    for (const packageName of installedPackageNames ?? []) {
      expect(browserRuntimePackages.has(packageName), `${packageName} must not be installed`).toBe(
        false,
      );
    }
  });
});

function packageNameFromSnapshot(snapshot: string): string {
  const unquoted = snapshot.replace(/^['"]|['"]$/g, "");
  const withoutPeers = unquoted.replace(/\(.+$/, "");
  const versionSeparator = withoutPeers.lastIndexOf("@");
  return withoutPeers.slice(0, versionSeparator);
}
