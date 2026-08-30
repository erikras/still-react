import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { renderToTree } from "@still-react/core";
import { CloudProvider } from "../provider.js";
import {
  useEnphase,
  useHomeAssistant,
  useJira,
  useLunchMoney,
  useNotion,
  useOura,
  usePagerDuty,
  useParcels,
  useReadwise,
  useSlack,
  useStrava,
  useToggl,
} from "../hooks.js";
import type { CloudValue } from "../types.js";

const populated: CloudValue = {
  homeAssistant: [
    {
      entityId: "sensor.office_temp",
      state: "21.4",
      friendlyName: "Office",
    },
  ],
  notion: [
    {
      id: "p1",
      title: "Roadmap",
      url: "https://notion.so/roadmap",
      lastEdited: "2026-08-30T10:00:00Z",
    },
  ],
  slack: [{ ts: "1725030000.000100", user: "U123", text: "Ship it" }],
  packages: [
    {
      trackingNumber: "1Z999",
      slug: "ups",
      title: "Desk stand",
      status: "InTransit",
      eta: "2026-09-02",
    },
  ],
  jira: [
    {
      key: "ENG-12",
      title: "Ship cloud hooks",
      status: "In Progress",
      updatedAt: "2026-08-30T11:00:00Z",
      url: "https://still.atlassian.net/browse/ENG-12",
    },
  ],
  toggl: [
    {
      id: "88",
      description: "Write hooks",
      start: "2026-08-30T08:00:00Z",
      stop: "2026-08-30T10:00:00Z",
      duration: "7200",
    },
  ],
  strava: [
    {
      id: "42",
      name: "Morning run",
      type: "Run",
      distance: "5200",
      movingTime: "1500",
      startDate: "2026-08-30T06:00:00Z",
    },
  ],
  readwise: [
    {
      id: "h1",
      text: "Make it work",
      title: "Still",
      author: "Erik",
      highlightedAt: "2026-08-30T09:00:00Z",
    },
  ],
  oura: [
    {
      day: "2026-08-29",
      sleepScore: "84",
      readiness: "79",
      bedtime: "2026-08-28T22:10:00Z",
    },
  ],
  pagerduty: [
    {
      kind: "incident",
      id: "P1",
      title: "API latency",
      status: "triggered",
      detail: "2026-08-30T12:00:00Z",
    },
  ],
  enphase: [
    {
      systemId: "77",
      name: "Roof",
      day: "2026-08-30",
      productionKwh: "12.40",
      consumptionKwh: "8.10",
    },
  ],
  lunchMoney: [
    {
      category: "Groceries",
      spent: "84.20",
      budget: "200.00",
      remaining: "115.80",
    },
  ],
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

function describeArrayHook<T>(
  name: string,
  hook: () => Promise<readonly T[]>,
  missingLabel: string,
  populatedText: (items: readonly T[]) => string,
  expected: string,
) {
  describe(name, () => {
    it(`returns an empty list when ${missingLabel} is missing`, async () => {
      async function Child() {
        const items = await hook();
        return createElement("text", null, String(items.length));
      }
      const tree = await renderHookText({}, Child);
      expect(tree).toEqual({
        kind: "screen",
        children: [{ kind: "text", text: "0" }],
      });
    });

    it("returns injected values", async () => {
      async function Child() {
        const items = await hook();
        return createElement("text", null, populatedText(items));
      }
      const tree = await renderHookText(populated, Child);
      expect(tree).toEqual({
        kind: "screen",
        children: [{ kind: "text", text: expected }],
      });
    });

    it("throws when the provider is missing", async () => {
      async function Child() {
        await hook();
        return createElement("text", null, "nope");
      }
      await expect(renderHookText(undefined, Child)).rejects.toThrow(
        "Still Cloud provider is missing",
      );
    });
  });
}

describeArrayHook(
  "useHomeAssistant",
  useHomeAssistant,
  "homeAssistant",
  (items) => `${items[0]?.entityId} ${items[0]?.state}`,
  "sensor.office_temp 21.4",
);
describeArrayHook(
  "useNotion",
  useNotion,
  "notion",
  (items) => items[0]?.title ?? "",
  "Roadmap",
);
describeArrayHook(
  "useSlack",
  useSlack,
  "slack",
  (items) => items[0]?.text ?? "",
  "Ship it",
);
describeArrayHook(
  "useParcels",
  useParcels,
  "packages",
  (items) => `${items[0]?.trackingNumber} ${items[0]?.status}`,
  "1Z999 InTransit",
);
describeArrayHook(
  "useJira",
  useJira,
  "jira",
  (items) => `${items[0]?.key} ${items[0]?.title}`,
  "ENG-12 Ship cloud hooks",
);
describeArrayHook(
  "useToggl",
  useToggl,
  "toggl",
  (items) => items[0]?.description ?? "",
  "Write hooks",
);
describeArrayHook(
  "useStrava",
  useStrava,
  "strava",
  (items) => `${items[0]?.name} ${items[0]?.type}`,
  "Morning run Run",
);
describeArrayHook(
  "useReadwise",
  useReadwise,
  "readwise",
  (items) => items[0]?.text ?? "",
  "Make it work",
);
describeArrayHook(
  "useOura",
  useOura,
  "oura",
  (items) => `${items[0]?.day} ${items[0]?.sleepScore}`,
  "2026-08-29 84",
);
describeArrayHook(
  "usePagerDuty",
  usePagerDuty,
  "pagerduty",
  (items) => `${items[0]?.kind} ${items[0]?.title}`,
  "incident API latency",
);
describeArrayHook(
  "useEnphase",
  useEnphase,
  "enphase",
  (items) => `${items[0]?.name} ${items[0]?.productionKwh}`,
  "Roof 12.40",
);
describeArrayHook(
  "useLunchMoney",
  useLunchMoney,
  "lunchMoney",
  (items) => `${items[0]?.category} ${items[0]?.remaining}`,
  "Groceries 115.80",
);
