import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { renderToTree } from "@still-react/core";
import { CloudProvider } from "../provider.js";
import {
  DEFAULT_LINEAR_ISSUE_FILTER,
  hashLinearIssueFilter,
} from "../linear.js";
import {
  useCalendar,
  usePullRequests,
  useGitHubNotifications,
  useGmail,
  useLinear,
  useOutlook,
  useRss,
  useStocks,
  useTodoist,
  useTransit,
} from "../hooks.js";
import type {
  CalendarEvent,
  CloudValue,
  GitHubNotification,
  GmailMessage,
  LinearIssue,
  RssHeadline,
  StockQuote,
  TodoistTask,
  TransitTrip,
} from "../types.js";

const notification: GitHubNotification = {
  id: "n1",
  title: "CI failed",
  repository: "erikras/still-desk",
  reason: "ci_activity",
  type: "CheckSuite",
  updatedAt: "2026-08-30T15:00:00Z",
};

const issue: LinearIssue = {
  identifier: "ENG-9",
  title: "Render live hooks",
  state: "Todo",
  url: "https://linear.app/still/issue/ENG-9",
};

const customLinearFilter = { team: { key: { eq: "WEB" } } } as const;
const customIssue: LinearIssue = {
  identifier: "WEB-10",
  title: "Custom filter issue",
  state: "In Progress",
  url: "https://linear.app/still/issue/WEB-10",
};

const task: TodoistTask = {
  id: "t1",
  content: "Review hooks",
  due: "2026-08-30",
  url: "https://todoist.com/showTask?id=t1",
};

const headline: RssHeadline = {
  title: "Headline",
  url: "https://example.com/headline",
  published: "2026-08-30T08:00:00Z",
  feed: "Example",
};

const mail: GmailMessage = {
  id: "m1",
  from: "Ada Lovelace",
  subject: "Notes from the lab",
  snippet: "See attached",
  date: "Sun, 30 Aug 2026",
};

const trip: TransitTrip = {
  label: "L4 Atocha",
  from: "Atocha",
  to: "Toledo",
  departure: "18:24",
  arrival: "19:10",
  duration: "46 mins",
  line: "L4",
};

const meeting: CalendarEvent = {
  time: "19:00",
  title: "Design review",
  detail: "Teams",
};

const quote: StockQuote = {
  symbol: "MSFT",
  price: "428.50",
  change: "+1.25",
  changePercent: "+1.25%",
};

const populated: CloudValue = {
  githubNotifications: [notification],
  linear: [issue],
  linearByFilter: {
    [hashLinearIssueFilter(customLinearFilter)]: [customIssue],
  },
  todoist: [task],
  rss: [headline],
  gmail: [mail],
  transit: [trip],
  outlook: [meeting],
  stocks: [quote],
};

async function renderHookText(
  value: CloudValue | undefined,
  Child: () => Promise<ReturnType<typeof createElement>>,
) {
  const element = value
    ? createElement(
        CloudProvider,
        { value },
        createElement("screen", null, createElement(Child)),
      )
    : createElement(Child);
  return renderToTree(element);
}

describe("useGitHubNotifications", () => {
  it("returns an empty list when githubNotifications is missing", async () => {
    async function Child() {
      const items = await useGitHubNotifications();
      return createElement("text", null, String(items.length));
    }
    const tree = await renderHookText({}, Child);
    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "0" }],
    });
  });

  it("returns injected notifications", async () => {
    async function Child() {
      const items = await useGitHubNotifications();
      return createElement("text", null, items[0]?.title ?? "");
    }
    const tree = await renderHookText(populated, Child);
    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "CI failed" }],
    });
  });

  it("throws when the provider is missing", async () => {
    async function Child() {
      await useGitHubNotifications();
      return createElement("text", null, "nope");
    }
    await expect(renderHookText(undefined, Child)).rejects.toThrow(
      "Still Cloud provider is missing",
    );
  });
});

describe("useLinear", () => {
  it("returns an empty list when linear is missing", async () => {
    async function Child() {
      const items = await useLinear();
      return createElement("text", null, String(items.length));
    }
    const tree = await renderHookText({}, Child);
    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "0" }],
    });
  });

  it("returns injected issues", async () => {
    async function Child() {
      const items = await useLinear();
      return createElement(
        "text",
        null,
        `${items[0]?.identifier} ${items[0]?.title}`,
      );
    }
    const tree = await renderHookText(populated, Child);
    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "ENG-9 Render live hooks" }],
    });
  });

  it("returns the result matching a custom filter hash", async () => {
    async function Child() {
      const items = await useLinear(customLinearFilter);
      return createElement("text", null, items[0]?.identifier ?? "");
    }
    const tree = await renderHookText(populated, Child);
    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "WEB-10" }],
    });
  });

  it("prefers cloud.linear for a structurally equivalent default filter", async () => {
    async function Child() {
      const items = await useLinear({
        state: { type: { nin: ["completed", "canceled"] } },
        assignee: { isMe: { eq: true } },
      });
      return createElement("text", null, items[0]?.identifier ?? "");
    }
    const tree = await renderHookText(populated, Child);
    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "ENG-9" }],
    });
  });

  it("collects the effective default and custom filters without returning data", async () => {
    const collected: unknown[] = [];
    async function Child() {
      const defaultPromise = useLinear();
      const customPromise = useLinear(customLinearFilter);
      const [defaultItems, customItems] = await Promise.all([
        defaultPromise,
        customPromise,
      ]);
      return createElement("text", null, `${defaultItems.length} ${customItems.length}`);
    }
    const tree = await renderHookText(
      {
        ...populated,
        collectLinearFilter(filter) {
          collected.push(filter);
        },
      },
      Child,
    );
    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "0 0" }],
    });
    expect(collected).toEqual([DEFAULT_LINEAR_ISSUE_FILTER, customLinearFilter]);
  });

  it("throws when the provider is missing", async () => {
    async function Child() {
      await useLinear();
      return createElement("text", null, "nope");
    }
    await expect(renderHookText(undefined, Child)).rejects.toThrow(
      "Still Cloud provider is missing",
    );
  });
});

describe("useTodoist", () => {
  it("returns an empty list when todoist is missing", async () => {
    async function Child() {
      const items = await useTodoist();
      return createElement("text", null, String(items.length));
    }
    const tree = await renderHookText({}, Child);
    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "0" }],
    });
  });

  it("returns injected tasks", async () => {
    async function Child() {
      const items = await useTodoist();
      return createElement("text", null, items[0]?.content ?? "");
    }
    const tree = await renderHookText(populated, Child);
    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "Review hooks" }],
    });
  });

  it("throws when the provider is missing", async () => {
    async function Child() {
      await useTodoist();
      return createElement("text", null, "nope");
    }
    await expect(renderHookText(undefined, Child)).rejects.toThrow(
      "Still Cloud provider is missing",
    );
  });
});

describe("useRss", () => {
  it("returns an empty list when rss is missing", async () => {
    async function Child() {
      const items = await useRss();
      return createElement("text", null, String(items.length));
    }
    const tree = await renderHookText({}, Child);
    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "0" }],
    });
  });

  it("returns injected headlines", async () => {
    async function Child() {
      const items = await useRss();
      return createElement("text", null, items[0]?.title ?? "");
    }
    const tree = await renderHookText(populated, Child);
    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "Headline" }],
    });
  });

  it("throws when the provider is missing", async () => {
    async function Child() {
      await useRss();
      return createElement("text", null, "nope");
    }
    await expect(renderHookText(undefined, Child)).rejects.toThrow(
      "Still Cloud provider is missing",
    );
  });
});

describe("useGmail", () => {
  it("returns an empty list when gmail is missing", async () => {
    async function Child() {
      const items = await useGmail();
      return createElement("text", null, String(items.length));
    }
    const tree = await renderHookText({}, Child);
    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "0" }],
    });
  });

  it("returns injected mail", async () => {
    async function Child() {
      const items = await useGmail();
      return createElement("text", null, items[0]?.subject ?? "");
    }
    const tree = await renderHookText(populated, Child);
    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "Notes from the lab" }],
    });
  });

  it("throws when the provider is missing", async () => {
    async function Child() {
      await useGmail();
      return createElement("text", null, "nope");
    }
    await expect(renderHookText(undefined, Child)).rejects.toThrow(
      "Still Cloud provider is missing",
    );
  });
});

describe("useTransit", () => {
  it("returns an empty list when transit is missing", async () => {
    async function Child() {
      const items = await useTransit();
      return createElement("text", null, String(items.length));
    }
    const tree = await renderHookText({}, Child);
    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "0" }],
    });
  });

  it("returns injected trips", async () => {
    async function Child() {
      const items = await useTransit();
      return createElement(
        "text",
        null,
        `${items[0]?.label} ${items[0]?.line ?? ""}`,
      );
    }
    const tree = await renderHookText(populated, Child);
    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "L4 Atocha L4" }],
    });
  });

  it("throws when the provider is missing", async () => {
    async function Child() {
      await useTransit();
      return createElement("text", null, "nope");
    }
    await expect(renderHookText(undefined, Child)).rejects.toThrow(
      "Still Cloud provider is missing",
    );
  });
});

describe("useOutlook", () => {
  it("returns an empty list when outlook is missing", async () => {
    async function Child() {
      const items = await useOutlook();
      return createElement("text", null, String(items.length));
    }
    const tree = await renderHookText({}, Child);
    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "0" }],
    });
  });

  it("returns injected meetings", async () => {
    async function Child() {
      const items = await useOutlook();
      return createElement(
        "text",
        null,
        `${items[0]?.time} ${items[0]?.title}`,
      );
    }
    const tree = await renderHookText(populated, Child);
    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "19:00 Design review" }],
    });
  });

  it("throws when the provider is missing", async () => {
    async function Child() {
      await useOutlook();
      return createElement("text", null, "nope");
    }
    await expect(renderHookText(undefined, Child)).rejects.toThrow(
      "Still Cloud provider is missing",
    );
  });

  it("leaves useCalendar on Google calendars", async () => {
    async function Child() {
      const googlePromise = useCalendar();
      const outlookPromise = useOutlook();
      const google = await googlePromise;
      const outlook = await outlookPromise;
      return createElement(
        "text",
        null,
        `${google.length} ${outlook[0]?.title ?? ""}`,
      );
    }
    const tree = await renderHookText(populated, Child);
    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "0 Design review" }],
    });
  });
});

describe("useStocks", () => {
  it("returns an empty list when stocks is missing", async () => {
    async function Child() {
      const items = await useStocks();
      return createElement("text", null, String(items.length));
    }
    const tree = await renderHookText({}, Child);
    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "0" }],
    });
  });

  it("returns injected quotes", async () => {
    async function Child() {
      const items = await useStocks();
      return createElement(
        "text",
        null,
        `${items[0]?.symbol} ${items[0]?.price} ${items[0]?.changePercent}`,
      );
    }
    const tree = await renderHookText(populated, Child);
    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "MSFT 428.50 +1.25%" }],
    });
  });

  it("throws when the provider is missing", async () => {
    async function Child() {
      await useStocks();
      return createElement("text", null, "nope");
    }
    await expect(renderHookText(undefined, Child)).rejects.toThrow(
      "Still Cloud provider is missing",
    );
  });
});

describe("host-resolved calendar events and pull requests", () => {
  const unreachable = async (): Promise<Response> => {
    throw new Error("a host-resolved hook must not fetch");
  };

  it("prefers resolved events and pull requests over sources, and cleans them", async () => {
    async function Child() {
      const eventsPromise = useCalendar();
      const pullsPromise = usePullRequests();
      const events = await eventsPromise;
      const pulls = await pullsPromise;
      return createElement(
        "text",
        null,
        JSON.stringify({ events, pulls }),
      );
    }
    const tree = await renderHookText(
      {
        calendars: [{ accessToken: "t", calendarId: "primary", timezone: "UTC" }],
        github: { token: "t", search: "is:pr" },
        fetch: unreachable,
        calendarEvents: [
          { time: "09:30", title: "Standup", detail: "" },
          { time: "", title: "No time", detail: "" },
          { time: "11:00", title: "", detail: "Room 2" } as never,
        ],
        githubPullRequests: [
          { number: 7, title: "Ship it", repository: "still", state: "approved" },
          { number: 0, title: "Bad number", repository: "still", state: "ready" },
          { number: 8, title: "Odd state", repository: "still", state: "merged" } as never,
        ],
      },
      Child,
    );
    expect(tree).toEqual({
      kind: "screen",
      children: [
        {
          kind: "text",
          text: JSON.stringify({
            events: [
              { time: "09:30", title: "Standup", detail: "" },
              { time: "11:00", title: "Untitled event", detail: "Room 2" },
            ],
            pulls: [
              { number: 7, title: "Ship it", repository: "still", state: "approved" },
              { number: 8, title: "Odd state", repository: "still", state: "ready" },
            ],
          }),
        },
      ],
    });
  });

  it("falls back to fetching when the host resolved nothing", async () => {
    async function Child() {
      const eventsPromise = useCalendar();
      const pullsPromise = usePullRequests();
      const events = await eventsPromise;
      const pulls = await pullsPromise;
      return createElement("text", null, `${events.length} ${pulls.length}`);
    }
    const tree = await renderHookText(
      { calendarEvents: null, githubPullRequests: undefined, fetch: unreachable },
      Child,
    );
    expect(tree).toEqual({ kind: "screen", children: [{ kind: "text", text: "0 0" }] });
  });
});

