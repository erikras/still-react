import { liveText, mapLiveArray } from "./live.js";
import type { CloudValue, LunchMoneyBudget } from "./types.js";

export async function fetchLunchMoney(
  budgets: readonly LunchMoneyBudget[] | null | undefined,
  _cloud: CloudValue | null = null,
): Promise<readonly LunchMoneyBudget[]> {
  return mapLiveArray(budgets, toLunchMoneyBudget);
}

function toLunchMoneyBudget(value: unknown): LunchMoneyBudget | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const item = value as Partial<LunchMoneyBudget>;
  const category = liveText(item.category);
  if (!category) {
    return null;
  }
  return {
    category,
    spent: liveText(item.spent) ?? "",
    budget: liveText(item.budget) ?? "",
    remaining: liveText(item.remaining) ?? "",
  };
}
