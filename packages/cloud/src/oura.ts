import { liveText, mapLiveArray } from "./live.js";
import type { CloudValue, OuraNight } from "./types.js";

export async function fetchOura(
  nights: readonly OuraNight[] | null | undefined,
  _cloud: CloudValue | null = null,
): Promise<readonly OuraNight[]> {
  return mapLiveArray(nights, toOuraNight);
}

function toOuraNight(value: unknown): OuraNight | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const item = value as Partial<OuraNight>;
  const day = liveText(item.day);
  if (!day) {
    return null;
  }
  return {
    day,
    sleepScore: liveText(item.sleepScore) ?? "",
    readiness: liveText(item.readiness) ?? "",
    bedtime: liveText(item.bedtime) ?? "",
  };
}
