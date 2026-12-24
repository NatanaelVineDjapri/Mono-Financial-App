// Liquid and not liquid money. The person ticks "Liquid" on each account; everything here is read from the accounts'
// balances and the views, nothing is stored (CLAUDE.md rule 2). Shares are basis points, largest-remainder rounded so the
// two always add up to 10000.
import type { Db } from '../data/db/types';
import { listLiquidityByMonth } from '../data/repo/liquidity';
import { getSetting, setSetting } from '../data/repo/settings';
import { largestRemainderSharesBp } from './categoryStats';

export interface LiquiditySplit {
  liquid: number; // rupiah, only what is above zero
  notLiquid: number;
  total: number;
  liquidBp: number; // 0 when there is no money at all
  notLiquidBp: number;
}

function splitOf(liquid: number, notLiquid: number): LiquiditySplit {
  const total = liquid + notLiquid;
  if (total <= 0) return { liquid, notLiquid, total, liquidBp: 0, notLiquidBp: 0 };
  const [liquidBp, notLiquidBp] = largestRemainderSharesBp([liquid, notLiquid], total);
  return { liquid, notLiquid, total, liquidBp, notLiquidBp };
}

// The split of the accounts as they are now (the Overview's ring). A balance at or below zero has no share.
export function liquiditySplit(accounts: readonly { balance: number; isLiquid: boolean }[]): LiquiditySplit {
  let liquid = 0;
  let notLiquid = 0;
  for (const a of accounts) {
    if (a.balance <= 0) continue;
    if (a.isLiquid) liquid += a.balance;
    else notLiquid += a.balance;
  }
  return splitOf(liquid, notLiquid);
}

export interface LiquidityMonth extends LiquiditySplit {
  period: string; // 'YYYY-MM'
}

// The split at the end of each of `periods` ('YYYY-MM', as the analysis trend names them); a month before the first
// account is all zero. The running month is valued to today.
export async function getLiquidityByMonth(db: Db, periods: readonly string[]): Promise<LiquidityMonth[]> {
  const rows = await listLiquidityByMonth(db);
  const byMonth = new Map(rows.map(r => [r.month, r]));
  return periods.map(period => {
    const row = byMonth.get(period);
    return { period, ...splitOf(row?.liquid ?? 0, row?.not_liquid ?? 0) };
  });
}

// ---------------------------------------------------------------- the target: at least this share liquid

// The one target (a setting, so it is in the backup): the least share of the money the person wants to keep liquid, in
// whole percent. Only the target is stored; whether it is met is read from the accounts every time.
export const LIQUID_TARGET_KEY = 'liquid_target_pct';

// A whole number from 1 to 100, or null for anything else.
export function normalizeLiquidTarget(value: number): number | null {
  return Number.isInteger(value) && value >= 1 && value <= 100 ? value : null;
}

export async function getLiquidTarget(db: Db): Promise<number | null> {
  const value = await getSetting(db, LIQUID_TARGET_KEY);
  return value ? normalizeLiquidTarget(Number(value)) : null;
}

// null removes the target.
export async function setLiquidTarget(db: Db, percent: number | null): Promise<void> {
  if (percent !== null && normalizeLiquidTarget(percent) === null) throw new Error('setLiquidTarget: a whole percent from 1 to 100');
  await setSetting(db, LIQUID_TARGET_KEY, percent === null ? '' : String(percent));
}

export interface LiquidTargetStatus {
  targetBp: number;
  gapBp: number; // liquid share minus the target: below zero means under it
  met: boolean;
}

// null when there is no target or no money to measure.
export function liquidTargetStatus(split: Pick<LiquiditySplit, 'total' | 'liquidBp'>, targetPercent: number | null): LiquidTargetStatus | null {
  if (targetPercent === null || split.total <= 0) return null;
  const targetBp = targetPercent * 100;
  const gapBp = split.liquidBp - targetBp;
  return { targetBp, gapBp, met: gapBp >= 0 };
}
