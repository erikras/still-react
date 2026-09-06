import { describe, expect, it } from "vitest";
import {
  DEFAULT_LINEAR_ISSUE_FILTER,
  fetchLinear,
  hashLinearIssueFilter,
} from "../linear.js";

describe("fetchLinear", () => {
  it("exports the default open issues assigned to me filter", () => {
    expect(DEFAULT_LINEAR_ISSUE_FILTER).toEqual({
      assignee: { isMe: { eq: true } },
      state: { type: { nin: ["completed", "canceled"] } },
    });
  });

  it("hashes filters as canonical JSON with recursively sorted keys", () => {
    expect(
      hashLinearIssueFilter({ z: { b: 1, a: 2 }, a: [{ d: 3, c: 4 }] }),
    ).toBe('{"a":[{"c":4,"d":3}],"z":{"a":2,"b":1}}');
    expect(
      hashLinearIssueFilter({
        state: { name: { eq: "Todo" }, type: { in: ["started", "backlog"] } },
        assignee: { id: { eq: "viewer" } },
      }),
    ).toBe(
      hashLinearIssueFilter({
        assignee: { id: { eq: "viewer" } },
        state: { type: { in: ["started", "backlog"] }, name: { eq: "Todo" } },
      }),
    );
    expect(
      hashLinearIssueFilter({ state: { type: { in: ["backlog", "started"] } } }),
    ).not.toBe(
      hashLinearIssueFilter({ state: { type: { in: ["started", "backlog"] } } }),
    );
  });

  it("returns an empty list when issues are missing", async () => {
    await expect(fetchLinear(undefined)).resolves.toEqual([]);
    await expect(fetchLinear(null)).resolves.toEqual([]);
  });

  it("keeps valid issues and drops invalid ones", async () => {
    await expect(
      fetchLinear([
        {
          identifier: "ENG-12",
          title: "Ship cloud hooks",
          state: "In Progress",
          url: "https://linear.app/still/issue/ENG-12",
        },
        {
          identifier: "ENG-13",
          title: "Broken",
          state: "Todo",
          url: "not-a-url",
        },
      ]),
    ).resolves.toEqual([
      {
        identifier: "ENG-12",
        title: "Ship cloud hooks",
        state: "In Progress",
        url: "https://linear.app/still/issue/ENG-12",
      },
    ]);
  });
});
