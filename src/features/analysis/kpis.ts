// The four figures under the score on the Analysis overview (balance, income, expense, cash flow) and the budget
// bars of the Spending tab. Pure: the amounts come from data.ts, the change is integer basis points (half away from
// zero, pctChangeBp) and is left out, never faked, when there is nothing to compare with. No money is stored.
import { pctChangeBp } from '@/domain/budget';

export type KpiId = 'balance' | 'income' | 'expense' | 'cashflow';

export interface Kpi {
  id: KpiId;
  value: number; // whole rupiah, cash flow may be negative
  changeBp: number | null; // null: nothing to compare with
}

export interface Comparison {
  income: number;
  expense: number;
}

export interface KpiInput {
  income: number;
  expense: number;
  balance: number; // net worth now
  netWorthSeries: readonly number[]; // oldest first; the last one is the running figure
  // The previous period over the same stretch (the same number of days while the period is running, the whole
  // period once it is over), null when there is no earlier period to compare with.
  comparison: Comparison | null;
}

// A change against a figure at or below zero has no sensible percentage (a rise from a debt is not "+300%").
function change(current: number, previous: number | null): number | null {
  if (previous === null || previous <= 0) return null;
  return pctChangeBp(current, previous);
}

export function buildKpis(input: KpiInput): Kpi[] {
  const { income, expense, balance, netWorthSeries, comparison } = input;
  const previousBalance = netWorthSeries.length >= 2 ? netWorthSeries[netWorthSeries.length - 2] : null;
  const net = income - expense;
  return [
    { id: 'balance', value: balance, changeBp: change(balance, previousBalance) },
    { id: 'income', value: income, changeBp: change(income, comparison ? comparison.income : null) },
    { id: 'expense', value: expense, changeBp: change(expense, comparison ? comparison.expense : null) },
    { id: 'cashflow', value: net, changeBp: change(net, comparison ? comparison.income - comparison.expense : null) },
  ];
}

// How much of a budget is used, in basis points half up, never above 100 %: the bar is full when it is reached; the
// overflow past it is told by the striped part and the "over by" words, not by a longer bar.
export function budgetUsedBp(spent: number, limit: number): number {
  if (limit <= 0) return spent > 0 ? 10000 : 0;
  return Math.min(10000, Math.floor((spent * 20000 + limit) / (2 * limit)));
}
