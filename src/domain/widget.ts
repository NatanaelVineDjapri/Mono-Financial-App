// The figures of the home screen widgets: the same ones the Overview and the Budgets tab show, read from the same
// functions and views. Nothing is written (the month's repeating limit is copied by the Budgets screens, not here).
import { periodOfDate } from '../core/date';
import { getBudgetOverview } from '../data/repo/budgets';
import type { Db } from '../data/db/types';
import { getOverviewData } from './overview';
import { getMonthStartDay } from './transactionsList';

export const WIDGET_MONTHS = 6;

export interface WidgetData {
  period: string; // 'YYYY-MM'
  netWorth: number;
  incomplete: boolean;
  changeBp: number | null; // net worth against the last month end
  vsMonth: string | null; // 'YYYY-MM' it is compared with
  line: number[]; // net worth of the last months, 0 (lowest) to 1000 (highest)
  income: number;
  expense: number;
  net: number;
  bars: [income: number, expense: number][]; // the last months, 0 to 1000 of the largest
  budget: { usedBp: number; percent: number; remaining: number; overBy: number } | null; // null: no monthly limit
}

const scaled = (value: number, low: number, high: number) => (high > low ? Math.round(((value - low) * 1000) / (high - low)) : 500);

export async function getWidgetData(db: Db, today: string): Promise<WidgetData> {
  const overview = await getOverviewData(db, today);
  const period = periodOfDate(today.slice(0, 10), await getMonthStartDay(db));
  const { limit } = await getBudgetOverview(db, period);

  const worth = overview.netWorthHistory.slice(-WIDGET_MONTHS).map(m => m.netWorth);
  const low = Math.min(...worth);
  const high = Math.max(...worth);
  const flows = overview.cashFlow.slice(-WIDGET_MONTHS);
  const top = Math.max(0, ...flows.flatMap(f => [f.income, f.expense]));
  const ofTop = (value: number) => (top > 0 ? scaled(value, 0, top) : 0);

  return {
    period: overview.period,
    netWorth: overview.netWorth,
    incomplete: overview.netWorthIncomplete,
    changeBp: overview.netWorthChangeBp,
    vsMonth: overview.netWorthVsDate?.slice(0, 7) ?? null,
    line: worth.map(value => scaled(value, low, high)),
    income: overview.month.income,
    expense: overview.month.expense,
    net: overview.month.net,
    bars: flows.map(f => [ofTop(f.income), ofTop(f.expense)]),
    budget: limit ? { usedBp: limit.used_bp, percent: Math.floor((limit.used_bp + 50) / 100), remaining: limit.remaining, overBy: limit.over_by } : null,
  };
}
