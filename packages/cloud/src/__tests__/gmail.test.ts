import { describe, expect, it } from "vitest";
import { fetchGmail } from "../gmail.js";

describe("fetchGmail", () => {
  it("returns an empty list when mail is missing", async () => {
    await expect(fetchGmail(undefined)).resolves.toEqual([]);
    await expect(fetchGmail(null)).resolves.toEqual([]);
  });

  it("keeps valid messages and drops invalid ones", async () => {
    await expect(
      fetchGmail([
        {
          id: "m1",
          from: "Ada Lovelace",
          subject: "Notes from the lab",
          snippet: "See attached",
          date: "Sun, 30 Aug 2026",
        },
        {
          id: "",
          from: "No id",
          subject: "Dropped",
          snippet: "",
          date: "Sun, 30 Aug 2026",
        },
      ]),
    ).resolves.toEqual([
      {
        id: "m1",
        from: "Ada Lovelace",
        subject: "Notes from the lab",
        snippet: "See attached",
        date: "Sun, 30 Aug 2026",
      },
    ]);
  });
});
