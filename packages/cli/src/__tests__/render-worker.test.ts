import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { WorkerResponse } from "../types.js";

const temporaryDirectories: string[] = [];
let entryIndex = 0;

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) =>
      rm(directory, { recursive: true, force: true }),
    ),
  );
  vi.restoreAllMocks();
});

describe("render worker", () => {
  it("renders sync, async, element, and object component default exports", async () => {
    const results = [];
    for (const [kind, source] of [
      [
        "component",
        `export default function Dashboard() { return React.createElement("screen", null, React.createElement("text", null, "Function component")); }`,
      ],
      [
        "element",
        `export default React.createElement("screen", null, React.createElement("text", null, "Element export"));`,
      ],
      [
        "async component",
        `export default async function Dashboard() { const data = await Promise.resolve({ title: "ok" }); return React.createElement("screen", null, React.createElement("text", null, data.title)); }`,
      ],
      [
        "memo",
        `export default React.memo(function Dashboard() { return React.createElement("screen", null, React.createElement("text", null, "Memo component")); });`,
      ],
    ] as const) {
      const result = await runWorker({ entrySource: source });
      results.push({
        kind,
        response: normalizeResponse(result.responses[0]),
        exitCodes: result.exitCodes,
      });
    }

    expect(results).toMatchInlineSnapshot(`
      [
        {
          "exitCodes": [
            0,
          ],
          "kind": "component",
          "response": {
            "durationMs": "<number>",
            "markup": "<div class=\"layout layout--col layout--stretch-cross layout--justify-start gap--none\">
        <span class=\"text--base\">Function component</span>
      </div>",
            "type": "success",
          },
        },
        {
          "exitCodes": [
            0,
          ],
          "kind": "element",
          "response": {
            "durationMs": "<number>",
            "markup": "<div class=\"layout layout--col layout--stretch-cross layout--justify-start gap--none\">
        <span class=\"text--base\">Element export</span>
      </div>",
            "type": "success",
          },
        },
        {
          "exitCodes": [
            0,
          ],
          "kind": "async component",
          "response": {
            "durationMs": "<number>",
            "markup": "<div class=\"layout layout--col layout--stretch-cross layout--justify-start gap--none\">
        <span class=\"text--base\">ok</span>
      </div>",
            "type": "success",
          },
        },
        {
          "exitCodes": [
            0,
          ],
          "kind": "memo",
          "response": {
            "durationMs": "<number>",
            "markup": "<div class=\"layout layout--col layout--stretch-cross layout--justify-start gap--none\">
        <span class=\"text--base\">Memo component</span>
      </div>",
            "type": "success",
          },
        },
      ]
    `);
  });

  it("reports missing and invalid default exports", async () => {
    const missing = await runWorker({ entrySource: "export const value = 42;" });
    const invalid = await runWorker({ entrySource: "export default 42;" });

    expect([
      normalizeResponse(missing.responses[0]),
      normalizeResponse(invalid.responses[0]),
    ]).toMatchInlineSnapshot(`
      [
        {
          "message": "Dashboard entry must default-export a React component or React element.",
          "stackIncludesMessage": true,
          "type": "error",
        },
        {
          "message": "Dashboard entry must default-export a React component or React element.",
          "stackIncludesMessage": true,
          "type": "error",
        },
      ]
    `);
    expect({ missing: missing.exitCodes, invalid: invalid.exitCodes })
      .toMatchInlineSnapshot(`
        {
          "invalid": [
            1,
          ],
          "missing": [
            1,
          ],
        }
      `);
  });

  it("renders each screen of a default-exported array, first screen as the markup", async () => {
    const deck = await runWorker({
      entrySource: `const screen = (text) => React.createElement("screen", null, React.createElement("text", null, text));
export default [() => screen("One"), screen("Two"), async () => screen(await Promise.resolve("Three"))];`,
    });
    const invalid = await runWorker({ entrySource: `export default [() => null, 42];` });
    const empty = await runWorker({ entrySource: `export default [];` });

    const response = deck.responses[0] as Extract<WorkerResponse, { type: "success" }>;
    const text = (markup: string) => /<span[^>]*>([^<]*)</u.exec(markup)?.[1];
    expect({
      markup: text(response.markup),
      screens: response.screens?.map(text),
      invalid: normalizeResponse(invalid.responses[0]),
      empty: normalizeResponse(empty.responses[0]),
    }).toEqual({
      markup: "One",
      screens: ["One", "Two", "Three"],
      invalid: {
        type: "error",
        message: "Screen 2 of the entry's default array is not a React component or React element.",
        stackIncludesMessage: true,
      },
      empty: {
        type: "error",
        message: "Dashboard entry's default array has no screens.",
        stackIncludesMessage: true,
      },
    });
  });

  it("serializes request and module failures", async () => {
    const missingRequest = await runWorker({ serializedRequest: undefined });
    const invalidJson = await runWorker({ serializedRequest: "{invalid" });
    const thrownString = await runWorker({ entrySource: 'throw "module exploded";' });

    expect({
      missingRequest: normalizeResponse(missingRequest.responses[0]),
      invalidJson: normalizeResponse(invalidJson.responses[0]),
      thrownString: normalizeResponse(thrownString.responses[0]),
    }).toMatchInlineSnapshot(`
      {
        "invalidJson": {
          "messageKind": "invalid JSON",
          "stackIncludesMessage": true,
          "type": "error",
        },
        "missingRequest": {
          "message": "The render worker did not receive a request.",
          "stackIncludesMessage": true,
          "type": "error",
        },
        "thrownString": {
          "message": "module exploded",
          "type": "error",
        },
      }
    `);
  });

  it("turns a missing IPC channel into a worker error when IPC recovers", async () => {
    const result = await runWorker({
      entrySource: `export default function Dashboard() { return React.createElement("screen"); }`,
      missFirstIpcRead: true,
    });

    expect({
      response: normalizeResponse(result.responses[0]),
      exitCodes: result.exitCodes,
    }).toMatchInlineSnapshot(`
      {
        "exitCodes": [
          1,
        ],
        "response": {
          "message": "The render worker requires an IPC channel.",
          "stackIncludesMessage": true,
          "type": "error",
        },
      }
    `);
  });
});

async function runWorker(options: {
  entrySource?: string;
  serializedRequest?: string;
  missFirstIpcRead?: boolean;
}): Promise<{ responses: WorkerResponse[]; exitCodes: Array<number | undefined> }> {
  const originalArgv = process.argv;
  const originalSend = Object.getOwnPropertyDescriptor(process, "send");
  const originalReact = Object.getOwnPropertyDescriptor(globalThis, "React");
  const responses: WorkerResponse[] = [];
  const exitCodes: Array<number | undefined> = [];
  const send = vi.fn((response: WorkerResponse, callback?: () => void) => {
    responses.push(response);
    callback?.();
    return true;
  });
  const exit = vi
    .spyOn(process, "exit")
    .mockImplementation(((code?: number) => {
      exitCodes.push(code);
      return undefined;
    }) as never);

  let serializedRequest = options.serializedRequest;
  if (options.entrySource !== undefined) {
    const directory = await mkdtemp(join(tmpdir(), "still-worker-"));
    temporaryDirectories.push(directory);
    const entryPath = join(directory, `Dashboard-${entryIndex++}.mjs`);
    await writeFile(entryPath, options.entrySource, "utf8");
    serializedRequest = JSON.stringify({ entryPath });
  }

  process.argv = ["node", "render-worker.ts", ...(serializedRequest === undefined
    ? []
    : [serializedRequest])];
  if (options.missFirstIpcRead === true) {
    let reads = 0;
    Object.defineProperty(process, "send", {
      configurable: true,
      get() {
        reads += 1;
        return reads === 1 ? undefined : send;
      },
    });
  } else {
    Object.defineProperty(process, "send", {
      configurable: true,
      value: send,
    });
  }

  try {
    vi.resetModules();
    await import("../render-worker.js");
    await vi.waitFor(() => expect(responses).toHaveLength(1));
    expect(exit).toHaveBeenCalledOnce();
    return { responses, exitCodes };
  } finally {
    process.argv = originalArgv;
    restoreProperty(process, "send", originalSend);
    restoreProperty(globalThis, "React", originalReact);
    exit.mockRestore();
  }
}

function normalizeResponse(response: WorkerResponse | undefined): unknown {
  if (response === undefined) {
    return undefined;
  }
  if (response.type === "success") {
    return { ...response, durationMs: "<number>" };
  }
  if (
    response.message.includes("JSON") ||
    response.message.startsWith("Unexpected token")
  ) {
    return {
      type: response.type,
      messageKind: "invalid JSON",
      stackIncludesMessage: response.stack?.includes(response.message) === true,
    };
  }
  return {
    type: response.type,
    message: response.message,
    ...(response.stack === undefined
      ? {}
      : { stackIncludesMessage: response.stack.includes(response.message) }),
  };
}

function restoreProperty(
  target: object,
  name: PropertyKey,
  descriptor: PropertyDescriptor | undefined,
): void {
  if (descriptor === undefined) {
    Reflect.deleteProperty(target, name);
  } else {
    Object.defineProperty(target, name, descriptor);
  }
}
