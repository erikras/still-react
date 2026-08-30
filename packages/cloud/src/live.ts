import { asciiSanitize } from "./sanitize.js";

export function mapLiveArray<T>(
  value: unknown,
  map: (item: unknown) => T | null,
): readonly T[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .map(map)
    .filter((item): item is T => item !== null);
}

export function liveText(value: unknown, fallback = ""): string | null {
  if (typeof value !== "string") {
    return fallback.length > 0 ? fallback : null;
  }
  const result = asciiSanitize(value);
  if (result.length > 0) {
    return result;
  }
  return fallback.length > 0 ? fallback : null;
}

export function liveId(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return liveText(value);
}

export function liveUrl(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  try {
    const url = new URL(trimmed);
    if (
      (url.protocol !== "https:" && url.protocol !== "http:") ||
      url.username !== "" ||
      url.password !== ""
    ) {
      return null;
    }
    return trimmed;
  } catch {
    return null;
  }
}

export function liveTimestamp(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const result = asciiSanitize(value);
  return result.length > 0 ? result : null;
}

export function liveNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
