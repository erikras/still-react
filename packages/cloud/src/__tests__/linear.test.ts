import { describe, expect, it } from "vitest";
import { fetchLinear } from "../linear.js";

describe("fetchLinear", () => {
  it("returns an empty list when issues are missing", async () => {
    await expect(fetchLinear(undefined)).resolves.toEqual([]);
    await expect(fetchLinear(null)).resolves.toEqual([]);
  });

  it("keeps valid issues and drops invalid ones", async () => {
    await expect(
      fetchLinear([
        {
          identifier: "ENG-12",
          title: "Ship cloud hooks",
          state: "In Progress",
          url: "https://linear.app/still/issue/ENG-12",
        },
        {
          identifier: "ENG-13",
          title: "Broken",
          state: "Todo",
          url: "not-a-url",
        },
      ]),
    ).resolves.toEqual([
      {
        identifier: "ENG-12",
        title: "Ship cloud hooks",
        state: "In Progress",
        url: "https://linear.app/still/issue/ENG-12",
      },
    ]);
  });
});
