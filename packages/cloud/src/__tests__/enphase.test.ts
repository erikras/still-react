import { describe, expect, it } from "vitest";
import { fetchEnphase } from "../enphase.js";

describe("fetchEnphase", () => {
  it("returns an empty list when systems are missing", async () => {
    await expect(fetchEnphase(undefined)).resolves.toEqual([]);
    await expect(fetchEnphase(null)).resolves.toEqual([]);
  });

  it("keeps valid items and drops invalid ones", async () => {
    await expect(
      fetchEnphase([
        {
          systemId: "77",
          name: "Roof",
          day: "2026-08-30",
          productionKwh: "12.40",
          consumptionKwh: "8.10",
        },
        {
          systemId: "",
          name: "Dropped",
          day: "2026-08-30",
          productionKwh: "1.00",
          consumptionKwh: "1.00",
        },
      ]),
    ).resolves.toEqual([
      {
          systemId: "77",
          name: "Roof",
          day: "2026-08-30",
          productionKwh: "12.40",
          consumptionKwh: "8.10",
        },
    ]);
  });
});
