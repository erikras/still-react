import { describe, expect, it } from "vitest";
import { fetchGitHubNotifications, fetchPullRequests } from "../github.js";
import type { CloudValue } from "../types.js";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("fetchPullRequests", () => {
  it("maps GraphQL pull requests and review state", async () => {
    const cloud: CloudValue = {
      fetch: async () =>
        jsonResponse({
          data: {
            search: {
              nodes: [
                {
                  number: 12,
                  title: "Ready one",
                  isDraft: false,
                  reviewDecision: null,
                  repository: { name: "desk" },
                },
                {
                  number: 13,
                  title: "Needs review",
                  isDraft: false,
                  reviewDecision: "REVIEW_REQUIRED",
                  repository: { name: "desk" },
                },
                {
                  number: 14,
                  title: "Draft",
                  isDraft: true,
                  reviewDecision: "APPROVED",
                  repository: { name: "desk" },
                },
              ],
            },
          },
        }),
    };

    await expect(
      fetchPullRequests({ token: "t", search: "is:pr is:open", perPage: 5 }, cloud),
    ).resolves.toEqual([
      { number: 12, title: "Ready one", repository: "desk", state: "ready" },
      { number: 13, title: "Needs review", repository: "desk", state: "review" },
      { number: 14, title: "Draft", repository: "desk", state: "draft" },
    ]);
  });
});

describe("fetchGitHubNotifications", () => {
  it("returns an empty list when notifications are missing", async () => {
    await expect(fetchGitHubNotifications(undefined)).resolves.toEqual([]);
    await expect(fetchGitHubNotifications(null)).resolves.toEqual([]);
  });

  it("keeps valid notifications and drops invalid ones", async () => {
    await expect(
      fetchGitHubNotifications([
        {
          id: "1",
          title: "Review requested",
          repo: "still-desk",
          reason: "review_requested",
          url: "https://github.com/erikras/still-desk/pull/1",
          updatedAt: "2026-08-30T12:00:00Z",
        },
        {
          id: "2",
          title: "Missing url",
          repo: "still-desk",
          reason: "mention",
          url: "",
          updatedAt: "2026-08-30T12:00:00Z",
        },
      ]),
    ).resolves.toEqual([
      {
        id: "1",
        title: "Review requested",
        repo: "still-desk",
        reason: "review_requested",
        url: "https://github.com/erikras/still-desk/pull/1",
        updatedAt: "2026-08-30T12:00:00Z",
      },
    ]);
  });
});
