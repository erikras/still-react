import { afterEach, describe, expect, it, vi } from "vitest";
import { formatError } from "../errors.js";

afterEach(() => {
  vi.doUnmock("node:util");
  vi.resetModules();
});

describe("CLI errors", () => {
  it("formats native errors, stackless errors, and non-error values", () => {
    const withStack = new Error("native failure");
    withStack.stack = "Error: native failure\n    at dashboard.tsx:1:1";
    const withoutStack = new Error("stackless failure");
    withoutStack.stack = undefined;

    expect({
      withStack: formatError(withStack),
      withoutStack: formatError(withoutStack),
      string: formatError("string failure"),
      object: formatError({ reason: "object failure" }),
    }).toMatchInlineSnapshot(`
      {
        "object": "[react-trmnl] [object Object]",
        "string": "[react-trmnl] string failure",
        "withStack": "[react-trmnl] Error: native failure
          at dashboard.tsx:1:1",
        "withoutStack": "[react-trmnl] stackless failure",
      }
    `);
  });

  it("wraps a non-Error option parser failure with the generic message", async () => {
    vi.resetModules();
    vi.doMock("node:util", async (importOriginal) => ({
      ...(await importOriginal<typeof import("node:util")>()),
      parseArgs() {
        throw "parser failed without an Error";
      },
    }));
    const { parseCliArgs } = await import("../parseArgs.js");

    expect(() => parseCliArgs(["render", "Dashboard.tsx"], "/repo"))
      .toThrowErrorMatchingInlineSnapshot(
        `[CliError: Could not parse command options.]`,
      );
  });
});
