import { liveText, mapLiveArray } from "./live.js";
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
  const price = liveText(item.price);
  if (!symbol || !price) {
    return null;
  }
  return {
    symbol,
    price,
    change: liveText(item.change) ?? "",
    changePercent: liveText(item.changePercent) ?? "",
  };
}
