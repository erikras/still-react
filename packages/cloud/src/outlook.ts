import { liveText, mapLiveArray } from "./live.js";
import type { CalendarEvent, CloudValue } from "./types.js";

export async function fetchOutlook(
  events: readonly CalendarEvent[] | null | undefined,
  _cloud: CloudValue | null = null,
): Promise<readonly CalendarEvent[]> {
  return mapLiveArray(events, toOutlookEvent);
}

function toOutlookEvent(value: unknown): CalendarEvent | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const item = value as Partial<CalendarEvent>;
  const time = liveText(item.time);
  const title = liveText(item.title, "Untitled event");
  if (!time || !title) {
    return null;
  }
  return {
    time,
    title,
    detail: liveText(item.detail) ?? "",
  };
}
