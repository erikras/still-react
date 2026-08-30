import { liveText, liveUrl, mapLiveArray } from "./live.js";
import type { CloudValue, LinearIssue } from "./types.js";

export async function fetchLinear(
  issues: readonly LinearIssue[] | null | undefined,
  _cloud: CloudValue | null = null,
): Promise<readonly LinearIssue[]> {
  return mapLiveArray(issues, toLinearIssue);
}

function toLinearIssue(value: unknown): LinearIssue | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const item = value as Partial<LinearIssue>;
  const identifier = liveText(item.identifier);
  const title = liveText(item.title, "Untitled issue");
  const state = liveText(item.state, "Unknown");
  const url = liveUrl(item.url);
  if (!identifier || !title || !state || !url) {
    return null;
  }
  return { identifier, title, state, url };
}
