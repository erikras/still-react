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
  const feed = liveText(item.feed, "RSS");
  if (!title || !url || !feed) {
    return null;
  }
  const published =
    item.published === null || item.published === undefined
      ? null
      : liveTimestamp(item.published);
  return { title, url, published, feed };
}
