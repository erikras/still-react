import { describe, expect, it } from "vitest";
import { fetchStocks } from "../stocks.js";

describe("fetchStocks", () => {
  it("returns an empty list when quotes are missing", async () => {
    await expect(fetchStocks(undefined)).resolves.toEqual([]);
    await expect(fetchStocks(null)).resolves.toEqual([]);
  });

  it("keeps numeric quotes and drops non-numeric ones", async () => {
    await expect(
      fetchStocks([
        {
          symbol: "MSFT",
          price: 428.5,
          changePercent: 1.25,
        },
        {
          symbol: "AAPL",
          price: Number.NaN,
          changePercent: 0.5,
        },
        {
          symbol: "GOOG",
          price: 180,
          changePercent: Number.POSITIVE_INFINITY,
        },
        {
          symbol: "",
          price: 10,
          changePercent: 1,
        },
      ]),
    ).resolves.toEqual([
      {
        symbol: "MSFT",
        price: 428.5,
        changePercent: 1.25,
      },
    ]);
  });
});
