import { describe, expect, it } from "vitest";
import { fetchOura } from "../oura.js";

describe("fetchOura", () => {
  it("returns an empty list when nights are missing", async () => {
    await expect(fetchOura(undefined)).resolves.toEqual([]);
    await expect(fetchOura(null)).resolves.toEqual([]);
  });

  it("keeps valid items and drops invalid ones", async () => {
    await expect(
      fetchOura([
        {
          day: "2026-08-29",
          sleepScore: "84",
          readiness: "79",
          bedtime: "2026-08-28T22:10:00Z",
        },
        {
          day: "",
          sleepScore: "10",
          readiness: "10",
          bedtime: "",
        },
      ]),
    ).resolves.toEqual([
      {
          day: "2026-08-29",
          sleepScore: "84",
          readiness: "79",
          bedtime: "2026-08-28T22:10:00Z",
        },
    ]);
  });
});
