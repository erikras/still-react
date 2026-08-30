import { liveId, liveText, liveTimestamp, liveUrl, mapLiveArray } from "./live.js";
import type { CloudValue, NotionPage } from "./types.js";

export async function fetchNotion(
  pages: readonly NotionPage[] | null | undefined,
  _cloud: CloudValue | null = null,
): Promise<readonly NotionPage[]> {
  return mapLiveArray(pages, toNotionPage);
}

function toNotionPage(value: unknown): NotionPage | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const item = value as Partial<NotionPage>;
  const id = liveId(item.id);
  const url = liveUrl(item.url);
  if (!id || !url) {
    return null;
  }
  return {
    id,
    title: liveText(item.title, "Untitled") ?? "Untitled",
    url,
    lastEdited: liveTimestamp(item.lastEdited) ?? "",
  };
}
