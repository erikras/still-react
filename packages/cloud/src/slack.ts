import { liveText, mapLiveArray } from "./live.js";
import type { CloudValue, SlackMessage } from "./types.js";

export async function fetchSlack(
  messages: readonly SlackMessage[] | null | undefined,
  _cloud: CloudValue | null = null,
): Promise<readonly SlackMessage[]> {
  return mapLiveArray(messages, toSlackMessage);
}

function toSlackMessage(value: unknown): SlackMessage | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const item = value as Partial<SlackMessage>;
  const ts = liveText(item.ts);
  if (!ts) {
    return null;
  }
  return {
    ts,
    user: liveText(item.user) ?? "",
    text: liveText(item.text) ?? "",
  };
}
