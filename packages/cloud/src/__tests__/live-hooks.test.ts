import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { renderToTree } from "@still-react/core";
import { CloudProvider } from "../provider.js";
import {
  useCalendar,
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
  GmailInbox,
  LinearIssue,
  RssHeadline,
  StockQuote,
  TodoistTask,
  Transit,
} from "../types.js";

const notification: GitHubNotification = {
  id: "n1",
  title: "CI failed",
  repo: "still-desk",
  reason: "ci_activity",
  url: "https://github.com/erikras/still-desk/pull/9",
  updatedAt: "2026-08-30T15:00:00Z",
};

const issue: LinearIssue = {
  identifier: "ENG-9",
  title: "Render live hooks",
  state: "Todo",
  url: "https://linear.app/still/issue/ENG-9",
};

const task: TodoistTask = {
  id: "t1",
  content: "Review hooks",
  due: "2026-08-30",
  priority: 4,
  url: "https://todoist.com/showTask?id=t1",
};

const headline: RssHeadline = {
  title: "Headline",
  url: "https://example.com/headline",
  source: "Example",
  publishedAt: "2026-08-30T08:00:00Z",
};

const gmail: GmailInbox = {
  unreadCount: 3,
  latest: [
    {
      from: "Ada Lovelace",
      subject: "Notes from the lab",
      url: "https://mail.google.com/mail/u/0/#inbox/abc",
    },
  ],
};

const transit: Transit = {
  label: "L4 Atocha",
  departures: [{ when: "18:24", headsign: "Toledo" }],
  etaMinutes: 7,
};

const meeting: CalendarEvent = {
  time: "19:00",
  title: "Design review",
  detail: "Teams",
};

const quote: StockQuote = {
  symbol: "MSFT",
  price: 428.5,
  changePercent: 1.25,
};

const populated: CloudValue = {
  githubNotifications: [notification],
  linear: [issue],
  todoist: [task],
  rss: [headline],
  gmail,
  transit,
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
  it("returns an empty inbox when gmail is missing", async () => {
    async function Child() {
      const inbox = await useGmail();
      return createElement(
        "text",
        null,
        `${inbox.unreadCount} ${inbox.latest.length}`,
      );
    }
    const tree = await renderHookText({}, Child);
    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "0 0" }],
    });
  });

  it("returns injected mail", async () => {
    async function Child() {
      const inbox = await useGmail();
      return createElement(
        "text",
        null,
        `${inbox.unreadCount} ${inbox.latest[0]?.subject ?? ""}`,
      );
    }
    const tree = await renderHookText(populated, Child);
    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "3 Notes from the lab" }],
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
  it("returns empty departures when transit is missing", async () => {
    async function Child() {
      const stop = await useTransit();
      return createElement(
        "text",
        null,
        `${stop.label}|${stop.departures.length}|${stop.etaMinutes}`,
      );
    }
    const tree = await renderHookText({}, Child);
    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "|0|0" }],
    });
  });

  it("returns injected departures", async () => {
    async function Child() {
      const stop = await useTransit();
      return createElement(
        "text",
        null,
        `${stop.label} ${stop.departures[0]?.headsign ?? ""} ${stop.etaMinutes}`,
      );
    }
    const tree = await renderHookText(populated, Child);
    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "L4 Atocha Toledo 7" }],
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
      children: [{ kind: "text", text: "MSFT 428.5 1.25" }],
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
