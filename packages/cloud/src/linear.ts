import { liveText, liveUrl, mapLiveArray } from "./live.js";
import type { CloudValue, LinearIssue, LinearIssueFilter } from "./types.js";

export const DEFAULT_LINEAR_ISSUE_FILTER = {
  assignee: { isMe: { eq: true } },
  state: { type: { nin: ["completed", "canceled"] } },
} as const satisfies LinearIssueFilter;

/** Returns canonical JSON with recursively sorted object keys. */
export function hashLinearIssueFilter(filter: LinearIssueFilter): string {
  const json = JSON.stringify(filter);
  if (json === undefined) {
    throw new TypeError("Linear issue filter must be JSON-serializable");
  }
  return JSON.stringify(sortJsonKeys(JSON.parse(json)));
}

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

function sortJsonKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortJsonKeys);
  }
  if (typeof value !== "object" || value === null) {
    return value;
  }
  const sorted = Object.create(null) as Record<string, unknown>;
  for (const key of Object.keys(value).sort()) {
    sorted[key] = sortJsonKeys((value as Record<string, unknown>)[key]);
  }
  return sorted;
}
