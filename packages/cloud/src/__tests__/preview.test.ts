import { renderToMarkup } from "@still-react/trmnl";
import { createElement, type ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as hooks from "../hooks.js";
import { hashLinearIssueFilter } from "../linear.js";
import { renderPreview, type PreviewOptions } from "../preview.js";
import { CloudProvider } from "../provider.js";
import type { CloudValue } from "../types.js";

const MADRID = { latitude: 40.42, longitude: -3.7, timezone: "Europe/Madrid" };
const NOW = new Date("2026-06-01T10:00:00Z");
let id = 0;

function options(overrides: Partial<PreviewOptions> = {}): PreviewOptions {
  id += 1;
  return { id: `view-${id}`, samples: true, now: NOW, ...overrides };
}

function screen(...lines: string[]): ReactElement {
  return createElement(
    "screen" as string,
    null,
    ...lines.map((line, key) => createElement("text" as string, { key }, line)),
  );
}

const render = async (element: ReactElement): Promise<string[]> =>
  [...(await renderToMarkup(element)).matchAll(/<span[^>]*>([^<]*)</gu)].map(
    (match) => match[1] as string,
  );

interface Call {
  url: string;
  body?: unknown;
  authorization?: string | null;
}

/** Answers as stillcloud.dev and Open-Meteo do; `respond` may throw. */
function stubNetwork(respond: (call: Call) => Response): Call[] {
  const calls: Call[] = [];
  vi.stubGlobal("fetch", async (input: URL | string, init?: RequestInit) => {
    const call: Call = {
      url: String(input).replace(/\?.*$/u, ""),
      ...(typeof init?.body === "string" ? { body: JSON.parse(init.body) as unknown } : {}),
      authorization: new Headers(init?.headers).get("authorization"),
    };
    calls.push(call);
    return respond(call);
  });
  return calls;
}

const offline = (): never => {
  throw new TypeError("fetch failed");
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  (globalThis as Record<symbol, { cache: Map<string, unknown> }>)[
    Symbol.for("@still-react/cloud/preview")
  ]?.cache.clear();
});

describe("renderPreview without a key", () => {
  it("has samples for every hook, offline", async () => {
    stubNetwork(offline);
    const listHooks = Object.entries(hooks).filter(([name]) => name !== "useWeather") as Array<
      [string, () => Promise<readonly unknown[]>]
    >;
    const empty: string[] = [];
    async function Desk() {
      const [weather, ...lists] = await Promise.all([
        hooks.useWeather(MADRID),
        ...listHooks.map(([, hook]) => hook()),
      ]);
      lists.forEach((list, index) => {
        if (list.length === 0) empty.push(listHooks[index]?.[0] as string);
      });
      return screen(`${weather.temperature} ${weather.condition}`);
    }

    const { result, report } = await renderPreview(Desk, render, options());

    expect({
      result,
      empty,
      live: report?.live,
      sampled: [...(report?.sampled ?? [])].sort(),
      problem: report?.problem,
    }).toEqual({
      result: ["18C CLOUDY"],
      empty: [],
      live: [],
      sampled: Object.keys(hooks).sort(),
      problem: undefined,
    });
  });

  it("uses real weather when there is a network, and asks once", async () => {
    const calls = stubNetwork(() =>
      Response.json({ current: { temperature_2m: 31, weather_code: 0 } }),
    );
    async function Desk() {
      const weather = await hooks.useWeather(MADRID);
      return screen(`${weather.temperature} ${weather.condition}`);
    }
    const view = options();
    const first = await renderPreview(Desk, render, view);
    const second = await renderPreview(Desk, render, view);

    expect({ first, second, calls: calls.map(({ url }) => url) }).toEqual({
      first: { result: ["31C SUNNY"], report: { live: ["useWeather"], sampled: [] } },
      second: { result: ["31C SUNNY"], report: { live: ["useWeather"], sampled: [] } },
      calls: ["https://api.open-meteo.com/v1/forecast"],
    });
  });

  it("shows the sample issues for any Linear filter", async () => {
    async function Desk() {
      const [mine, team] = await Promise.all([
        hooks.useLinear(),
        hooks.useLinear({ team: { key: { eq: "WEB" } } }),
      ]);
      return screen(`${mine.length} ${team.length}`);
    }
    expect((await renderPreview(Desk, render, options())).result).toEqual(["3 3"]);
  });

  it("passes now to a component and leaves an element's props alone", async () => {
    const Desk = ({ now }: { now?: Date }) => screen(now?.toISOString() ?? "no now");
    expect([
      await renderPreview(Desk, render, options()),
      await renderPreview(createElement(Desk), render, options()),
    ]).toEqual([{ result: ["2026-06-01T10:00:00.000Z"] }, { result: ["no now"] }]);
  });

  it("does not replace a provider the view brings itself", async () => {
    async function Inner() {
      return screen((await hooks.useTodoist())[0]?.content ?? "none");
    }
    const value: CloudValue = {
      todoist: [{ id: "1", content: "Mine", url: "https://todoist.com/", due: null }],
    };
    const Desk = () => createElement(CloudProvider, { value }, createElement(Inner));

    expect(await renderPreview(Desk, render, options())).toEqual({ result: ["Mine"] });
  });

  it("does not supply samples when they are not allowed", async () => {
    async function Desk() {
      await hooks.useCalendar();
      return screen("unreachable");
    }
    const Plain = ({ now }: { now: Date }) => screen(String(now.getUTCHours()));

    await expect(renderPreview(Desk, render, options({ samples: false }))).rejects.toThrow(
      "Still Cloud provider is missing",
    );
    expect(await renderPreview(Plain, render, options({ samples: false }))).toEqual({
      result: ["10"],
    });
  });
});

describe("renderPreview with a key", () => {
  const event = { time: "09:00", title: "Real meeting", detail: "" };
  async function Calendar() {
    return screen((await hooks.useCalendar())[0]?.title ?? "none");
  }

  it("shows the account's data, fetched once a minute", async () => {
    const calls = stubNetwork(() => Response.json({ ok: true, value: { calendarEvents: [event] } }));
    const view = options({ key: "still_preview_test" });

    const first = await renderPreview(Calendar, render, view);
    await renderPreview(Calendar, render, view);
    const afterTwo = calls.length;
    vi.setSystemTime(NOW.getTime() + 61_000);
    await renderPreview(Calendar, render, view);

    expect({ first, afterTwo, calls }).toEqual({
      first: { result: ["Real meeting"], report: { live: ["useCalendar"], sampled: [] } },
      afterTwo: 1,
      calls: Array(2).fill({
        url: "https://stillcloud.dev/api/preview/context",
        body: {},
        authorization: "Bearer still_preview_test",
      }),
    });
  });

  it("requests the Linear filters the view uses, and learns them once", async () => {
    const filter = { team: { key: { eq: "WEB" } } };
    const issue = { identifier: "WEB-1", title: "Real", url: "https://linear.app/x", state: "Todo" };
    const calls = stubNetwork(() =>
      Response.json({
        ok: true,
        value: { linear: [], linearByFilter: { [hashLinearIssueFilter(filter)]: [issue] } },
      }),
    );
    let renders = 0;
    async function Desk() {
      renders += 1;
      return screen((await hooks.useLinear(filter))[0]?.identifier ?? "none");
    }
    const view = options({ key: "still_preview_test" });
    const first = await renderPreview(Desk, render, view);
    const afterFirst = renders;
    await renderPreview(Desk, render, view);

    expect({ first, afterFirst, renders, bodies: calls.map(({ body }) => body) }).toEqual({
      first: { result: ["WEB-1"], report: { live: ["useLinear"], sampled: [] } },
      afterFirst: 2,
      renders: 3,
      bodies: [{ linearFilters: [filter] }],
    });
  });

  it("asks nothing of the account for a view without its hooks", async () => {
    const calls = stubNetwork(offline);
    const Desk = () => screen("Plain");
    expect({
      rendered: await renderPreview(Desk, render, options({ key: "still_preview_test" })),
      calls,
    }).toEqual({ rendered: { result: ["Plain"] }, calls: [] });
  });

  it("falls back to samples, then to the last real data, and says why", async () => {
    let respond: () => Response = offline;
    stubNetwork(() => respond());
    const view = options({ key: "still_preview_test" });

    const first = await renderPreview(Calendar, render, view);
    vi.setSystemTime(NOW.getTime() + 16_000);
    respond = () => Response.json({ ok: true, value: { calendarEvents: [event] } });
    await renderPreview(Calendar, render, view);
    vi.setSystemTime(NOW.getTime() + 120_000);
    respond = () =>
      Response.json({ ok: false, error: "This preview key is invalid or revoked." }, { status: 401 });
    const last = await renderPreview(Calendar, render, view);

    expect({ first, last }).toEqual({
      first: {
        result: ["Standup"],
        report: {
          live: [],
          sampled: ["useCalendar"],
          problem: "Could not reach Still Cloud for your data. Showing samples.",
        },
      },
      last: {
        result: ["Real meeting"],
        report: {
          live: ["useCalendar"],
          sampled: [],
          problem:
            "Still Cloud did not send your data (401): This preview key is invalid or revoked. Showing the last data it sent.",
        },
      },
    });
  });

  it("fails instead of falling back when samples are not allowed", async () => {
    stubNetwork(offline);
    await expect(
      renderPreview(Calendar, render, options({ key: "still_preview_test", samples: false })),
    ).rejects.toThrow("Could not reach Still Cloud for your data.");
  });
});
