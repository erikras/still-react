import { liveId, liveText, liveTimestamp, mapLiveArray } from "./live.js";
import type { CloudValue, GmailMessage } from "./types.js";

export async function fetchGmail(
  messages: readonly GmailMessage[] | null | undefined,
  _cloud: CloudValue | null = null,
): Promise<readonly GmailMessage[]> {
  return mapLiveArray(messages, toGmailMessage);
}

function toGmailMessage(value: unknown): GmailMessage | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const item = value as Partial<GmailMessage>;
  const id = liveId(item.id);
  if (!id) {
    return null;
  }
  return {
    id,
    from: liveText(item.from) ?? "",
    subject: liveText(item.subject, "Untitled") ?? "Untitled",
    snippet: liveText(item.snippet) ?? "",
    date: liveTimestamp(item.date) ?? "",
  };
}
