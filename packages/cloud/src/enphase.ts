import { liveId, liveText, mapLiveArray } from "./live.js";
import type { CloudValue, EnphaseEnergy } from "./types.js";

export async function fetchEnphase(
  systems: readonly EnphaseEnergy[] | null | undefined,
  _cloud: CloudValue | null = null,
): Promise<readonly EnphaseEnergy[]> {
  return mapLiveArray(systems, toEnphaseEnergy);
}

function toEnphaseEnergy(value: unknown): EnphaseEnergy | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const item = value as Partial<EnphaseEnergy>;
  const systemId = liveId(item.systemId);
  if (!systemId) {
    return null;
  }
  return {
    systemId,
    name: liveText(item.name, systemId) ?? systemId,
    day: liveText(item.day) ?? "",
    productionKwh: liveText(item.productionKwh) ?? "",
    consumptionKwh: liveText(item.consumptionKwh) ?? "",
  };
}
