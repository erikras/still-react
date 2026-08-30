import { liveNumber, liveText, liveUrl, mapLiveArray } from "./live.js";
import type { CloudValue, GmailInbox, GmailMessage } from "./types.js";

const EMPTY_GMAIL: GmailInbox = {
  unreadCount: 0,
  latest: [],
};

export async function fetchGmail(
  inbox: GmailInbox | null | undefined,
  _cloud: CloudValue | null = null,
): Promise<GmailInbox> {
  if (inbox == null || typeof inbox !== "object" || Array.isArray(inbox)) {
    return EMPTY_GMAIL;
  }
  const unreadCount = liveNumber(inbox.unreadCount);
  return {
    unreadCount:
      unreadCount !== null && unreadCount >= 0 ? Math.trunc(unreadCount) : 0,
    latest: mapLiveArray(inbox.latest, toGmailMessage),
  };
}

function toGmailMessage(value: unknown): GmailMessage | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const item = value as Partial<GmailMessage>;
  const from = liveText(item.from, "Unknown");
  const subject = liveText(item.subject, "Untitled");
  const url = liveUrl(item.url);
  if (!from || !subject || !url) {
    return null;
  }
  return { from, subject, url };
}
