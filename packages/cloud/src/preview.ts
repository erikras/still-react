import { createElement, isValidElement, type ElementType, type ReactElement } from "react";
import { DEFAULT_LINEAR_ISSUE_FILTER, hashLinearIssueFilter } from "./linear.js";
import { SAMPLE_WEATHER, sampleCloudValue } from "./preview-samples.js";
import { CloudProvider } from "./provider.js";
import type { CloudFetch, CloudValue, LinearIssueFilter } from "./types.js";
import { OPEN_METEO_ENDPOINT } from "./weather.js";

const DEFAULT_ORIGIN = "https://stillcloud.dev";
const TIMEOUT_MS = 10_000;
const ACCOUNT_CACHE_MS = 60_000;
const WEATHER_CACHE_MS = 10 * 60_000;
/** How long a failed request is not repeated, so saves stay fast offline. */
const FAILURE_CACHE_MS = 15_000;
/** Find what the view uses, fetch it, and once more if the data changed that. */
const MAX_RENDERS = 3;

const DEFAULT_FILTER_HASH = hashLinearIssueFilter(DEFAULT_LINEAR_ISSUE_FILTER);

/** The CloudValue fields each hook reads. */
const HOOK_BY_FIELD: Partial<Record<keyof CloudValue, string>> = {
  calendarEvents: "useCalendar",
  githubPullRequests: "usePullRequests",
  githubNotifications: "useGitHubNotifications",
  linear: "useLinear",
  linearByFilter: "useLinear",
  todoist: "useTodoist",
  rss: "useRss",
  gmail: "useGmail",
  transit: "useTransit",
  outlook: "useOutlook",
  stocks: "useStocks",
  homeAssistant: "useHomeAssistant",
  notion: "useNotion",
  slack: "useSlack",
  packages: "useParcels",
  jira: "useJira",
  toggl: "useToggl",
  strava: "useStrava",
  readwise: "useReadwise",
  oura: "useOura",
  pagerduty: "usePagerDuty",
  enphase: "useEnphase",
  lunchMoney: "useLunchMoney",
};

export interface PreviewOptions {
  /** Identifies the view between renders, so later ones know what to fetch. */
  id: string;
  /**
   * Whether made-up data may stand in for real data. Turn it off for output
   * that can reach a device: hooks then use the account's data or fail.
   */
  samples: boolean;
  /** A Still Cloud preview key. With one, hooks get the account's real data. */
  key?: string;
  origin?: string;
  now?: Date;
}

/** Where the data of the hooks a view called came from. */
export interface PreviewReport {
  live: string[];
  sampled: string[];
  /** Why the account's data could not be loaded, when it could not. */
  problem?: string;
}

interface Used {
  /** Hooks that read the account's data. */
  hooks: Set<string>;
  weather: boolean;
  weatherSampled: boolean;
  filters: Map<string, LinearIssueFilter>;
}

interface Data {
  value: CloudValue;
  kind: "discovery" | "samples" | "account";
  problem?: string;
}

interface CacheEntry {
  value?: unknown;
  at?: number;
  error?: unknown;
  failedAt?: number;
}

interface PreviewState {
  cache: Map<string, CacheEntry>;
  used: Map<string, Used>;
}

// still dev re-imports a project on every save. This outlives that, so a save
// does not wait for the network.
const STATE_KEY = Symbol.for("@still-react/cloud/preview");
const shared = globalThis as typeof globalThis & { [STATE_KEY]?: PreviewState };
const state: PreviewState = (shared[STATE_KEY] ??= { cache: new Map(), used: new Map() });

/**
 * Renders a view the way Still Cloud does, with CloudProvider around it and
 * `now` as its prop, and says where its data came from. The report is
 * undefined when the view called no hooks.
 */
export async function renderPreview<T>(
  view: ReactElement | ElementType,
  render: (element: ReactElement) => T | Promise<T>,
  options: PreviewOptions,
): Promise<{ result: T; report?: PreviewReport }> {
  const now = options.now ?? new Date();
  const child = isValidElement(view) ? view : createElement(view as ElementType, { now });
  if (options.key === undefined && !options.samples) {
    return { result: await render(child) };
  }

  let known = options.key === undefined ? undefined : state.used.get(options.id);
  for (let renders = 1; ; renders += 1) {
    const data = await loadData(options, now, known);
    const used: Used = {
      hooks: new Set(),
      weather: false,
      weatherSampled: false,
      filters: new Map(),
    };
    const value = {
      ...data.value,
      linearByFilter: trackFilters(data, used),
      fetch: previewFetch(options, used),
    };
    const element = createElement(CloudProvider, { value: trackHooks(value, used) }, child);

    let outcome: { result: T } | { error: unknown };
    try {
      outcome = { result: await render(element) };
    } catch (error) {
      outcome = { error };
    }

    // Discovery showed that the view needs the account's data, or a render with
    // that data asked for Linear filters that were not in the request.
    const incomplete =
      data.kind === "discovery"
        ? used.hooks.size > 0
        : data.kind === "account" &&
          [...used.filters.keys()].some((hash) => known?.filters.has(hash) !== true);
    if (incomplete && renders < MAX_RENDERS) {
      known = used;
      continue;
    }
    if (options.key !== undefined) {
      state.used.set(options.id, used);
    }
    if ("error" in outcome) {
      throw outcome.error;
    }
    const report = reportFor(data, used);
    return { result: outcome.result, ...(report === undefined ? {} : { report }) };
  }
}

async function loadData(
  options: PreviewOptions,
  now: Date,
  known: Used | undefined,
): Promise<Data> {
  if (options.key === undefined) {
    return { value: sampleCloudValue(now), kind: "samples" };
  }
  // Until a view has called a hook, what it needs is unknown. Samples stand in
  // for that render, and its output is dropped if it used any.
  if (known === undefined || known.hooks.size === 0) {
    return { value: sampleCloudValue(now), kind: "discovery" };
  }
  const filters = [...known.filters.values()];
  const name = `account ${options.origin ?? ""} ${options.key} ${[...known.filters.keys()].sort().join(" ")}`;
  try {
    const value = await cached(name, ACCOUNT_CACHE_MS, () => fetchAccount(options, filters));
    return { value, kind: "account" };
  } catch (error) {
    if (!options.samples) {
      throw error;
    }
    const problem = error instanceof Error ? error.message : String(error);
    const last = state.cache.get(name)?.value as CloudValue | undefined;
    return last === undefined
      ? { value: sampleCloudValue(now), kind: "samples", problem: `${problem} Showing samples.` }
      : { value: last, kind: "account", problem: `${problem} Showing the last data it sent.` };
  }
}

function reportFor(data: Data, used: Used): PreviewReport | undefined {
  if (used.hooks.size === 0 && !used.weather) {
    return undefined;
  }
  const hooks = [...used.hooks];
  const weather = used.weather ? ["useWeather"] : [];
  const live = data.kind === "account";
  return {
    live: [...(live ? hooks : []), ...(used.weatherSampled ? [] : weather)],
    sampled: [...(live ? [] : hooks), ...(used.weatherSampled ? weather : [])],
    ...(data.problem === undefined ? {} : { problem: data.problem }),
  };
}

function trackHooks(value: CloudValue, used: Used): CloudValue {
  return new Proxy(value, {
    get(target, field, receiver) {
      const hook = HOOK_BY_FIELD[field as keyof CloudValue];
      if (hook !== undefined) {
        used.hooks.add(hook);
      }
      return Reflect.get(target, field, receiver) as unknown;
    },
  });
}

/** A filter's hash is its canonical JSON, so the filter can be read back. */
function trackFilters(data: Data, used: Used): NonNullable<CloudValue["linearByFilter"]> {
  return new Proxy(data.value.linearByFilter ?? {}, {
    get(target, hash, receiver) {
      if (typeof hash !== "string") {
        return Reflect.get(target, hash, receiver) as unknown;
      }
      if (hash !== DEFAULT_FILTER_HASH) {
        used.filters.set(hash, JSON.parse(hash) as LinearIssueFilter);
      }
      // Samples cannot be filtered, so every filter shows the same issues.
      return data.kind === "account" ? target[hash] : data.value.linear;
    },
  });
}

async function fetchAccount(
  options: PreviewOptions,
  linearFilters: readonly LinearIssueFilter[],
): Promise<CloudValue> {
  let response: Response;
  try {
    response = await fetch(`${options.origin ?? DEFAULT_ORIGIN}/api/preview/context`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${options.key as string}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(linearFilters.length === 0 ? {} : { linearFilters }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new Error("Could not reach Still Cloud for your data.");
  }
  const body = (await response.json().catch(() => ({}))) as {
    ok?: boolean;
    error?: string;
    value?: CloudValue;
  };
  if (!response.ok || body.ok !== true || body.value === undefined) {
    throw new Error(
      `Still Cloud did not send your data (${response.status}): ${body.error ?? "no reason given."}`,
    );
  }
  return body.value;
}

/** Weather needs no account, so it is real whenever there is a network. */
function previewFetch(options: PreviewOptions, used: Used): CloudFetch {
  return async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (!url.startsWith(OPEN_METEO_ENDPOINT)) {
      return fetch(input, init);
    }
    used.weather = true;
    try {
      const body = await cached(`weather ${url}`, WEATHER_CACHE_MS, async () => {
        const response = await fetch(input, init);
        if (!response.ok) {
          throw new Error(`Open-Meteo request failed with ${response.status}`);
        }
        return response.text();
      });
      return new Response(body, { headers: { "content-type": "application/json" } });
    } catch (error) {
      if (!options.samples) {
        throw error;
      }
      used.weatherSampled = true;
      return Response.json(SAMPLE_WEATHER);
    }
  };
}

async function cached<T>(name: string, maxAgeMs: number, load: () => Promise<T>): Promise<T> {
  const entry = state.cache.get(name) ?? {};
  state.cache.set(name, entry);
  if (entry.at !== undefined && Date.now() - entry.at < maxAgeMs) {
    return entry.value as T;
  }
  if (entry.failedAt !== undefined && Date.now() - entry.failedAt < FAILURE_CACHE_MS) {
    throw entry.error;
  }
  try {
    const value = await load();
    state.cache.set(name, { value, at: Date.now() });
    return value;
  } catch (error) {
    entry.error = error;
    entry.failedAt = Date.now();
    throw error;
  }
}
