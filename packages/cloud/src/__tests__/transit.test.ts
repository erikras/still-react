import { describe, expect, it } from "vitest";
import { fetchTransit } from "../transit.js";

describe("fetchTransit", () => {
  it("returns an empty list when transit is missing", async () => {
    await expect(fetchTransit(undefined)).resolves.toEqual([]);
    await expect(fetchTransit(null)).resolves.toEqual([]);
  });

  it("keeps valid trips and drops invalid ones", async () => {
    await expect(
      fetchTransit([
        {
          label: "L4 Atocha",
          from: "Atocha",
          to: "Toledo",
          departure: "18:24",
          arrival: "19:10",
          duration: "46 mins",
          line: "L4",
        },
        {
          label: "Broken",
          from: "",
          to: "Segovia",
          departure: "18:00",
          arrival: "19:00",
          duration: "60 mins",
          line: "L1",
        },
      ]),
    ).resolves.toEqual([
      {
        label: "L4 Atocha",
        from: "Atocha",
        to: "Toledo",
        departure: "18:24",
        arrival: "19:10",
        duration: "46 mins",
        line: "L4",
      },
    ]);
  });
});
