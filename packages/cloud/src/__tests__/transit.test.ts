import { describe, expect, it } from "vitest";
import { fetchTransit } from "../transit.js";

describe("fetchTransit", () => {
  it("returns empty departures when transit is missing", async () => {
    await expect(fetchTransit(undefined)).resolves.toEqual({
      label: "",
      departures: [],
      etaMinutes: 0,
    });
    await expect(fetchTransit(null)).resolves.toEqual({
      label: "",
      departures: [],
      etaMinutes: 0,
    });
  });

  it("keeps valid departures and drops invalid ones", async () => {
    await expect(
      fetchTransit({
        label: "L4 Atocha",
        etaMinutes: 7,
        departures: [
          { when: "18:24", headsign: "Toledo" },
          { when: "", headsign: "Segovia" },
        ],
      }),
    ).resolves.toEqual({
      label: "L4 Atocha",
      etaMinutes: 7,
      departures: [{ when: "18:24", headsign: "Toledo" }],
    });
  });
});
