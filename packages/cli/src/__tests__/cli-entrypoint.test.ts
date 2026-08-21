import { readFile } from "node:fs/promises";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  runCli: vi.fn(),
}));

vi.mock("../runCli.js", () => ({ runCli: mocks.runCli }));

const previousExitCode = process.exitCode;

afterEach(() => {
  process.exitCode = previousExitCode;
  vi.resetModules();
  vi.resetAllMocks();
});

describe("CLI entrypoint", () => {
  it("exposes only the still binary", async () => {
    const packageJson = JSON.parse(
      await readFile(new URL("../../package.json", import.meta.url), "utf8"),
    ) as {
      bin?: Record<string, string>;
      publishConfig?: { bin?: Record<string, string> };
    };

    expect(packageJson.bin).toEqual({ still: "./src/cli.ts" });
    expect(packageJson.publishConfig?.bin).toEqual({
      still: "./dist/cli.js",
    });
  });

  it("assigns the command result to the process exit code", async () => {
    mocks.runCli.mockResolvedValue(7);

    await import("../cli.js");

    expect(mocks.runCli).toHaveBeenCalledOnce();
    expect(process.exitCode).toBe(7);
  });
});
