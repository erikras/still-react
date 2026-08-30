import { liveNumber, liveText, mapLiveArray } from "./live.js";
import type { CloudValue, StockQuote } from "./types.js";

export async function fetchStocks(
  quotes: readonly StockQuote[] | null | undefined,
  _cloud: CloudValue | null = null,
): Promise<readonly StockQuote[]> {
  return mapLiveArray(quotes, toStockQuote);
}

function toStockQuote(value: unknown): StockQuote | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const item = value as Partial<StockQuote>;
  const symbol = liveText(item.symbol);
  const price = liveNumber(item.price);
  const changePercent = liveNumber(item.changePercent);
  if (!symbol || price === null || changePercent === null) {
    return null;
  }
  return { symbol, price, changePercent };
}
