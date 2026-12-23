// The overview figures: the change is a whole-number basis-point comparison, absent when there is nothing sensible to
// compare with, and cash flow is income minus expense.
import { budgetUsedBp, buildKpis } from '../kpis';

const base = { income: 7_500_000, expense: 4_257_000, balance: 8_880_000, netWorthSeries: [5_637_000, 8_880_000], comparison: { income: 6_000_000, expense: 4_500_000 } };

describe('buildKpis', () => {
  test('four figures in order, with their change in basis points', () => {
    const kpis = buildKpis(base);
    expect(kpis.map(k => k.id)).toEqual(['balance', 'income', 'expense', 'cashflow']);
    expect(kpis.map(k => k.value)).toEqual([8_880_000, 7_500_000, 4_257_000, 3_243_000]);
    // balance: 8.880.000 vs 5.637.000 = +57,53 %; income +25 %; expense -5,40 %; cash flow 3.243.000 vs 1.500.000 = +116,2 %
    expect(kpis.map(k => k.changeBp)).toEqual([5753, 2500, -540, 11620]);
  });

  test('no earlier period: no change, the figures stay', () => {
    const kpis = buildKpis({ ...base, netWorthSeries: [8_880_000], comparison: null });
    expect(kpis.map(k => k.changeBp)).toEqual([null, null, null, null]);
    expect(kpis[3].value).toBe(3_243_000);
  });

  test('a comparison at or below zero has no percentage', () => {
    // last period: income 0 (nothing to divide by), and a cash flow that was negative
    const kpis = buildKpis({ ...base, comparison: { income: 0, expense: 1_000_000 } });
    expect(kpis[1].changeBp).toBeNull();
    expect(kpis[3].changeBp).toBeNull();
    expect(kpis[2].changeBp).toBe(32570); // 4.257.000 vs 1.000.000 = +325,70 %
    expect(buildKpis({ ...base, netWorthSeries: [-500_000, 8_880_000] })[0].changeBp).toBeNull();
  });

  test('a negative cash flow is shown as it is', () => {
    const kpis = buildKpis({ ...base, income: 1_000_000, expense: 2_500_000 });
    expect(kpis[3].value).toBe(-1_500_000);
  });
});

describe('budgetUsedBp', () => {
  test('half up, capped at a full bar', () => {
    expect(budgetUsedBp(1_425_000, 1_800_000)).toBe(7917);
    expect(budgetUsedBp(812_000, 700_000)).toBe(10000);
    expect(budgetUsedBp(0, 700_000)).toBe(0);
    expect(budgetUsedBp(1, 3)).toBe(3333);
    expect(budgetUsedBp(2, 3)).toBe(6667);
  });
  test('a limit of zero: full when something was spent', () => {
    expect(budgetUsedBp(5000, 0)).toBe(10000);
    expect(budgetUsedBp(0, 0)).toBe(0);
  });
});
