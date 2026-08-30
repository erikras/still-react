import { liveText, liveTimestamp, mapLiveArray } from "./live.js";
import type { CloudValue, JiraIssue } from "./types.js";

export async function fetchJira(
  issues: readonly JiraIssue[] | null | undefined,
  _cloud: CloudValue | null = null,
): Promise<readonly JiraIssue[]> {
  return mapLiveArray(issues, toJiraIssue);
}

function toJiraIssue(value: unknown): JiraIssue | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const item = value as Partial<JiraIssue>;
  const key = liveText(item.key);
  if (!key) {
    return null;
  }
  return {
    key,
    title: liveText(item.title, key) ?? key,
    status: liveText(item.status) ?? "",
    updatedAt: liveTimestamp(item.updatedAt) ?? "",
    url: liveText(item.url, key) ?? key,
  };
}
