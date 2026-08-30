import { describe, expect, it } from "vitest";
import { fetchParcels } from "../packages.js";

describe("fetchParcels", () => {
  it("returns an empty list when parcels are missing", async () => {
    await expect(fetchParcels(undefined)).resolves.toEqual([]);
    await expect(fetchParcels(null)).resolves.toEqual([]);
  });

  it("keeps valid items and drops invalid ones", async () => {
    await expect(
      fetchParcels([
        {
          trackingNumber: "1Z999",
          slug: "ups",
          title: "Desk stand",
          status: "InTransit",
          eta: "2026-09-02",
        },
        {
          trackingNumber: "",
          slug: "ups",
          title: "Dropped",
          status: "Pending",
          eta: "",
        },
      ]),
    ).resolves.toEqual([
      {
          trackingNumber: "1Z999",
          slug: "ups",
          title: "Desk stand",
          status: "InTransit",
          eta: "2026-09-02",
        },
    ]);
  });
});
