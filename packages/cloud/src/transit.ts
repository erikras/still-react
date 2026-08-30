import { liveText, mapLiveArray } from "./live.js";
import type { CloudValue, TransitTrip } from "./types.js";

export async function fetchTransit(
  trips: readonly TransitTrip[] | null | undefined,
  _cloud: CloudValue | null = null,
): Promise<readonly TransitTrip[]> {
  return mapLiveArray(trips, toTransitTrip);
}

function toTransitTrip(value: unknown): TransitTrip | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const item = value as Partial<TransitTrip>;
  const from = liveText(item.from);
  const to = liveText(item.to);
  if (!from || !to) {
    return null;
  }
  return {
    label: liveText(item.label) ?? `${from} to ${to}`,
    from,
    to,
    departure: liveText(item.departure) ?? "",
    arrival: liveText(item.arrival) ?? "",
    duration: liveText(item.duration) ?? "",
    line: liveText(item.line) ?? "",
  };
}
