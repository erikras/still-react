import { describe, expect, it } from "vitest";
import { fetchReadwise } from "../readwise.js";

describe("fetchReadwise", () => {
  it("returns an empty list when highlights are missing", async () => {
    await expect(fetchReadwise(undefined)).resolves.toEqual([]);
    await expect(fetchReadwise(null)).resolves.toEqual([]);
  });

  it("keeps valid items and drops invalid ones", async () => {
    await expect(
      fetchReadwise([
        {
          id: "h1",
          text: "Make it work",
          title: "Still",
          author: "Erik",
          highlightedAt: "2026-08-30T09:00:00Z",
        },
        {
          id: "h2",
          text: "",
          title: "Dropped",
          author: "Erik",
          highlightedAt: "2026-08-30T09:00:00Z",
        },
      ]),
    ).resolves.toEqual([
      {
          id: "h1",
          text: "Make it work",
          title: "Still",
          author: "Erik",
          highlightedAt: "2026-08-30T09:00:00Z",
        },
    ]);
  });
});
