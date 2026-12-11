/**
 * Ticks and labels, following Highcharts' rules so charts read the way TRMNL's
 * own charts do: a fixed tick count on the value axis, one label about every
 * 120 px along x, and 7.2k-style axis numbers.
 */

export interface Ticks {
  ticks: number[];
  min: number;
  max: number;
}

/**
 * Exactly `amount` ticks covering [low, high], on the smallest interval of
 * 1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, or 8 times a power of ten that fits. This
 * is where Highcharts' tickAmount lands on 2.4k to 7.2k for TRMNL's example.
 */
export function valueTicks(low: number, high: number, amount: number, fixed: { min?: number; max?: number } = {}): Ticks {
  if (fixed.min !== undefined && fixed.max !== undefined) {
    const step = (fixed.max - fixed.min) / (amount - 1);
    const ticks = Array.from({ length: amount }, (_, i) => clean(fixed.min! + step * i));
    return { ticks, min: fixed.min, max: fixed.max };
  }
  if (fixed.min !== undefined) low = fixed.min;
  if (fixed.max !== undefined) high = fixed.max;
  if (high <= low) {
    high = low === 0 ? 1 : low + Math.abs(low) * 0.5;
  }
  const rough = (high - low) / (amount - 1);
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  for (const multiple of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 15, 20]) {
    const interval = multiple * magnitude;
    let start = fixed.min ?? Math.floor(low / interval) * interval;
    if (fixed.max !== undefined) start = fixed.max - interval * (amount - 1);
    if (start <= low + 1e-9 && start + interval * (amount - 1) >= high - 1e-9) {
      const ticks = Array.from({ length: amount }, (_, i) => clean(start + interval * i));
      return { ticks, min: ticks[0] as number, max: ticks[amount - 1] as number };
    }
  }
  return { ticks: [low, high], min: low, max: high };
}

/** About one tick per `spacing` px between low and high, on 1, 2, 2.5, or 5 times a power of ten. */
export function looseTicks(low: number, high: number, length: number, spacing = 120): number[] {
  if (high <= low) return [low];
  const rough = (high - low) / Math.max(1, length / spacing);
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = nearest(rough / magnitude, [1, 2, 2.5, 5, 10]) * magnitude;
  const ticks: number[] = [];
  for (let value = Math.ceil(low / step - 1e-9) * step; value <= high + 1e-9; value += step) {
    ticks.push(clean(value));
  }
  return ticks;
}

/** Highcharts' normalizeTickInterval: the allowed multiple nearest the target, by midpoints. */
export function nearest(target: number, multiples: readonly number[]): number {
  for (let i = 0; i < multiples.length; i++) {
    const here = multiples[i] as number;
    const next = multiples[i + 1] ?? here;
    if (target <= (here + next) / 2) return here;
  }
  return multiples[multiples.length - 1] as number;
}

/** Highcharts' axis numbers: 6000 → "6k", 7200 → "7.2k", 2500000 → "2.5M". */
export function axisNumber(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1e9) return `${clean(value / 1e9)}G`;
  if (abs >= 1e6) return `${clean(value / 1e6)}M`;
  if (abs >= 1e3) return `${clean(value / 1e3)}k`;
  return `${clean(value)}`;
}

function clean(value: number): number {
  return +value.toPrecision(12);
}

// ── Time ────────────────────────────────────────────────────────────────────

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

type Unit = "minute" | "hour" | "day" | "week" | "month" | "year";

/** Highcharts' time units and the counts it allows of each. */
const UNITS: readonly { unit: Unit; ms: number; counts: readonly number[] }[] = [
  { unit: "minute", ms: MINUTE, counts: [1, 2, 5, 10, 15, 30] },
  { unit: "hour", ms: HOUR, counts: [1, 2, 3, 4, 6, 8, 12] },
  { unit: "day", ms: DAY, counts: [1, 2] },
  { unit: "week", ms: 7 * DAY, counts: [1, 2] },
  { unit: "month", ms: 30 * DAY, counts: [1, 2, 3, 4, 6] },
  { unit: "year", ms: 365 * DAY, counts: [1, 2, 5, 10, 20, 50, 100] },
];

export interface TimeTick {
  value: number;
  text: string;
}

/** Time ticks about every 120 px, on day, month, or year boundaries in the time zone. */
export function timeTicks(min: number, max: number, length: number, timeZone = "UTC"): TimeTick[] {
  if (max <= min) {
    return [{ value: min, text: formatTime(min, "day", timeZone) }];
  }
  const target = (max - min) / Math.max(1, length / 120);
  const steps = UNITS.flatMap(({ unit, ms, counts }) => counts.map((count) => ({ unit, count, ms: ms * count })));
  // The step nearest the target, by midpoints, as in nearest().
  const step = steps.find((here, i) => {
    const next = steps[i + 1];
    return next === undefined || target <= (here.ms + next.ms) / 2;
  }) as (typeof steps)[number];

  const ticks: TimeTick[] = [];
  if (step.unit === "month" || step.unit === "year") {
    const months = step.unit === "year" ? step.count * 12 : step.count;
    let { year, month } = wallDate(min, timeZone);
    month = Math.floor(month / months) * months;
    for (let guard = 0; guard < 1000; guard++) {
      const value = zonedTime(year, month, 1, 0, 0, timeZone);
      if (value > max) break;
      if (value >= min) ticks.push({ value, text: formatTime(value, step.unit, timeZone) });
      month += months;
      year += Math.floor(month / 12);
      month %= 12;
    }
    return ticks;
  }
  // Day, week, hour, and minute ticks fall on multiples of the step in wall time.
  const offset = zoneOffset(min, timeZone);
  for (let value = Math.ceil((min + offset) / step.ms) * step.ms - offset; value <= max; value += step.ms) {
    ticks.push({ value, text: formatTime(value, step.unit, timeZone) });
  }
  return ticks;
}

function formatTime(value: number, unit: Unit, timeZone: string): string {
  const options: Intl.DateTimeFormatOptions =
    unit === "minute" || unit === "hour"
      ? { hour: "numeric", minute: "2-digit" }
      : unit === "day" || unit === "week"
        ? { month: "short", day: "numeric" }
        : unit === "month"
          ? { month: "short" }
          : { year: "numeric" };
  return new Intl.DateTimeFormat("en-US", { ...options, timeZone }).format(value);
}

/** Milliseconds to add to a UTC time to get the zone's wall time. */
function zoneOffset(time: number, timeZone: string): number {
  const { year, month, day, hour, minute, second } = wallDate(time, timeZone);
  return Date.UTC(year, month, day, hour, minute, second) - Math.floor(time / 1000) * 1000;
}

function wallDate(time: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(time);
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return {
    year: part("year"),
    month: part("month") - 1,
    day: part("day"),
    hour: part("hour"),
    minute: part("minute"),
    second: part("second"),
  };
}

/** The UTC time of a wall-clock time in the zone. */
function zonedTime(year: number, month: number, day: number, hour: number, minute: number, timeZone: string): number {
  const guess = Date.UTC(year, month, day, hour, minute);
  return guess - zoneOffset(guess, timeZone);
}
