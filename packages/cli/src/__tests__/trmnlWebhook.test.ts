import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTrmnlWebhookPush } from "../trmnlWebhook.js";

const mocks = vi.hoisted(() => ({
  readFile: vi.fn(),
}));

vi.mock("node:fs/promises", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:fs/promises")>()),
  readFile: mocks.readFile,
}));

const fakeUuid = "test-plugin-uuid";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-08-20T12:00:00Z"));
  vi.resetAllMocks();
  vi.stubEnv("TRMNL_PLUGIN_UUID", "");
  mocks.readFile.mockRejectedValue(new Error("missing .env"));
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("createTrmnlWebhookPush", () => {
  it("stays disabled when neither the environment nor .env sets a UUID", async () => {
    const webhook = await createTrmnlWebhookPush({
      cwd: "/repo",
      env: {},
      log: vi.fn(),
    });
    const processEnvironmentWebhook = await createTrmnlWebhookPush({
      cwd: "/repo",
      log: vi.fn(),
    });

    expect({
      webhook,
      processEnvironmentWebhook,
      envReads: mocks.readFile.mock.calls,
      fetchCalls: vi.mocked(fetch).mock.calls,
    }).toMatchInlineSnapshot(`
      {
        "envReads": [
          [
            "/repo/.env",
            "utf8",
          ],
        ],
        "fetchCalls": [],
        "processEnvironmentWebhook": undefined,
        "webhook": undefined,
      }
    `);
  });

  it("treats empty and whitespace-only environment UUIDs as unset", async () => {
    const results = [];
    for (const [label, value] of [
      ["empty", ""],
      ["whitespace-only", "  \t  "],
    ] as const) {
      const webhook = await createTrmnlWebhookPush({
        cwd: "/repo",
        env: { TRMNL_PLUGIN_UUID: value },
        log: vi.fn(),
      });
      results.push({ label, webhook });
    }

    expect({ results, envReads: mocks.readFile.mock.calls })
      .toMatchInlineSnapshot(`
        {
          "envReads": [],
          "results": [
            {
              "label": "empty",
              "webhook": undefined,
            },
            {
              "label": "whitespace-only",
              "webhook": undefined,
            },
          ],
        }
      `);
  });

  it("loads a UUID from .env without overriding an environment value", async () => {
    mocks.readFile.mockResolvedValue(
      `IGNORED=value\nTRMNL_PLUGIN_UUID= ${fakeUuid} \n`,
    );
    const fromFile = await createTrmnlWebhookPush({
      cwd: "/repo",
      env: {},
      log: vi.fn(),
    });
    const fromEnvironment = await createTrmnlWebhookPush({
      cwd: "/repo",
      env: { TRMNL_PLUGIN_UUID: fakeUuid },
      log: vi.fn(),
    });

    expect({
      fromFileEnabled: fromFile !== undefined,
      fromEnvironmentEnabled: fromEnvironment !== undefined,
      envReads: mocks.readFile.mock.calls,
    }).toMatchInlineSnapshot(`
      {
        "envReads": [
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

  it("ignores a .env file without a plugin UUID", async () => {
    mocks.readFile.mockResolvedValue("OTHER_SETTING=value\n");

    await expect(
      createTrmnlWebhookPush({ cwd: "/repo", env: {}, log: vi.fn() }),
    ).resolves.toBeUndefined();
  });

  it("posts the full HTML as merge_variables and never logs the UUID", async () => {
    const fetchMock = vi.mocked(fetch).mockResolvedValue({
      status: 204,
    } as Response);
    const logs: string[] = [];
    const webhook = await configuredWebhook(logs);

    webhook.push('<div class="layout layout--col">Full</div>');
    await flushPromises();

    expect({ fetchCalls: fetchMock.mock.calls, logs }).toMatchInlineSnapshot(`
      {
        "fetchCalls": [
          [
            "https://trmnl.com/api/custom_plugins/test-plugin-uuid",
            {
              "body": "{\"merge_variables\":{\"html\":\"<div class=\\\"layout layout--col\\\">Full</div>\"}}",
              "headers": {
                "Content-Type": "application/json",
              },
              "method": "POST",
            },
          ],
        ],
        "logs": [
          "[react-trmnl] posted to TRMNL (204)",
        ],
      }
    `);
    expect(logs.join("\n")).not.toContain(fakeUuid);

    webhook.close();
  });

  it("logs 429 and other HTTP statuses without stopping later posts", async () => {
    const fetchMock = vi
      .mocked(fetch)
      .mockResolvedValueOnce({ status: 429 } as Response)
      .mockResolvedValueOnce({ status: 503 } as Response);
    const logs: string[] = [];
    const webhook = await configuredWebhook(logs);

    webhook.push("<div>first</div>");
    await flushPromises();
    webhook.push("<div>watcher continues</div>");
    await vi.advanceTimersByTimeAsync(2 * 60 * 1_000);
    await flushPromises();

    expect({
      bodies: fetchMock.mock.calls.map(([, init]) => init?.body),
      logs,
    }).toMatchInlineSnapshot(`
      {
        "bodies": [
          "{\"merge_variables\":{\"html\":\"<div>first</div>\"}}",
          "{\"merge_variables\":{\"html\":\"<div>watcher continues</div>\"}}",
        ],
        "logs": [
          "[react-trmnl] posted to TRMNL (429)",
          "[react-trmnl] posted to TRMNL (503)",
        ],
      }
    `);

    webhook.close();
  });

  it("swallows network failures without exposing their secret-bearing message", async () => {
    vi.mocked(fetch).mockRejectedValue(
      new Error(`request failed for ${fakeUuid}`),
    );
    const logs: string[] = [];
    const webhook = await configuredWebhook(logs);

    expect(() => webhook.push("<div>full</div>")).not.toThrow();
    await flushPromises();

    expect(logs).toEqual(["[react-trmnl] could not post to TRMNL"]);
    expect(logs.join("\n")).not.toContain(fakeUuid);

    webhook.close();
  });

  it("posts immediately, then coalesces renders to the latest HTML every two minutes", async () => {
    const fetchMock = vi.mocked(fetch).mockResolvedValue({
      status: 200,
    } as Response);
    const webhook = await configuredWebhook([]);

    webhook.push("<div>first</div>");
    await vi.advanceTimersByTimeAsync(60_000);
    webhook.push("<div>stale</div>");
    await vi.advanceTimersByTimeAsync(50_000);
    webhook.push("<div>latest</div>");
    await vi.advanceTimersByTimeAsync(9_999);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1);
    expect(
      fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init?.body))),
    ).toMatchInlineSnapshot(`
      [
        {
          "merge_variables": {
            "html": "<div>first</div>",
          },
        },
        {
          "merge_variables": {
            "html": "<div>latest</div>",
          },
        },
      ]
    `);

    webhook.push("<div>cancelled on close</div>");
    webhook.close();
    webhook.close();
    await vi.advanceTimersByTimeAsync(2 * 60 * 1_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

async function configuredWebhook(logs: string[]) {
  const webhook = await createTrmnlWebhookPush({
    cwd: "/repo",
    env: { TRMNL_PLUGIN_UUID: fakeUuid },
    log(message) {
      logs.push(message);
    },
  });
  if (webhook === undefined) {
    throw new Error("expected configured webhook");
  }
  return webhook;
}

async function flushPromises(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}
