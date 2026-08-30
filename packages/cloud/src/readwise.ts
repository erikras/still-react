import { liveId, liveText, liveTimestamp, mapLiveArray } from "./live.js";
import type { CloudValue, ReadwiseHighlight } from "./types.js";

export async function fetchReadwise(
  highlights: readonly ReadwiseHighlight[] | null | undefined,
  _cloud: CloudValue | null = null,
): Promise<readonly ReadwiseHighlight[]> {
  return mapLiveArray(highlights, toReadwiseHighlight);
}

function toReadwiseHighlight(value: unknown): ReadwiseHighlight | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const item = value as Partial<ReadwiseHighlight>;
  const id = liveId(item.id);
  const text = liveText(item.text);
  if (!id || !text) {
    return null;
  }
  return {
    id,
    text,
    title: liveText(item.title) ?? "",
    author: liveText(item.author) ?? "",
    highlightedAt: liveTimestamp(item.highlightedAt) ?? "",
  };
}
