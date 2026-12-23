// The net worth day by day for the last weeks (the Overview's 1W and 1M), which no view keeps (v_net_worth_by_month is monthly).
// Today is the current net worth, exactly the figure on top; each earlier day is the next day's value minus what that next day
// earned or spent. Only income and expenses move the net worth (a transfer, a stock trade or a loan only moves money between
// places), so that is the whole walk back. Read only; nothing is stored. It leaves out what the market did to Valas and to stock
// prices in those days: those are valued at the latest rate and price, so over a few weeks the line shows what was earned and spent.
import { addDays } from '../core/date';
import type { Db } from '../data/db/types';

export interface DailyNetWorth {
  date: string;
  value: number;
}

// Pure: `netByDay` is income minus expense per day. Returns days + 1 points ending on `today`.
export function walkBack(netWorthNow: number, netByDay: ReadonlyMap<string, number>, today: string, days: number): DailyNetWorth[] {
  const points: DailyNetWorth[] = [{ date: today, value: netWorthNow }];
  let value = netWorthNow;
  for (let i = 0; i < days; i++) {
    const date = addDays(today, -i);
    value -= netByDay.get(date) ?? 0; // the value at the end of the day before `date`
    points.unshift({ date: addDays(date, -1), value });
  }
  return points;
}

export async function getNetWorthDaily(db: Db, days: number, netWorthNow: number, todayIso: string): Promise<DailyNetWorth[]> {
  const today = todayIso.slice(0, 10);
  const from = addDays(today, -days);
  const rows = await db.getAllAsync<{ date: string; net: number }>(
    `select occurred_on as date, sum(case kind when 'income' then amount_idr else -amount_idr end) as net
     from transactions where kind in ('income', 'expense') and occurred_on > $from and occurred_on <= $today
     group by occurred_on`,
    { $from: from, $today: today },
  );
  return walkBack(netWorthNow, new Map(rows.map(r => [r.date, r.net])), today, days);
}
