import { describe, expect, it } from "vitest";
import { fetchJira } from "../jira.js";

describe("fetchJira", () => {
  it("returns an empty list when issues are missing", async () => {
    await expect(fetchJira(undefined)).resolves.toEqual([]);
    await expect(fetchJira(null)).resolves.toEqual([]);
  });

  it("keeps valid items and drops invalid ones", async () => {
    await expect(
      fetchJira([
        {
          key: "ENG-12",
          title: "Ship cloud hooks",
          status: "In Progress",
          updatedAt: "2026-08-30T11:00:00Z",
          url: "https://still.atlassian.net/browse/ENG-12",
        },
        {
          key: "",
          title: "Dropped",
          status: "Todo",
          updatedAt: "2026-08-30T11:00:00Z",
          url: "https://still.atlassian.net/browse/NONE",
        },
      ]),
    ).resolves.toEqual([
      {
          key: "ENG-12",
          title: "Ship cloud hooks",
          status: "In Progress",
          updatedAt: "2026-08-30T11:00:00Z",
          url: "https://still.atlassian.net/browse/ENG-12",
        },
    ]);
  });
});
