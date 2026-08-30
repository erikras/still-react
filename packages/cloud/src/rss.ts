import { liveText, liveTimestamp, liveUrl, mapLiveArray } from "./live.js";
import type { CloudValue, RssHeadline } from "./types.js";

export async function fetchRss(
  headlines: readonly RssHeadline[] | null | undefined,
  _cloud: CloudValue | null = null,
): Promise<readonly RssHeadline[]> {
  return mapLiveArray(headlines, toRssHeadline);
}

function toRssHeadline(value: unknown): RssHeadline | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const item = value as Partial<RssHeadline>;
  const title = liveText(item.title, "Untitled headline");
  const url = liveUrl(item.url);
  const source = liveText(item.source, "RSS");
  const publishedAt = liveTimestamp(item.publishedAt) ?? "";
  if (!title || !url || !source) {
    return null;
  }
  return { title, url, source, publishedAt };
}
