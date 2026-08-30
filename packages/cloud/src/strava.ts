import { liveId, liveText, liveTimestamp, mapLiveArray } from "./live.js";
import type { CloudValue, StravaActivity } from "./types.js";

export async function fetchStrava(
  activities: readonly StravaActivity[] | null | undefined,
  _cloud: CloudValue | null = null,
): Promise<readonly StravaActivity[]> {
  return mapLiveArray(activities, toStravaActivity);
}

function toStravaActivity(value: unknown): StravaActivity | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const item = value as Partial<StravaActivity>;
  const id = liveId(item.id);
  if (!id) {
    return null;
  }
  return {
    id,
    name: liveText(item.name, "Untitled") ?? "Untitled",
    type: liveText(item.type) ?? "",
    distance: liveId(item.distance) ?? "",
    movingTime: liveId(item.movingTime) ?? "",
    startDate: liveTimestamp(item.startDate) ?? "",
  };
}
