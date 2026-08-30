import { describe, expect, it } from "vitest";
import { fetchLunchMoney } from "../lunch-money.js";

describe("fetchLunchMoney", () => {
  it("returns an empty list when budgets are missing", async () => {
    await expect(fetchLunchMoney(undefined)).resolves.toEqual([]);
    await expect(fetchLunchMoney(null)).resolves.toEqual([]);
  });

  it("keeps valid items and drops invalid ones", async () => {
    await expect(
      fetchLunchMoney([
        {
          category: "Groceries",
          spent: "84.20",
          budget: "200.00",
          remaining: "115.80",
        },
        {
          category: "",
          spent: "10.00",
          budget: "20.00",
          remaining: "10.00",
        },
      ]),
    ).resolves.toEqual([
      {
          category: "Groceries",
          spent: "84.20",
          budget: "200.00",
          remaining: "115.80",
        },
    ]);
  });
});
