import { describe, expect, it } from "vitest";
import { fetchPagerDuty } from "../pagerduty.js";

describe("fetchPagerDuty", () => {
  it("returns an empty list when items are missing", async () => {
    await expect(fetchPagerDuty(undefined)).resolves.toEqual([]);
    await expect(fetchPagerDuty(null)).resolves.toEqual([]);
  });

  it("keeps valid items and drops invalid ones", async () => {
    await expect(
      fetchPagerDuty([
        {
          kind: "incident",
          id: "P1",
          title: "API latency",
          status: "triggered",
          detail: "2026-08-30T12:00:00Z",
        },
        {
          kind: "incident",
          id: "",
          title: "Dropped",
          status: "triggered",
          detail: "",
        },
      ]),
    ).resolves.toEqual([
      {
          kind: "incident",
          id: "P1",
          title: "API latency",
          status: "triggered",
          detail: "2026-08-30T12:00:00Z",
        },
    ]);
  });
});
