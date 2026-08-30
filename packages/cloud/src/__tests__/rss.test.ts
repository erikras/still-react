import { describe, expect, it } from "vitest";
import { fetchRss } from "../rss.js";

describe("fetchRss", () => {
  it("returns an empty list when headlines are missing", async () => {
    await expect(fetchRss(undefined)).resolves.toEqual([]);
    await expect(fetchRss(null)).resolves.toEqual([]);
  });

  it("keeps valid headlines and drops invalid ones", async () => {
    await expect(
      fetchRss([
        {
          title: "Still ships cloud hooks",
          url: "https://example.com/still",
          published: "2026-08-30T10:00:00Z",
          feed: "Example",
        },
        {
          title: "No url",
          url: "",
          published: "2026-08-30T10:00:00Z",
          feed: "Example",
        },
      ]),
    ).resolves.toEqual([
      {
        title: "Still ships cloud hooks",
        url: "https://example.com/still",
        published: "2026-08-30T10:00:00Z",
        feed: "Example",
      },
    ]);
  });
});
