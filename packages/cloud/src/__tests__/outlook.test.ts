import { describe, expect, it } from "vitest";
import { fetchOutlook } from "../outlook.js";

describe("fetchOutlook", () => {
  it("returns an empty list when meetings are missing", async () => {
    await expect(fetchOutlook(undefined)).resolves.toEqual([]);
    await expect(fetchOutlook(null)).resolves.toEqual([]);
  });

  it("keeps valid meetings and drops invalid ones", async () => {
    await expect(
      fetchOutlook([
        {
          time: "19:00",
          title: "Design review",
          detail: "Teams",
        },
        {
          time: "",
          title: "Broken",
          detail: "nowhere",
        },
      ]),
    ).resolves.toEqual([
      {
        time: "19:00",
        title: "Design review",
        detail: "Teams",
      },
    ]);
  });
});
