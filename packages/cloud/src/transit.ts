import { liveNumber, liveText, mapLiveArray } from "./live.js";
import type { CloudValue, Transit, TransitDeparture } from "./types.js";

const EMPTY_TRANSIT: Transit = {
  label: "",
  departures: [],
  etaMinutes: 0,
};

export async function fetchTransit(
  transit: Transit | null | undefined,
  _cloud: CloudValue | null = null,
): Promise<Transit> {
  if (transit == null || typeof transit !== "object" || Array.isArray(transit)) {
    return EMPTY_TRANSIT;
  }
  const etaMinutes = liveNumber(transit.etaMinutes);
  return {
    label: liveText(transit.label) ?? "",
    departures: mapLiveArray(transit.departures, toTransitDeparture),
    etaMinutes: etaMinutes ?? 0,
  };
}

function toTransitDeparture(value: unknown): TransitDeparture | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const item = value as Partial<TransitDeparture>;
  const when = liveText(item.when);
  const headsign = liveText(item.headsign);
  if (!when || !headsign) {
    return null;
  }
  return { when, headsign };
}
