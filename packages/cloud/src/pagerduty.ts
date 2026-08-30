import { liveId, liveText, mapLiveArray } from "./live.js";
import type { CloudValue, PagerDutyItem } from "./types.js";

export async function fetchPagerDuty(
  items: readonly PagerDutyItem[] | null | undefined,
  _cloud: CloudValue | null = null,
): Promise<readonly PagerDutyItem[]> {
  return mapLiveArray(items, toPagerDutyItem);
}

function toPagerDutyItem(value: unknown): PagerDutyItem | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const item = value as Partial<PagerDutyItem>;
  const kind = item.kind === "oncall" || item.kind === "incident" ? item.kind : null;
  const id = liveId(item.id);
  const title = liveText(item.title);
  if (!kind || !id || !title) {
    return null;
  }
  return {
    kind,
    id,
    title,
    status: liveText(item.status) ?? "",
    detail: liveText(item.detail) ?? "",
  };
}
