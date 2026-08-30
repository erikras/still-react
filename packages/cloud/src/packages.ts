import { liveText, mapLiveArray } from "./live.js";
import type { CloudValue, PackageTracking } from "./types.js";

export async function fetchParcels(
  parcels: readonly PackageTracking[] | null | undefined,
  _cloud: CloudValue | null = null,
): Promise<readonly PackageTracking[]> {
  return mapLiveArray(parcels, toPackageTracking);
}

function toPackageTracking(value: unknown): PackageTracking | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const item = value as Partial<PackageTracking>;
  const trackingNumber = liveText(item.trackingNumber);
  if (!trackingNumber) {
    return null;
  }
  return {
    trackingNumber,
    slug: liveText(item.slug) ?? "",
    title: liveText(item.title, trackingNumber) ?? trackingNumber,
    status: liveText(item.status) ?? "",
    eta: liveText(item.eta) ?? "",
  };
}
