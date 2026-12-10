import { liveText, mapLiveArray } from "./live.js";
import { REQUEST_TIMEOUT_MS, cloudFetch } from "./request.js";
import { asciiSanitize } from "./sanitize.js";
import type { CalendarEvent, CalendarSource, CloudValue } from "./types.js";

const MAX_CALENDAR_EVENTS = 6;
const GOOGLE_CALENDAR_FETCH_LIMIT = 20;
const GOOGLE_CALENDAR_ENDPOINT =
  "https://www.googleapis.com/calendar/v3/calendars";

interface GoogleCalendarResponse {
  items?: unknown;
}

interface GoogleCalendarEventRecord {
  status?: unknown;
  summary?: unknown;
  location?: unknown;
  start?: unknown;
  end?: unknown;
}

interface GoogleCalendarDateTime {
  date?: unknown;
  dateTime?: unknown;
}

interface CalendarDayParts {
  year: number;
  month: number;
  day: number;
}

interface SortableCalendarEvent {
  event: CalendarEvent;
  isAllDay: boolean;
  startMs: number;
  endMs: number;
}

export async function fetchCalendars(
  sources: readonly CalendarSource[],
  cloud: CloudValue | null = null,
): Promise<readonly CalendarEvent[]> {
  const results = await Promise.allSettled(
    sources.map((source) => fetchGoogleCalendar(source, cloud)),
  );
  const now = Date.now();

  return results
    .flatMap((result) => (result.status === "fulfilled" ? result.value : []))
    .filter((event) => event.isAllDay || event.endMs > now)
    .sort(
      (left, right) =>
        Number(right.isAllDay) - Number(left.isAllDay) ||
        left.startMs - right.startMs,
    )
    .slice(0, MAX_CALENDAR_EVENTS)
    .map(({ event }) => event);
}

async function fetchGoogleCalendar(
  source: CalendarSource,
  cloud: CloudValue | null,
): Promise<readonly SortableCalendarEvent[]> {
  const { start, end } = calendarDayBounds(new Date(), source.timezone);
  const url = new URL(
    `${GOOGLE_CALENDAR_ENDPOINT}/${encodeURIComponent(source.calendarId)}/events`,
  );
  url.searchParams.set("timeMin", start.toISOString());
  url.searchParams.set("timeMax", end.toISOString());
  url.searchParams.set("timeZone", source.timezone);
  url.searchParams.set("singleEvents", "true");
  url.searchParams.set("orderBy", "startTime");
  url.searchParams.set("maxResults", String(GOOGLE_CALENDAR_FETCH_LIMIT));

  const response = await cloudFetch(cloud)(url, {
    headers: { Authorization: `Bearer ${source.accessToken}` },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`Google Calendar request failed with ${response.status}`);
  }

  const payload = (await response.json()) as GoogleCalendarResponse;
  if (!Array.isArray(payload.items)) {
    throw new Error("Google Calendar returned an invalid events result");
  }

  return payload.items
    .map((event) => toCalendarEvent(event, source.timezone))
    .filter((event): event is SortableCalendarEvent => event !== null);
}

function toCalendarEvent(
  value: unknown,
  timezone: string,
): SortableCalendarEvent | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const event = value as GoogleCalendarEventRecord;
  if (event.status === "cancelled") {
    return null;
  }

  const start = calendarDateTime(event.start);
  if (!start) {
    return null;
  }
  const timedStart = parseDateTime(start.dateTime);
  const allDayStart = parseCalendarDate(start.date);
  const sortStart = timedStart ?? allDayStart;
  if (!sortStart) {
    return null;
  }
  const isAllDay = timedStart === null;
  const time =
    timedStart === null
      ? "ALL DAY"
      : formatCalendarTime(timedStart, timezone);

  const title =
    typeof event.summary === "string"
      ? asciiSanitize(event.summary) || "Untitled event"
      : "Untitled event";
  const location =
    typeof event.location === "string" ? asciiSanitize(event.location) : "";
  const end = calendarDateTime(event.end);
  const timedEnd = parseDateTime(end?.dateTime);
  const startMs = sortStart.getTime();
  const detail = location
    ? location
    : isAllDay
      ? "all day"
      : timedEnd
        ? `until ${formatCalendarTime(timedEnd, timezone)}`
        : "";

  return {
    event: {
      time,
      title,
      detail: asciiSanitize(detail),
    },
    isAllDay,
    startMs,
    endMs: isAllDay ? startMs : (timedEnd?.getTime() ?? startMs),
  };
}

function calendarDateTime(value: unknown): GoogleCalendarDateTime | null {
  return typeof value === "object" && value !== null
    ? (value as GoogleCalendarDateTime)
    : null;
}

function parseDateTime(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  const result = new Date(value);
  return Number.isNaN(result.getTime()) ? null : result;
}

function parseCalendarDate(value: unknown): Date | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }
  return parseDateTime(`${value}T00:00:00Z`);
}

function formatCalendarTime(date: Date, timezone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: timezone,
  }).format(date);
}

function calendarDayBounds(
  now: Date,
  timezone: string,
): { start: Date; end: Date } {
  const today = calendarDayParts(now, timezone);
  const nextDayAtUtc = new Date(
    Date.UTC(today.year, today.month - 1, today.day + 1),
  );
  const tomorrow = {
    year: nextDayAtUtc.getUTCFullYear(),
    month: nextDayAtUtc.getUTCMonth() + 1,
    day: nextDayAtUtc.getUTCDate(),
  };
  return {
    start: localMidnight(today, timezone),
    end: localMidnight(tomorrow, timezone),
  };
}

function calendarDayParts(date: Date, timezone: string): CalendarDayParts {
  const parts = new Intl.DateTimeFormat("en-GB", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: timezone,
  }).formatToParts(date);
  return {
    year: datePart(parts, "year"),
    month: datePart(parts, "month"),
    day: datePart(parts, "day"),
  };
}

function localMidnight(parts: CalendarDayParts, timezone: string): Date {
  const target = Date.UTC(parts.year, parts.month - 1, parts.day);
  let candidate = target;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const observed = localDateTimeAsUtc(new Date(candidate), timezone);
    const correction = target - observed;
    candidate += correction;
    if (correction === 0) break;
  }
  return new Date(candidate);
}

function localDateTimeAsUtc(date: Date, timezone: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
    timeZone: timezone,
  }).formatToParts(date);
  return Date.UTC(
    datePart(parts, "year"),
    datePart(parts, "month") - 1,
    datePart(parts, "day"),
    datePart(parts, "hour"),
    datePart(parts, "minute"),
    datePart(parts, "second"),
  );
}

function datePart(
  parts: readonly Intl.DateTimeFormatPart[],
  type: Intl.DateTimeFormatPartTypes,
): number {
  const value = parts.find((part) => part.type === type)?.value;
  const result = value === undefined ? Number.NaN : Number(value);
  if (!Number.isInteger(result)) {
    throw new Error("Calendar timezone conversion failed");
  }
  return result;
}

export async function fetchLiveCalendarEvents(
  events: readonly CalendarEvent[] | null | undefined,
  _cloud: CloudValue | null = null,
): Promise<readonly CalendarEvent[]> {
  return mapLiveArray(events, toLiveCalendarEvent);
}

function toLiveCalendarEvent(value: unknown): CalendarEvent | null {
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
