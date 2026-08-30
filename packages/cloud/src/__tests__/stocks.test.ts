import { describe, expect, it } from "vitest";
import { fetchStocks } from "../stocks.js";

describe("fetchStocks", () => {
  it("returns an empty list when quotes are missing", async () => {
    await expect(fetchStocks(undefined)).resolves.toEqual([]);
    await expect(fetchStocks(null)).resolves.toEqual([]);
  });

  it("keeps string quotes and drops ones without a symbol or price", async () => {
    await expect(
      fetchStocks([
        {
          symbol: "MSFT",
          price: "428.50",
          change: "+1.25",
          changePercent: "+1.25%",
        },
        {
          symbol: "AAPL",
          price: "",
          change: "+0.50",
          changePercent: "+0.50%",
        },
        {
          symbol: "",
          price: "10.00",
          change: "+1.00",
          changePercent: "+1.00%",
        },
      ]),
    ).resolves.toEqual([
      {
        symbol: "MSFT",
        price: "428.50",
        change: "+1.25",
        changePercent: "+1.25%",
      },
    ]);
  });
});
