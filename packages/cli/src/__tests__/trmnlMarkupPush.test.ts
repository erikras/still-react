import { Blob } from "node:buffer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTrmnlMarkupPush } from "../trmnlMarkupPush.js";

const mocks = vi.hoisted(() => ({
  readFile: vi.fn(),
  readdir: vi.fn(),
}));

vi.mock("node:fs/promises", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:fs/promises")>()),
  readFile: mocks.readFile,
  readdir: mocks.readdir,
}));

const fakePluginId = "12345";
const fakeApiKey = "user_test-api-key";
const fakeUuid = "test-webhook-uuid";
const pluginSourceDirectory = "/repo/examples/plugin/src";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-08-20T12:00:00Z"));
  vi.resetAllMocks();
  vi.stubEnv("TRMNL_PLUGIN_ID", "");
  vi.stubEnv("TRMNL_API_KEY", "");
  vi.stubEnv("TRMNL_PLUGIN_UUID", fakeUuid);
  mocks.readFile.mockRejectedValue(new Error("missing file"));
  mocks.readdir.mockResolvedValue([]);
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("createTrmnlMarkupPush", () => {
  it("stays silently disabled without a plugin id in the environment or .env", async () => {
    const logs: string[] = [];
    const fromExplicitEnvironment = await createTrmnlMarkupPush({
      cwd: "/repo",
      env: {},
      log(message) {
        logs.push(message);
      },
    });
    const fromProcessEnvironment = await createTrmnlMarkupPush({
      cwd: "/repo",
      log(message) {
        logs.push(message);
      },
    });
    mocks.readFile.mockResolvedValue(
      `TRMNL_PLUGIN_UUID=${fakeUuid}\nOTHER_SETTING=value\n`,
    );
    const fromUuidOnlyFile = await createTrmnlMarkupPush({
      cwd: "/repo",
      env: {},
      log(message) {
        logs.push(message);
      },
    });

    expect({
      fromExplicitEnvironment,
      fromProcessEnvironment,
      fromUuidOnlyFile,
      fileReads: mocks.readFile.mock.calls,
      fetchCalls: vi.mocked(fetch).mock.calls,
      logs,
    }).toMatchInlineSnapshot(`
      {
        "fetchCalls": [],
        "fileReads": [
          [
            "/repo/.env",
            "utf8",
          ],
          [
            "/repo/.env",
            "utf8",
          ],
        ],
        "fromExplicitEnvironment": undefined,
        "fromProcessEnvironment": undefined,
        "fromUuidOnlyFile": undefined,
        "logs": [],
      }
    `);
  });

  it("treats empty and whitespace-only environment values as unset", async () => {
    const logs: string[] = [];
    const results = [];
    for (const [label, pluginId, apiKey] of [
      ["empty id", "", fakeApiKey],
      ["whitespace id", "  \t  ", fakeApiKey],
      ["whitespace key", fakePluginId, "  \t  "],
    ] as const) {
      const push = await createTrmnlMarkupPush({
        cwd: "/repo",
        env: {
          TRMNL_PLUGIN_ID: pluginId,
          TRMNL_API_KEY: apiKey,
        },
        log(message) {
          logs.push(message);
        },
      });
      results.push({ label, push });
    }

    expect({ results, fileReads: mocks.readFile.mock.calls, logs })
      .toMatchInlineSnapshot(`
        {
          "fileReads": [],
          "logs": [
            "[react-trmnl] set TRMNL_API_KEY to push markup to the device",
          ],
          "results": [
            {
              "label": "empty id",
              "push": undefined,
            },
            {
              "label": "whitespace id",
              "push": undefined,
            },
            {
              "label": "whitespace key",
              "push": undefined,
            },
          ],
        }
      `);
  });

  it("loads id and key from .env without overriding process values", async () => {
    mocks.readFile.mockResolvedValue(
      [
        "IGNORED=value",
        `TRMNL_PLUGIN_UUID=${fakeUuid}`,
        `TRMNL_PLUGIN_ID= ${fakePluginId} `,
        `TRMNL_API_KEY= ${fakeApiKey} `,
        "",
      ].join("\n"),
    );
    const fromFile = await createTrmnlMarkupPush({
      cwd: "/repo",
      env: {},
      log: vi.fn(),
    });
    const fromEnvironment = await createTrmnlMarkupPush({
      cwd: "/repo",
      env: {
        TRMNL_PLUGIN_ID: fakePluginId,
        TRMNL_API_KEY: fakeApiKey,
      },
      log: vi.fn(),
    });

    expect({
      fromFileEnabled: fromFile !== undefined,
      fromEnvironmentEnabled: fromEnvironment !== undefined,
      fileReads: mocks.readFile.mock.calls,
    }).toMatchInlineSnapshot(`
      {
        "fileReads": [
          [
            "/repo/.env",
            "utf8",
          ],
        ],
        "fromEnvironmentEnabled": true,
        "fromFileEnabled": true,
      }
    `);

    fromFile?.close();
    fromEnvironment?.close();
  });

  it("logs the API key hint once when only the plugin id is set", async () => {
    const logs: string[] = [];
    const push = await createTrmnlMarkupPush({
      cwd: "/repo",
      env: { TRMNL_PLUGIN_ID: fakePluginId },
      log(message) {
        logs.push(message);
      },
    });

    expect({ push, fetchCalls: vi.mocked(fetch).mock.calls, logs })
      .toMatchInlineSnapshot(`
        {
          "fetchCalls": [],
          "logs": [
            "[react-trmnl] set TRMNL_API_KEY to push markup to the device",
          ],
          "push": undefined,
        }
      `);
    expectNoSecrets(logs);
  });

  it("does not mistake the webhook UUID for a numeric plugin id", async () => {
    const logs: string[] = [];
    const push = await createTrmnlMarkupPush({
      cwd: "/repo",
      env: {
        TRMNL_PLUGIN_ID: fakeUuid,
        TRMNL_API_KEY: fakeApiKey,
      },
      log(message) {
        logs.push(message);
      },
    });

    expect({ push, fetchCalls: vi.mocked(fetch).mock.calls, logs })
      .toMatchInlineSnapshot(`
        {
          "fetchCalls": [],
          "logs": [],
          "push": undefined,
        }
      `);
    expectNoSecrets(logs);
  });

  it("uploads a flat plugin archive as multipart form data", async () => {
    installPluginDirectory({
      "full.liquid": '<div class="layout layout--col">Full</div>',
      "settings.yml": "strategy: static\nrefresh_interval: 15\n",
      "shared.liquid": "{% comment %}shared{% endcomment %}\n",
    });
    const fetchMock = vi.mocked(fetch).mockResolvedValue(response(204, true));
    const logs: string[] = [];
    const push = await configuredPush(logs);

    push.push(pluginSourceDirectory);
    await flushPromises();

    expect({
      request: await requestSnapshot(fetchMock.mock.calls[0]),
      directoryReads: mocks.readdir.mock.calls,
      fileReads: mocks.readFile.mock.calls,
      logs,
    }).toMatchInlineSnapshot(`
      {
        "directoryReads": [
          [
            "/repo/examples/plugin/src",
            {
              "withFileTypes": true,
            },
          ],
        ],
        "fileReads": [
          [
            "/repo/examples/plugin/src/full.liquid",
          ],
          [
            "/repo/examples/plugin/src/settings.yml",
          ],
          [
            "/repo/examples/plugin/src/shared.liquid",
          ],
        ],
        "logs": [
          "[react-trmnl] uploaded markup to TRMNL (204)",
        ],
        "request": {
          "archive": [
            {
              "contents": "<div class="layout layout--col">Full</div>",
              "name": "full.liquid",
            },
            {
              "contents": "strategy: static
      refresh_interval: 15
      ",
              "name": "settings.yml",
            },
            {
              "contents": "{% comment %}shared{% endcomment %}
      ",
              "name": "shared.liquid",
            },
          ],
          "file": {
            "name": "plugin.zip",
            "type": "application/zip",
          },
          "formFields": [
            "file",
          ],
          "headers": {
            "Authorization": "Bearer user_test-api-key",
          },
          "method": "POST",
          "url": "https://trmnl.com/api/plugin_settings/12345/archive",
        },
      }
    `);
    expectNoSecrets(logs);

    push.close();
  });

  it("reports rejected keys and HTTP errors without stopping later uploads", async () => {
    installPluginDirectory({ "full.liquid": "<div>Full</div>" });
    vi.mocked(fetch)
      .mockResolvedValueOnce(response(401, false))
      .mockResolvedValueOnce(response(403, false))
      .mockResolvedValueOnce(response(503, false));
    const logs: string[] = [];
    const push = await configuredPush(logs);

    push.push(pluginSourceDirectory);
    await flushPromises();
    await vi.advanceTimersByTimeAsync(2 * 60 * 1_000);
    push.push(pluginSourceDirectory);
    await flushPromises();
    await vi.advanceTimersByTimeAsync(2 * 60 * 1_000);
    push.push(pluginSourceDirectory);
    await flushPromises();

    expect({ fetchCount: vi.mocked(fetch).mock.calls.length, logs })
      .toMatchInlineSnapshot(`
        {
          "fetchCount": 3,
          "logs": [
            "[react-trmnl] TRMNL API key was rejected (401)",
            "[react-trmnl] TRMNL API key was rejected (403)",
            "[react-trmnl] could not upload markup to TRMNL (503)",
          ],
        }
      `);
    expectNoSecrets(logs);

    push.close();
  });

  it("swallows archive and network errors without exposing secrets", async () => {
    installPluginDirectory({ "full.liquid": "x".repeat(1_000_001) });
    const archiveLogs: string[] = [];
    const archivePush = await configuredPush(archiveLogs);

    expect(() => archivePush.push(pluginSourceDirectory)).not.toThrow();
    await flushPromises();
    const archiveFetchCount = vi.mocked(fetch).mock.calls.length;
    archivePush.close();

    installPluginDirectory({ "full.liquid": "<div>Full</div>" });
    vi.mocked(fetch).mockRejectedValue(
      new Error(`request failed for ${fakePluginId} ${fakeApiKey} ${fakeUuid}`),
    );
    const networkLogs: string[] = [];
    const networkPush = await configuredPush(networkLogs);

    expect(() => networkPush.push(pluginSourceDirectory)).not.toThrow();
    await flushPromises();

    expect({
      archiveFetchCount,
      archiveLogs,
      networkFetchCount: vi.mocked(fetch).mock.calls.length,
      networkLogs,
    }).toMatchInlineSnapshot(`
      {
        "archiveFetchCount": 0,
        "archiveLogs": [
          "[react-trmnl] could not upload markup to TRMNL",
        ],
        "networkFetchCount": 1,
        "networkLogs": [
          "[react-trmnl] could not upload markup to TRMNL",
        ],
      }
    `);
    expectNoSecrets([...archiveLogs, ...networkLogs]);

    networkPush.close();
  });

  it("uploads immediately, then coalesces later renders to the latest directory", async () => {
    installPathEchoingPluginDirectory();
    const fetchMock = vi.mocked(fetch).mockResolvedValue(response(200, true));
    const push = await configuredPush([]);

    push.push("/repo/first");
    await flushPromises();
    await vi.advanceTimersByTimeAsync(60_000);
    push.push("/repo/stale");
    await vi.advanceTimersByTimeAsync(50_000);
    push.push("/repo/latest");
    await vi.advanceTimersByTimeAsync(9_999);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1);
    await flushPromises();
    expect(await Promise.all(fetchMock.mock.calls.map(requestSnapshot)))
      .toMatchInlineSnapshot(`
        [
          {
            "archive": [
              {
                "contents": "/repo/first/full.liquid",
                "name": "full.liquid",
              },
            ],
            "file": {
              "name": "plugin.zip",
              "type": "application/zip",
            },
            "formFields": [
              "file",
            ],
            "headers": {
              "Authorization": "Bearer user_test-api-key",
            },
            "method": "POST",
            "url": "https://trmnl.com/api/plugin_settings/12345/archive",
          },
          {
            "archive": [
              {
                "contents": "/repo/latest/full.liquid",
                "name": "full.liquid",
              },
            ],
            "file": {
              "name": "plugin.zip",
              "type": "application/zip",
            },
            "formFields": [
              "file",
            ],
            "headers": {
              "Authorization": "Bearer user_test-api-key",
            },
            "method": "POST",
            "url": "https://trmnl.com/api/plugin_settings/12345/archive",
          },
        ]
      `);

    push.push("/repo/cancelled-on-close");
    push.close();
    push.close();
    await vi.advanceTimersByTimeAsync(2 * 60 * 1_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

async function configuredPush(logs: string[]) {
  const push = await createTrmnlMarkupPush({
    cwd: "/repo",
    env: {
      TRMNL_PLUGIN_ID: fakePluginId,
      TRMNL_API_KEY: fakeApiKey,
      TRMNL_PLUGIN_UUID: fakeUuid,
    },
    log(message) {
      logs.push(message);
    },
  });
  if (push === undefined) {
    throw new Error("expected configured markup push");
  }
  return push;
}

function installPluginDirectory(files: Readonly<Record<string, string>>): void {
  mocks.readdir.mockResolvedValue([
    ...Object.keys(files).map((name) => directoryEntry(name, true)),
    directoryEntry("nested", false),
  ]);
  mocks.readFile.mockImplementation(async (path: string) => {
    const name = path.slice(path.lastIndexOf("/") + 1);
    return Buffer.from(files[name] as string);
  });
}

function installPathEchoingPluginDirectory(): void {
  mocks.readdir.mockResolvedValue([directoryEntry("full.liquid", true)]);
  mocks.readFile.mockImplementation(async (path: string) => Buffer.from(path));
}

function directoryEntry(name: string, isFile: boolean) {
  return { name, isFile: () => isFile };
}

function response(status: number, ok: boolean): Response {
  return { status, ok } as Response;
}

async function requestSnapshot(call: Parameters<typeof fetch> | undefined) {
  if (call === undefined) {
    throw new Error("expected fetch call");
  }
  const [url, init] = call;
  if (!(init?.body instanceof FormData)) {
    throw new Error("expected multipart form data");
  }
  const archive = init.body.get("file");
  if (!(archive instanceof Blob)) {
    throw new Error("expected plugin archive");
  }

  return {
    url,
    method: init.method,
    headers: init.headers,
    formFields: [...init.body.keys()],
    file: {
      name: "name" in archive ? archive.name : undefined,
      type: archive.type,
    },
    archive: readStoredZip(Buffer.from(await archive.arrayBuffer())),
  };
}

function readStoredZip(archive: Buffer): { name: string; contents: string }[] {
  const entries: { name: string; contents: string }[] = [];
  let offset = 0;
  while (archive.readUInt32LE(offset) === 0x04034b50) {
    const size = archive.readUInt32LE(offset + 18);
    const nameLength = archive.readUInt16LE(offset + 26);
    const extraLength = archive.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const contentsStart = nameStart + nameLength + extraLength;
    entries.push({
      name: archive.subarray(nameStart, nameStart + nameLength).toString(),
      contents: archive.subarray(contentsStart, contentsStart + size).toString(),
    });
    offset = contentsStart + size;
  }
  return entries;
}

function expectNoSecrets(logs: readonly string[]): void {
  const output = logs.join("\n");
  expect(output).not.toContain(fakePluginId);
  expect(output).not.toContain(fakeApiKey);
  expect(output).not.toContain(fakeUuid);
}

async function flushPromises(): Promise<void> {
  for (let index = 0; index < 10; index += 1) {
    await Promise.resolve();
  }
}
