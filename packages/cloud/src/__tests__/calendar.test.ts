import { describe, expect, it } from "vitest";
import { fetchCalendars } from "../calendar.js";
import type { CloudValue } from "../types.js";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("fetchCalendars", () => {
  it("keeps all-day events and remaining timed events", async () => {
    const now = new Date();
    const later = new Date(now.getTime() + 60 * 60 * 1000);
    const laterEnd = new Date(later.getTime() + 30 * 60 * 1000);
    const pastStart = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    const pastEnd = new Date(now.getTime() - 60 * 60 * 1000);
    const ymd = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Madrid",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);

    const cloud: CloudValue = {
      fetch: async () =>
        jsonResponse({
          items: [
            {
              summary: "Past standup",
              start: { dateTime: pastStart.toISOString() },
              end: { dateTime: pastEnd.toISOString() },
            },
            {
              summary: "Later pairing",
              location: "office",
              start: { dateTime: later.toISOString() },
              end: { dateTime: laterEnd.toISOString() },
            },
            {
              summary: "Holiday",
              start: { date: ymd },
              end: { date: ymd },
            },
            { status: "cancelled", summary: "Nope" },
          ],
        }),
    };

    const events = await fetchCalendars(
      [
        {
          accessToken: "t",
          calendarId: "primary",
          timezone: "Europe/Madrid",
        },
      ],
      cloud,
    );

    expect(events.map((event) => event.title)).toEqual([
      "Holiday",
      "Later pairing",
    ]);
    expect(events[0]?.time).toBe("ALL DAY");
    expect(events[0]?.detail).toBe("all day");
    expect(events[1]?.detail).toBe("office");
  });
});
