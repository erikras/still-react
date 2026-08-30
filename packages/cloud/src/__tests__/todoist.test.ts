import { describe, expect, it } from "vitest";
import { fetchTodoist } from "../todoist.js";

describe("fetchTodoist", () => {
  it("returns an empty list when tasks are missing", async () => {
    await expect(fetchTodoist(undefined)).resolves.toEqual([]);
    await expect(fetchTodoist(null)).resolves.toEqual([]);
  });

  it("keeps valid tasks and drops invalid ones", async () => {
    await expect(
      fetchTodoist([
        {
          id: "42",
          content: "Buy milk",
          due: "2026-08-30",
          priority: 3,
          url: "https://todoist.com/showTask?id=42",
        },
        {
          id: "43",
          content: "No due",
          due: null,
          priority: 1,
          url: "https://todoist.com/showTask?id=43",
        },
        {
          id: "44",
          content: "Bad url",
          due: null,
          priority: 1,
          url: "ftp://todoist.com/showTask?id=44",
        },
      ]),
    ).resolves.toEqual([
      {
        id: "42",
        content: "Buy milk",
        due: "2026-08-30",
        priority: 3,
        url: "https://todoist.com/showTask?id=42",
      },
      {
        id: "43",
        content: "No due",
        due: null,
        priority: 1,
        url: "https://todoist.com/showTask?id=43",
      },
    ]);
  });
});
