import { describe, expect, it, vi } from "vitest";
import {
  generationUrl,
  installGenerationHooks,
  moduleHooksSupported,
  rootDirectoryUrl,
  stripGeneration,
  tagGeneration,
} from "../generationHooks.js";

const root = "file:///repo/src/";

describe("generation hooks", () => {
  it("tags only project files imported from a tagged module", () => {
    const parent = "file:///repo/src/Dashboard.tsx?still-gen=7";
    expect({
      sibling: tagGeneration("file:///repo/src/data.ts", parent, root),
      nested: tagGeneration("file:///repo/src/lib/a.ts?x=1", parent, root),
      dependency: tagGeneration(
        "file:///repo/src/node_modules/react/index.js",
        parent,
        root,
      ),
      outside: tagGeneration("file:///repo/packages/react/src/index.ts", parent, root),
      prefixSibling: tagGeneration("file:///repo/src-other/a.ts", parent, root),
      builtin: tagGeneration("node:fs", parent, root),
      untaggedParent: tagGeneration(
        "file:///repo/src/data.ts",
        "file:///repo/src/Dashboard.tsx",
        root,
      ),
      noParent: tagGeneration("file:///repo/src/data.ts", undefined, root),
    }).toEqual({
      sibling: "file:///repo/src/data.ts?still-gen=7",
      nested: "file:///repo/src/lib/a.ts?x=1&still-gen=7",
      dependency: "file:///repo/src/node_modules/react/index.js",
      outside: "file:///repo/packages/react/src/index.ts",
      prefixSibling: "file:///repo/src-other/a.ts",
      builtin: "node:fs",
      untaggedParent: "file:///repo/src/data.ts",
      noParent: "file:///repo/src/data.ts",
    });
  });

  it("builds entry URLs and cleans generation markers from messages", () => {
    expect({
      entry: generationUrl("/repo/src/Dashboard.tsx", 3),
      root: rootDirectoryUrl("/repo/src"),
      rootWithSlash: rootDirectoryUrl("/repo/src/"),
      stripped: stripGeneration(
        "at file:///repo/src/Dashboard.tsx?still-gen=12:4:9\nat data.ts?still-gen=12",
      ),
    }).toEqual({
      entry: "file:///repo/src/Dashboard.tsx?still-gen=3",
      root: "file:///repo/src/",
      rootWithSlash: "file:///repo/src/",
      stripped: "at file:///repo/src/Dashboard.tsx:4:9\nat data.ts",
    });
  });

  it("prefers in-thread hooks and falls back to an off-thread hooks module", async () => {
    const registerHooks = vi.fn();
    installGenerationHooks(root, { registerHooks, register: vi.fn() });
    const { resolve } = registerHooks.mock.calls[0]?.[0] as {
      resolve(
        specifier: string,
        context: { parentURL?: string },
        next: (specifier: string) => { url: string; format?: string },
      ): { url: string; format?: string };
    };

    const register = vi.fn();
    installGenerationHooks(root, { register });
    const [hooksUrl, hooksOptions] = register.mock.calls[0] as [
      string,
      { data: { rootUrl: string } },
    ];
    const hooks = (await import(/* @vite-ignore */ hooksUrl)) as {
      initialize(data: { rootUrl: string }): void;
      resolve(
        specifier: string,
        context: { parentURL?: string },
        next: (specifier: string) => Promise<{ url: string }>,
      ): Promise<{ url: string }>;
    };
    hooks.initialize(hooksOptions.data);

    expect({
      inThread: resolve(
        "./data.js",
        { parentURL: "file:///repo/src/Dashboard.tsx?still-gen=2" },
        () => ({ url: "file:///repo/src/data.ts", format: "module" }),
      ),
      offThread: await hooks.resolve(
        "./data.js",
        { parentURL: "file:///repo/src/Dashboard.tsx?still-gen=5" },
        async () => ({ url: "file:///repo/src/data.ts" }),
      ),
      supported: [
        moduleHooksSupported({ registerHooks }),
        moduleHooksSupported({ register }),
        moduleHooksSupported({}),
      ],
    }).toEqual({
      inThread: { url: "file:///repo/src/data.ts?still-gen=2", format: "module" },
      offThread: { url: "file:///repo/src/data.ts?still-gen=5" },
      supported: [true, true, false],
    });
  });
});
