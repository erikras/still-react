import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { CliError } from "../errors.js";
import { createRenderHost, type RenderHost } from "../renderHost.js";

const reactPackageDirectory = fileURLToPath(
  new URL("../../../react/", import.meta.url),
);
const temporaryDirectories: string[] = [];
const hosts: RenderHost[] = [];

afterEach(async () => {
  await Promise.all(hosts.splice(0).map((host) => host.close()));
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) =>
      rm(directory, { recursive: true, force: true }),
    ),
  );
});

describe("createRenderHost", () => {
  it.each([
    ["ES module", `{ "type": "module" }`],
    ["CommonJS", `{}`],
  ])("re-imports %s project files per generation and shares one generation", async (_kind, packageJson) => {
    const directory = await project({
      "package.json": packageJson,
      "data.ts": `export const greeting = "first";`,
      "Dashboard.tsx": `import { greeting } from "./data.js";
export default function Dashboard() {
  return <screen><text>{greeting} {String(process.pid)}</text></screen>;
}`,
      "Other.tsx": `import { greeting } from "./data.js";
export default () => <screen><text>other {greeting}</text></screen>;`,
    });
    const host = track(createRenderHost({ cwd: directory, root: directory }));

    const first = await host.render(join(directory, "Dashboard.tsx"));
    await writeFile(
      join(directory, "data.ts"),
      `export const greeting = "second";`,
    );
    const sameGeneration = await host.render(
      join(directory, "Other.tsx"),
      first.generation,
    );
    const second = await host.render(join(directory, "Dashboard.tsx"));

    expect({
      first: text(first.markup),
      sameGeneration: text(sameGeneration.markup),
      second: text(second.markup),
      samePid: pid(first.markup) === pid(second.markup),
      generations: [first.generation, second.generation],
      timings: [first, second].every(
        (result) =>
          result.wallMs >= result.durationMs && result.importMs >= 0,
      ),
    }).toEqual({
      first: expect.stringMatching(/^first \d+$/u),
      sameGeneration: "other first",
      second: expect.stringMatching(/^second \d+$/u),
      samePid: true,
      generations: [1, 2],
      timings: true,
    });
  }, 30_000);

  it("reports module errors with hints and output, then recovers", async () => {
    const directory = await project({
      "Missing.tsx": `console.log("loading missing"); export const value = 1;`,
      "Broken.tsx": `export default function Dashboard() { return <screen><text>{</text></screen>; }`,
      "Good.tsx": `export default () => <screen><text>fine</text></screen>;`,
    });
    const host = track(createRenderHost({ cwd: directory, root: directory }));

    const missing = await errorOf(host.render(join(directory, "Missing.tsx")));
    const broken = await errorOf(host.render(join(directory, "Broken.tsx")));
    const good = await host.render(join(directory, "Good.tsx"));

    expect({
      missing: {
        message: missing.message,
        hint: missing.hint,
        logged: missing.detail?.includes("loading missing"),
      },
      broken: {
        message: broken.message.startsWith('Could not render "Broken.tsx":'),
        location: /Broken\.tsx:1:\d+/u.test(
          `${broken.message}\n${broken.detail ?? ""}`,
        ),
        generationHidden: !`${broken.message}${broken.detail ?? ""}`.includes(
          "still-gen",
        ),
      },
      good: text(good.markup),
    }).toEqual({
      missing: {
        message:
          'Could not render "Missing.tsx": Dashboard entry must default-export a React component or React element.',
        hint: "Add `export default function Dashboard() { ... }` to the entry module.",
        logged: true,
      },
      broken: { message: true, location: true, generationHidden: true },
      good: "fine",
    });
  }, 30_000);

  it("restarts the worker after a module exits the process", async () => {
    const directory = await project({
      "Exit.tsx": `process.exit(3);`,
      "Good.tsx": `export default () => <screen><text>{String(process.pid)}</text></screen>;`,
    });
    const host = track(createRenderHost({ cwd: directory, root: directory }));

    const before = await host.render(join(directory, "Good.tsx"));
    const exited = await errorOf(host.render(join(directory, "Exit.tsx")));
    const after = await host.render(join(directory, "Good.tsx"));

    expect({
      message: exited.message,
      hint: exited.hint,
      restarted: pid(before.markup) !== pid(after.markup),
    }).toEqual({
      message: 'Could not render "Exit.tsx": Renderer exited with code 3.',
      hint: "The renderer stopped while rendering this module and restarts on the next render.",
      restarted: true,
    });
  }, 30_000);

  it("kills a hung render after the timeout and keeps serving", async () => {
    const directory = await project({
      "Hang.tsx": `export default function Dashboard() { while (true) {} }`,
      "Good.tsx": `export default () => <screen><text>alive</text></screen>;`,
    });
    const host = track(
      createRenderHost({ cwd: directory, root: directory, timeoutMs: 1_500 }),
    );
    await host.warm();

    const hung = await errorOf(host.render(join(directory, "Hang.tsx")));
    const good = await host.render(join(directory, "Good.tsx"));

    expect({ message: hung.message, good: text(good.markup) }).toEqual({
      message: 'Rendering "Hang.tsx" timed out after 1.5 seconds.',
      good: "alive",
    });
  }, 30_000);

  it("resolves @still-react packages from CommonJS projects", async () => {
    const entry = `import { Screen } from "@still-react/react";
export default function Dashboard() {
  return <screen><text>{typeof Screen}</text></screen>;
}`;
    const rendered: Record<string, string> = {};

    for (const [kind, packageJson] of [
      ["module", `{ "type": "module" }`],
      ["commonjs", `{ "type": "commonjs" }`],
      ["missing", undefined],
    ] as const) {
      const directory = await project({
        ...(packageJson === undefined ? {} : { "package.json": packageJson }),
        "Dashboard.tsx": entry,
      });
      const scope = join(directory, "node_modules", "@still-react");
      await mkdir(scope, { recursive: true });
      await symlink(reactPackageDirectory, join(scope, "react"), "dir");
      const host = track(createRenderHost({ cwd: directory, root: directory }));

      rendered[kind] = text((await host.render(join(directory, "Dashboard.tsx"))).markup);
    }

    expect(rendered).toEqual({
      module: "function",
      commonjs: "function",
      missing: "function",
    });
  }, 60_000);

  it("recycles the worker after the configured number of renders", async () => {
    const directory = await project({
      "Pid.tsx": `export default () => <screen><text>{String(process.pid)}</text></screen>;`,
    });
    const host = track(
      createRenderHost({ cwd: directory, root: directory, recycleAfter: 2 }),
    );
    const entry = join(directory, "Pid.tsx");

    const pids = [];
    for (let index = 0; index < 3; index += 1) {
      pids.push(pid((await host.render(entry)).markup));
    }

    expect(pids[0]).toBe(pids[1]);
    expect(pids[2]).not.toBe(pids[1]);
  }, 30_000);

  it("forwards output written between renders and rejects after close", async () => {
    const directory = await project({
      "Later.tsx": `setTimeout(() => console.log("written later"), 50);
export default () => <screen><text>now</text></screen>;`,
    });
    const logs: string[] = [];
    const host = track(
      createRenderHost({
        cwd: directory,
        root: directory,
        onLog: (text) => logs.push(text),
      }),
    );

    await host.render(join(directory, "Later.tsx"));
    await new Promise((resolve) => setTimeout(resolve, 300));
    await host.close();
    const closed = await errorOf(host.render(join(directory, "Later.tsx")));

    expect({ logs: logs.join(""), closed: closed.message }).toEqual({
      logs: "written later\n",
      closed: "The renderer has been closed.",
    });
  }, 30_000);
});

async function project(files: Record<string, string>): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), "still-host-"));
  temporaryDirectories.push(directory);
  await Promise.all(
    Object.entries(files).map(([name, source]) =>
      writeFile(join(directory, name), source, "utf8"),
    ),
  );
  return directory;
}

function track(host: RenderHost): RenderHost {
  hosts.push(host);
  return host;
}

async function errorOf(promise: Promise<unknown>): Promise<CliError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof CliError) {
      return error;
    }
    throw error;
  }
  throw new Error("Expected the render to fail.");
}

function text(markup: string): string {
  return /<span[^>]*>([^<]*)<\/span>/u.exec(markup)?.[1] ?? markup;
}

function pid(markup: string): string {
  return /(\d+)<\/span>/u.exec(markup)?.[1] ?? "";
}
