import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { renderToTree } from "@still-react/core";
import { CloudProvider } from "../provider.js";
import {
  useGitHubNotifications,
  useLinear,
  useRss,
  useTodoist,
} from "../hooks.js";
import type {
  CloudValue,
  GitHubNotification,
  LinearIssue,
  RssHeadline,
  TodoistTask,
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

const populated: CloudValue = {
  githubNotifications: [notification],
  linear: [issue],
  todoist: [task],
  rss: [headline],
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
