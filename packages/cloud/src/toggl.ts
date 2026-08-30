import { liveId, liveText, liveTimestamp, mapLiveArray } from "./live.js";
import type { CloudValue, TogglEntry } from "./types.js";

export async function fetchToggl(
  entries: readonly TogglEntry[] | null | undefined,
  _cloud: CloudValue | null = null,
): Promise<readonly TogglEntry[]> {
  return mapLiveArray(entries, toTogglEntry);
}

function toTogglEntry(value: unknown): TogglEntry | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const item = value as Partial<TogglEntry>;
  const id = liveId(item.id);
  if (!id) {
    return null;
  }
  return {
    id,
    description: liveText(item.description, "Untitled") ?? "Untitled",
    start: liveTimestamp(item.start) ?? "",
    stop: liveTimestamp(item.stop) ?? "",
    duration: liveId(item.duration) ?? "",
  };
}
