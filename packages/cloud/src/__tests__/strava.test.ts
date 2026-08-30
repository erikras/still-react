import { describe, expect, it } from "vitest";
import { fetchStrava } from "../strava.js";

describe("fetchStrava", () => {
  it("returns an empty list when activities are missing", async () => {
    await expect(fetchStrava(undefined)).resolves.toEqual([]);
    await expect(fetchStrava(null)).resolves.toEqual([]);
  });

  it("keeps valid items and drops invalid ones", async () => {
    await expect(
      fetchStrava([
        {
          id: "42",
          name: "Morning run",
          type: "Run",
          distance: "5200",
          movingTime: "1500",
          startDate: "2026-08-30T06:00:00Z",
        },
        {
          id: "",
          name: "Dropped",
          type: "Ride",
          distance: "1000",
          movingTime: "300",
          startDate: "2026-08-30T06:00:00Z",
        },
      ]),
    ).resolves.toEqual([
      {
          id: "42",
          name: "Morning run",
          type: "Run",
          distance: "5200",
          movingTime: "1500",
          startDate: "2026-08-30T06:00:00Z",
        },
    ]);
  });
});
