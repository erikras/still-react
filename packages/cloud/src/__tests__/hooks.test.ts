import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { renderToTree } from "@still-react/core";
import { CloudProvider } from "../provider.js";
import { useCalendar, usePullRequests, useWeather } from "../hooks.js";
import type { CloudValue } from "../types.js";

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

describe("cloud hooks", () => {
  it("throws when the provider is missing", async () => {
    async function Child() {
      await useWeather({ latitude: 1, longitude: 2, timezone: "UTC" });
      return createElement("text", null, "nope");
    }

    await expect(renderToTree(createElement(Child))).rejects.toThrow(
      "Still Cloud provider is missing",
    );
  });

  it("loads weather, calendar, and pull requests from provider tokens", async () => {
    const later = new Date(Date.now() + 60 * 60 * 1000);
    const laterEnd = new Date(later.getTime() + 30 * 60 * 1000);
    const cloud: CloudValue = {
      calendars: [
        {
          accessToken: "cal",
          calendarId: "primary",
          timezone: "Europe/Madrid",
        },
      ],
      github: { token: "gh", search: "is:pr is:open", perPage: 5 },
      fetch: async (input) => {
        const url = String(input instanceof Request ? input.url : input);
        if (url.includes("open-meteo")) {
          return jsonResponse({
            current: { temperature_2m: 21, weather_code: 1 },
          });
        }
        if (url.includes("googleapis.com/calendar")) {
          return jsonResponse({
            items: [
              {
                summary: "Stub event",
                location: "desk",
                start: { dateTime: later.toISOString() },
                end: { dateTime: laterEnd.toISOString() },
              },
            ],
          });
        }
        if (url.includes("api.github.com/graphql")) {
          return jsonResponse({
            data: {
              search: {
                nodes: [
                  {
                    number: 1,
                    title: "Stub PR",
                    isDraft: false,
                    reviewDecision: null,
                    repository: { name: "still-desk" },
                  },
                ],
              },
            },
          });
        }
        throw new Error(`unexpected fetch ${url}`);
      },
    };

    async function Child() {
      const weatherPromise = useWeather({
        latitude: 40.42,
        longitude: -3.7,
        timezone: "Europe/Madrid",
      });
      const calendarPromise = useCalendar();
      const pullRequestsPromise = usePullRequests();
      const weather = await weatherPromise;
      const calendar = await calendarPromise;
      const pullRequests = await pullRequestsPromise;
      return createElement(
        "text",
        null,
        `${weather.temperature} ${weather.condition} ${calendar[0]?.title} ${pullRequests[0]?.title}`,
      );
    }

    const tree = await renderToTree(
      createElement(
        CloudProvider,
        { value: cloud },
        createElement("screen", null, createElement(Child)),
      ),
    );

    expect(tree).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "21C SUNNY Stub event Stub PR" }],
    });
  });
});
