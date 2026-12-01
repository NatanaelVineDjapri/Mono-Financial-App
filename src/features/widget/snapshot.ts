// What the home screen widgets are given: finished sentences (the app formats money and words, the widget only draws), each
// money figure twice, as it is and masked, so the widget's eye can switch without the app (CLAUDE.md rule 12: through
// shown()). Chart values are 0 to 1000.
import { monthAbbrev } from '@/core/date';
import { pct, rp, shown, shownPct } from '@/core/money';
import type { WidgetData } from '@/domain/widget';
import {
  widgetBudget,
  widgetCashFlow,
  widgetExpenses,
  widgetIncome,
  widgetLeft,
  widgetNet,
  widgetNetWorth,
  widgetNoLimit,
  widgetOverBy,
  widgetTransfersExcluded,
  widgetUsed,
  widgetVs,
} from '@/i18n';

const tone = (value: number | null) => (value == null || value === 0 ? 0 : value > 0 ? 1 : -1);

function figures(data: WidgetData, hidden: boolean) {
  const money = (value: number, sign = false) => shown(rp(value, sign), hidden);
  const budget = data.budget;
  const netValue = `${data.incomplete ? '≈ ' : ''}${money(data.netWorth)}`;
  const netChange = data.changeBp == null ? '' : shownPct(pct(data.changeBp, true), hidden);
  const income = money(data.income, true);
  const expense = money(-data.expense, true);
  const net = money(data.net, true);
  const budgetPercent = budget ? (hidden ? '••%' : `${budget.percent}%`) : '';
  const over = budget != null && budget.overBy > 0;
  const budgetAmount = budget ? money(over ? budget.overBy : budget.remaining) : '';
  const budgetA11y = budget
    ? `${widgetBudget()} ${budgetPercent} ${widgetUsed()}, ${over ? `${widgetOverBy()} ${budgetAmount}` : `${budgetAmount} ${widgetLeft()}`}`
    : widgetNoLimit();
  return {
    netValue,
    netChange,
    income,
    expense,
    net,
    budgetPercent,
    budgetAmount,
    netA11y: `${widgetNetWorth()} ${netValue}${netChange && data.vsMonth ? `, ${netChange} ${widgetVs(monthAbbrev(data.vsMonth))}` : ''}`,
    flowA11y: `${widgetCashFlow()}: ${widgetIncome()} ${income}, ${widgetExpenses()} ${expense}, ${widgetNet()} ${net}`,
    budgetA11y,
  };
}

// `hidden`: the app's Hide amounts, now or on launch. The widget follows it until its own eye is tapped.
export function widgetSnapshot(data: WidgetData, hidden: boolean): string {
  const month = monthAbbrev(data.period);
  const over = data.budget != null && data.budget.overBy > 0;
  return JSON.stringify({
    appHidden: hidden,
    shown: figures(data, false),
    hidden: figures(data, true),
    words: {
      netLabel: widgetNetWorth(),
      vs: data.changeBp != null && data.vsMonth ? widgetVs(monthAbbrev(data.vsMonth)) : '',
      flowTitle: `${widgetCashFlow()} · ${month} ${data.period.slice(0, 4)}`,
      flowNote: widgetTransfersExcluded(),
      income: widgetIncome(),
      expense: widgetExpenses(),
      net: widgetNet(),
      budgetTitle: `${widgetBudget()} · ${month}`,
      used: widgetUsed(),
      budgetBefore: over ? widgetOverBy() : '',
      budgetAfter: data.budget && !over ? widgetLeft() : '',
      noLimit: widgetNoLimit(),
    },
    netTone: tone(data.changeBp),
    flowTone: tone(data.net),
    line: data.line,
    bars: data.bars,
    budgetBp: data.budget?.usedBp ?? -1,
  });
}
