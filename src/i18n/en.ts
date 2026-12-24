// English strings: the same exports as id.ts (the Indonesian ones), one function per sentence.
// Everything before the AI chat block is English in both files; from there on this file holds the
// English wording. A test (src/i18n/__tests__/parity.test.ts) keeps the two files' exports identical.
// Every user-facing string lives here (CLAUDE.md working agreement: one module, so a
// second language stays possible later). This file currently only has the 13 guard-code
// messages — the rest of the app's copy is written screen by screen, later phases.
import type { AccountType } from '../data/repo/accounts';
import type { TxSource } from '../data/repo/transactions';
import type { GuardCode } from '../domain/errors';
import { CURRENCY_NAMES_EN } from '../core/currencyList';

// Extra numbers a pre-check already computed, to make a message specific (e.g. the
// real shortfall) instead of generic. Filled in by the domain layer, never guessed from
// the bare SQLite error — if a guard fires without a matching pre-check, the message
// falls back to the code's generic form. shortfallFormatted arrives pre-formatted
// (rp() for an IDR pocket, money() for a foreign one) since id.ts does not know which
// pocket a shortfall belongs to.
export interface GuardMessageContext {
  shortfallFormatted?: string; // insufficient_balance
  currency?: string; // currency_not_in_account, missing_fx_rate
}

const guardMessages: Record<GuardCode, (ctx: GuardMessageContext) => string> = {
  future_date: () => 'Date cannot be in the future.',
  before_opening_date: () => 'This date is before the account was opened.',
  category_kind_mismatch: () => 'Choose a category that matches the transaction type.',
  insufficient_balance: ctx => (ctx.shortfallFormatted ? `Short by ${ctx.shortfallFormatted}.` : 'Insufficient balance.'),
  budget_needs_expense_category: () => 'Budgets can only be assigned to expense categories.',
  over_monthly_limit: () => 'Increase the monthly limit first.',
  budgets_exist_for_month: () => 'Delete the budget first.',
  currency_not_in_account: ctx => (ctx.currency ? `This account does not have a ${ctx.currency} pocket.` : 'This account does not have a pocket for that currency.'),
  missing_fx_rate: ctx => (ctx.currency ? `Add the ${ctx.currency} exchange rate first.` : 'Add the exchange rate first.'),
  pocket_needs_forex_account: () => 'Only Forex accounts support currency pockets.',
  pocket_not_empty: () => 'Empty the pocket first.',
  account_type_locked: () => 'This account type can no longer be changed.',
  recurring_needs_idr_account: () => 'Recurring expenses are only available for IDR accounts.',
  forex_account_exists: () => 'A Valas account already exists. Add the currency to that account.',
  card_link_needs_ewallet: () => 'Only an e-wallet account can be linked to a card.',
  subcategory_category_mismatch: () => 'That sub-category belongs to another category. Choose one of this category, or none.',
  linked_to_trade: () => 'This record belongs to a stock trade. Change it from Portfolio.',
  over_category_budget: () => 'The sub-category budgets add up to more than the category budget.',
};

export function guardMessage(code: GuardCode, ctx: GuardMessageContext = {}): string {
  return guardMessages[code](ctx);
}

export const recurringTitle = () => 'Fixed expenses';
export const recurringIntro = () => 'Scheduled recurring costs. Nothing is recorded until you confirm.';
export const recurringEmpty = () => 'No fixed expenses yet. Add a gym, internet, or subscription.';
export const recurringAdd = () => 'Add fixed expense';
export const recurringMonthly = () => 'Per month, estimated';
export const recurringDueToday = () => 'Due today';
export const recurringNeedsConfirmation = () => 'Needs confirmation';
export const recurringComingUp = () => 'Coming up';
export const recurringRecordNow = () => 'Record now';
export const recurringSkip = () => 'Skip this month';
export const recurringVaries = () => 'Amount varies';
export const recurringAbout = (amount: string) => `about ${amount}`;
export const recurringDay = (day: number) => `every month on the ${day}`;
export const recurringToday = () => 'Due today';
export const recurringOverdue = (days: number) => `${days} days overdue`;
export const recurringReminderNote = () => 'Reminders are sent a day before and on the due date. Missed months wait here, oldest first.';
export const recurringNewTitle = () => 'New fixed expense';
export const recurringEditTitle = () => 'Edit fixed expense';
export const recurringName = () => 'Name';
export const recurringNameHint = () => 'Example: Gym membership';
export const recurringAmount = () => 'Amount';
export const recurringAmountVaries = () => 'Amount varies each month';
export const recurringAmountVariesHint = () => 'Turn this on for bills like electricity. The amount above becomes an estimate and you enter the actual amount when confirming.';
export const recurringCategory = () => 'Category';
export const recurringPayFrom = () => 'Pay from';
export const recurringRepeats = () => 'Repeats';
export const recurringFirstDue = () => 'First due date';
export const recurringEnds = () => 'Ends';
export const recurringNoEnd = () => 'No end date';
export const recurringClampHint = () => 'Days 29 to 31 fall on the last day of shorter months.';
export const recurringRemind = () => 'Remind me';
export const recurringRemindHint = () => 'Notification at 09:00, a day before and on the due date';
export const recurringStop = () => 'Stop fixed expense';
export const recurringStopTitle = (name: string) => `Stop ${name}?`;
export const recurringStopBody = () => 'Recorded transactions remain.';
export const recurringSave = () => 'Save';
export const recurringNameRequired = () => 'Enter a fixed expense name.';
export const recurringAmountRequired = () => 'Enter an amount above Rp0.';
export const recurringAccountRequired = () => 'Choose the paying account.';
export const recurringCategoryRequired = () => 'Choose a category.';
export const recurringNoneDue = () => 'None';
export const recurringCountLabel = (count: number) => `${count} fixed expenses`;
export const recurringCountWithEstimate = (count: number, name: string) => `${count} fixed expenses. Includes an estimate for ${name}.`;
export const recurringEndInvalid = () => 'The end date cannot be before the first due date.';
export const recurringConfirmTitle = (name: string) => `Record ${name}?`;
export const recurringConfirmDue = (date: string) => `Due today, ${date} · repeats monthly`;
export const recurringUsualAmount = () => 'Usual amount. Change it if this month differs.';
export const recurringDate = () => 'Date';
export const recurringAfter = (account: string, amount: string) => `${account} after ${amount}`;
export const recurringRecord = () => 'Record expense';
export const recurringRemindTomorrow = () => 'Remind me tomorrow';
export const recurringSkipNote = (date: string) => `Skipping records nothing. The next due date is ${date}.`;
export const recurringSavedToast = (account: string, amount: string) => `Expense saved. ${account} is now ${amount}.`;

// ProgressBar (DESIGN.md section 8/16): the visible over-limit row, and the matching
// fragment inside the full accessibility label. `nominal` is caller-formatted (rp() then
// shown()) — this file only owns the connector words, never the number formatting.
export function overBy(nominal: string): string {
  return `Over by ${nominal}`;
}

export function progressAccessibilityLabel(subject: string, usedPct: string, overNominal?: string): string {
  return overNominal ? `${subject}, ${usedPct} used, over by ${overNominal}` : `${subject}, ${usedPct} used`;
}

// ChartTable (DESIGN.md section 7/16): the collapse toggle's visible label and its
// accessibilityState companion.
export function chartTableToggleLabel(expanded: boolean): string {
  return expanded ? 'Hide table' : 'View values table';
}

// BankCard (docs/DESIGN.md's brand-colour-cards addendum, section 11/16): the pill
// tag's short caps label and the longer phrase folded into the card's full
// accessibility label. `balanceText` arrives pre-formatted (rp() then shown()) — this
// file only owns the connector words, never the number formatting (same split as
// ProgressBar's overBy above).
const accountTypeTags: Record<AccountType, string> = {
  bank: 'DEBIT',
  savings: 'SAVINGS',
  ewallet: 'E-WALLET',
  cash: 'CASH',
  forex: 'FOREX',
};

export function accountTypeTag(type: AccountType): string {
  return accountTypeTags[type];
}

// The Accounts card stack's open Valas card (Fase 4.2c; DESIGN.md "Accounts with a Valas
// account"): "2 CURRENCIES" — a dynamic count, distinct from the fixed per-type tags above.
export function currencyCountTag(count: number): string {
  return `${count} ${count === 1 ? 'CURRENCY' : 'CURRENCIES'}`;
}

const accountTypeDescriptions: Record<AccountType, string> = {
  bank: 'bank account',
  savings: 'savings account',
  ewallet: 'e-wallet',
  cash: 'cash',
  forex: 'foreign currency account',
};

export function accountTypeDescription(type: AccountType): string {
  return accountTypeDescriptions[type];
}

export function bankCardAccessibilityLabel(name: string, type: AccountType, balanceText: string): string {
  return `${name}, ${accountTypeDescription(type)}, balance ${balanceText}`;
}

// TabBar / the four (tabs) routes (DESIGN.md "Bottom navigation"): the bottom nav's own
// labels, reused as each tab's app-bar title. More is not a tab — see moreTitle().
export type TabKey = 'overview' | 'transactions' | 'accounts' | 'budgets' | 'analyze';

const tabLabels: Record<TabKey, string> = {
  overview: 'Overview',
  transactions: 'Transactions',
  accounts: 'Accounts',
  budgets: 'Budgets',
  analyze: 'Analyze',
};

export function tabLabel(key: TabKey): string {
  return tabLabels[key];
}

// The pushed /more screen (opened from the avatar on Overview): its title and the
// avatar's accessibility label.
export function moreTitle(): string {
  return 'More';
}

// More's __DEV__-only entry point into app/dev/index.tsx (never shown in a
// release build).
export function devToolsLabel(): string {
  return 'Dev tools';
}

export function devToolsHint(): string {
  return 'Sample data, reset database, adjust date.';
}

// Accounts tab (DESIGN.md "D. Accounts"). Group labels are the "cap" style's own text
// (uppercased by the style, not here) — distinct from accountTypeTag above, which is the
// shorter word that sits on a BankCard itself (e.g. "DEBIT" vs this "Bank").
const accountGroupLabels: Record<AccountType, string> = {
  bank: 'Bank',
  cash: 'Cash',
  ewallet: 'E-wallet',
  savings: 'Savings',
  forex: 'Foreign currency',
};

export function accountGroupLabel(type: AccountType): string {
  return accountGroupLabels[type];
}

export function accountsSummaryLabel(): string {
  return 'Total balance · net worth';
}

export function accountsCountLabel(count: number): string {
  return `${count} accounts`;
}

export function accountsTransferNote(): string {
  return 'Every account added together. Moving money between accounts never changes this total.';
}

export function accountsIncompleteNote(): string {
  return 'Incomplete: some currencies are missing exchange rates.';
}

export function accountsNoLoginNote(): string {
  return 'A balance is the opening balance plus every recorded movement. Accounts are labels you keep on this device. MONO never asks for bank logins or links to a bank.';
}

// The card stack's total card (Fase 4.2c), when a forex account has a rate (so the total
// is an estimate, not a warning) — distinct from accountsIncompleteNote above, which is
// for when a pocket has NO rate at all and the total is genuinely missing data.
export function accountsForexEstimateNote(dateTimeFormatted: string): string {
  return `Foreign currency uses your latest rates (${dateTimeFormatted}), so the total is an estimate.`;
}

export function exchangeRatesLabel(): string {
  return 'Exchange rates';
}

export function exchangeRatesUpdatedLabel(dateTimeFormatted: string): string {
  return `updated ${dateTimeFormatted}`;
}

// The Accounts card stack's own strip/open accessibility labels (Fase 4.2c step 3) —
// distinct wording from bankCardAccessibilityLabel above, which BankCard still falls
// back to everywhere else it's used.
export function cardStackAdvanceLabel(name: string, balanceFormatted: string): string {
  return `${name}, ${balanceFormatted}. Bring card forward.`;
}

export function cardStackOpenLabel(name: string, balanceFormatted: string): string {
  return `${name}, ${balanceFormatted}. Open account.`;
}

// Shown under the stack when there is more than one account: the only place the drag
// gesture is explained, since nothing else on screen hints that cards can be moved.
export function accountsReorderHint(): string {
  return 'Hold a card, then drag it up or down to change the order.';
}

export function transferAccountsLabel(): string {
  return 'Transfer';
}

export function addAccountLabel(): string {
  return 'Add account';
}

export function notAvailableToast(): string {
  return 'Not available yet.';
}

export function accountsEmptyTitle(): string {
  return 'No accounts yet';
}

export function accountsEmptyBody(): string {
  return 'Add your first account to start tracking your balances.';
}

export function accountsErrorMessage(): string {
  return 'Failed to load accounts.';
}

export function retryLabel(): string {
  return 'Try again';
}

// Transactions tab (DESIGN.md "B. Transactions", PAGES.md B1).
export function transactionsCountLabel(count: number, rangeLabel: string): string {
  return `${count} ${count === 1 ? 'transaction' : 'transactions'} · ${rangeLabel}`;
}

export function filtersButtonLabel(): string {
  return 'Filters';
}

export function searchPlaceholder(): string {
  return 'Search transactions';
}

export type TxTypeFilter = 'all' | 'income' | 'expense' | 'transfer';

const txTypeChipLabels: Record<TxTypeFilter, string> = {
  all: 'All',
  income: 'Income',
  expense: 'Expenses',
  transfer: 'Transfers',
};

export function txTypeChipLabel(type: TxTypeFilter): string {
  return txTypeChipLabels[type];
}

// The row's own type label (singular, next to its amount) — distinct wording from the
// chip above it (e.g. "Expense" here vs "Expenses" as the chip's label).
const txKindLabels: Record<'income' | 'expense' | 'transfer', string> = {
  income: 'Income',
  expense: 'Expense',
  transfer: 'Transfer',
};

export function txKindLabel(kind: 'income' | 'expense' | 'transfer'): string {
  return txKindLabels[kind];
}

export function transactionsNotCountedNote(count: number, amountFormatted: string): string {
  return `Not counted: ${count} ${count === 1 ? 'transfer' : 'transfers'} between accounts (${amountFormatted})`;
}

export function monthExpenseLabel(amountFormatted: string): string {
  return `Expense ${amountFormatted}`;
}

export function transactionsEmptyTitle(): string {
  return 'No matches';
}

export function transactionsEmptyBody(): string {
  return 'Try a different search or filter.';
}

export function resetSearchLabel(): string {
  return 'Reset search';
}

// The tab bar's centre "+" (TabFab).
export function recordViaChatLabel(): string {
  return 'Add transaction by chat';
}

export function filtersSheetTitle(): string {
  return 'Filters';
}

export function filtersSheetSubtitle(): string {
  return 'Narrow down your transactions';
}

export function filtersComingSoonMessage(): string {
  return 'Filters are coming soon.';
}

export function transactionDetailTitle(): string {
  return 'Transaction';
}

export function accountDetailTitle(): string {
  return 'Account';
}

export function aiChatTitle(): string {
  return 'AI chat';
}

export function comingSoonMessage(): string {
  return 'Not built yet.';
}

export function txRowAccessibilityLabel(title: string, subtitle: string, kindLabel: string, amountFormatted: string): string {
  return `${title}, ${kindLabel}, ${subtitle}, ${amountFormatted}`;
}

export function netLabel(): string {
  return 'Net';
}

// Generic sheet-scrim dismiss label (DESIGN.md section 8/16 "bottom sheet"), reused by
// every sheet built on top of src/components/Sheet.tsx.
export function closeLabel(): string {
  return 'Close';
}

// Transactions tab's statistics area (Fase 4.3c).
export function statsCardTitle(rangeLabel: string): string {
  return `Summary · ${rangeLabel}`;
}

export function hideStatsLabel(): string {
  return 'Hide statistics';
}

export function showStatsLabel(): string {
  return 'Show statistics';
}

export function spentLabel(): string {
  return 'Spent';
}

export function ofLimitLabel(limitFormatted: string): string {
  return `of ${limitFormatted} limit`;
}

export function overLimitLabel(): string {
  return 'Over';
}

export function othersLabel(): string {
  return 'Others';
}

export function categoryRowAccessibilityLabel(name: string, percentFormatted: string, amountFormatted: string): string {
  return `${name}, ${percentFormatted}, ${amountFormatted}`;
}

export function ringAccessibilityLabel(kindLabel: string, totalFormatted: string, limitNote?: string): string {
  return limitNote ? `${kindLabel} breakdown, ${totalFormatted}, ${limitNote}` : `${kindLabel} breakdown, ${totalFormatted}`;
}

// Transaction filters sheet (Tx-Filters).
export function filtersButtonAccessibilityLabel(activeCount: number): string {
  return activeCount === 0 ? filtersButtonLabel() : `${filtersButtonLabel()}, ${activeCount} active`;
}

export function filtersActiveBadgeLabel(activeCount: number): string {
  return `${activeCount} active ${activeCount === 1 ? 'filter' : 'filters'}`;
}

export function resetAllFiltersLabel(): string {
  return 'Reset all';
}

export function cancelLabel(): string {
  return 'Cancel';
}

export function filtersApplyLabel(count: number): string {
  return `Show ${count} ${count === 1 ? 'transaction' : 'transactions'}`;
}

export function filtersTypeLabel(): string {
  return 'Type';
}

export function filtersDateRangeLabel(): string {
  return 'Date range';
}

export function filtersCategoriesLabel(): string {
  return 'Categories';
}

export function filtersAccountsLabel(): string {
  return 'Accounts';
}

export type TxDatePresetLabel = 'this-month' | 'last-month' | 'three-months' | 'this-year' | 'custom';

const txDatePresetLabels: Record<TxDatePresetLabel, string> = {
  'this-month': 'This month',
  'last-month': 'Last month',
  'three-months': '3 months',
  'this-year': 'This year',
  custom: 'Custom',
};

export function txDatePresetLabel(preset: TxDatePresetLabel): string {
  return txDatePresetLabels[preset];
}

export function filtersCustomStartLabel(): string {
  return 'From';
}

export function filtersCustomEndLabel(): string {
  return 'To';
}

export function filtersDateFormatHint(): string {
  return 'YYYY-MM-DD';
}

export function filtersActiveTypeLabel(type: TxTypeFilter): string {
  return `${filtersTypeLabel()}: ${txTypeChipLabel(type)}`;
}

export function filtersActiveDateLabel(rangeLabel: string): string {
  return `${filtersDateRangeLabel()}: ${rangeLabel}`;
}

export function filtersActiveAccountLabel(name: string): string {
  return `Account: ${name}`;
}

export function filtersActiveCategoryLabel(name: string): string {
  return `Category: ${name}`;
}

export function filtersActiveMinAmountLabel(amount: string): string {
  return `Minimum: ${amount}`;
}

export function filtersActiveMaxAmountLabel(amount: string): string {
  return `Maximum: ${amount}`;
}

export function removeFilterAccessibilityLabel(label: string): string {
  return `Remove filter ${label}`;
}

export function unknownFilterOptionLabel(id: number): string {
  return `#${id}`;
}

export function filtersBadgeValue(activeCount: number): string {
  return activeCount > 99 ? '99+' : String(activeCount);
}

// Budgets tab, Budget-Create and Budget-Category (Fase 4.4; DESIGN.md "F. Budgets",
// PAGES.md F1–F3). Every nominal arrives pre-formatted (rp() then shown()).
export function budgetsTotalSpentLabel(): string {
  return 'Total spent';
}

export function budgetLimitLabel(limitFormatted: string): string {
  return `Limit ${limitFormatted}`;
}

export function usedPctLabel(pctFormatted: string): string {
  return `${pctFormatted} used`;
}

export function budgetRemainingLabel(amountFormatted: string): string {
  return `${amountFormatted} remaining`;
}

export function budgetLeftLabel(amountFormatted: string): string {
  return `${amountFormatted} left`;
}

export function daysLeftInLabel(monthNameText: string): string {
  return `Days left in ${monthNameText}`;
}

export function availablePerDayLabel(): string {
  return 'Available per day';
}

export function byCategoryLabel(): string {
  return 'By category';
}

export function mostUsedFirstLabel(): string {
  return 'Most used first';
}

export function budgetsFootnote(): string {
  return 'Only consumption expenses count here. Transfers between your accounts are excluded. Total remaining = total limit − total spent, so an overspent category reduces it.';
}

export function addCategoryBudgetLabel(): string {
  return 'Add category budget';
}

export function reviewSpendingByCategoryLabel(): string {
  return 'Review spending by category';
}

export function editMonthlyLimitLabel(): string {
  return 'Edit monthly limit';
}

// Budgets header month chip and the month sheet it opens.
export function monthChipAccessibilityLabel(monthLabelText: string): string {
  return `Month: ${monthLabelText}. Change month`;
}

export function chooseMonthTitle(): string {
  return 'Choose month';
}

export function goalChooseMonthTitle(): string { return 'Choose month'; }
export function goalChooseMonthSubtitle(): string { return 'Choose target month'; }

// Under the month sheet's title: the year of the months listed, or the span when the
// list crosses years.
export function chooseMonthSubtitle(newestYear: string, oldestYear: string): string {
  return newestYear === oldestYear ? `Select a month from ${newestYear}` : `Select a month from ${oldestYear} to ${newestYear}`;
}

export function confirmLabel(): string {
  return 'Confirm';
}

export function previousYearLabel(): string {
  return 'Previous year';
}

export function nextYearLabel(): string {
  return 'Next year';
}

export function budgetsEmptyTitle(monthLabelText: string): string {
  return `No budget for ${monthLabelText}`;
}

export function budgetsEmptyBody(): string {
  return 'Set a monthly limit, then give each category its share.';
}

export function addBudgetLabel(): string {
  return 'Add budget';
}

export function noCategoryBudgetsYet(): string {
  return 'No category budgets this month yet.';
}

export function budgetsErrorMessage(): string {
  return 'Failed to load budgets.';
}

// Every budget bar's accessibility label carries the exact figures, never only a share.
export type BudgetBarState = { kind: 'left'; amountFormatted: string } | { kind: 'remaining'; amountFormatted: string } | { kind: 'over'; amountFormatted: string };

export function budgetBarAccessibilityLabel(
  subject: string,
  spentFormatted: string,
  limitFormatted: string,
  usedPct: string,
  state: BudgetBarState,
): string {
  const tail =
    state.kind === 'over'
      ? `over by ${state.amountFormatted}`
      : state.kind === 'remaining'
        ? `${state.amountFormatted} remaining`
        : `${state.amountFormatted} left`;
  return `${subject}: ${spentFormatted} spent of ${limitFormatted} limit, ${usedPct} used, ${tail}`;
}

export function budgetRowAccessibilityLabel(barLabel: string): string {
  return `${barLabel}. Review spending.`;
}

export function monthTotalSubject(monthLabelText: string): string {
  return `${monthLabelText} total`;
}

// Budget-Create (create/edit budget and the monthly limit, one form).
export function editCategoryBudgetTitle(): string {
  return 'Edit category budget';
}

export function monthlyLimitTitle(): string {
  return 'Monthly limit';
}

export function stepLabel(step: number, text: string): string {
  return `${step} · ${text}`;
}

export function categoryWithoutBudgetLabel(): string {
  return 'Category without a budget';
}

export function categoryLabel(): string {
  return 'Category';
}

export function budgetCategoryHelper(): string {
  return 'Only expense categories can have a budget. Transfers never do.';
}

export function noCategoriesLeftMessage(): string {
  return 'Every expense category already has a budget this month.';
}

export function monthlyLimitForLabel(categoryName: string | null): string {
  return categoryName ? `Monthly limit for ${categoryName}` : 'Monthly limit for this category';
}

export function totalMonthlyLimitLabel(monthLabelText: string): string {
  return `Total monthly limit · ${monthLabelText}`;
}

export function repeatEveryMonthLabel(): string {
  return 'Repeat every month';
}

export function repeatEveryMonthHelper(monthLabelText: string): string {
  return `Starts ${monthLabelText}. You can change a single month later.`;
}

export function allocationCheckLabel(): string {
  return 'Allocation check';
}

export function raisedFromLabel(amountFormatted: string): string {
  return `Raised from ${amountFormatted}`;
}

export function alreadyAllocatedLabel(count: number): string {
  return `Already allocated, ${count} ${count === 1 ? 'category' : 'categories'}`;
}

export function allocatedLabel(count: number): string {
  return `Allocated, ${count} ${count === 1 ? 'category' : 'categories'}`;
}

export function thisBudgetLabel(): string {
  return 'This budget';
}

export function totalAllocatedLabel(): string {
  return 'Total allocated';
}

// The message catalogue's Budget row (DESIGN.md section 14, States-Validation).
export function overMonthlyLimitBy(amountFormatted: string): string {
  return `Over the monthly limit by ${amountFormatted}.`;
}

export function overMonthlyLimitHint(): string {
  return 'Raise the limit or lower this budget to save.';
}

export function overMonthlyLimitHintForLimit(): string {
  return 'Raise the limit or lower category budgets first.';
}

export function unallocatedMessage(amountFormatted: string): string {
  return `${amountFormatted} of the monthly limit is not allocated yet.`;
}

export function fullyAllocatedMessage(): string {
  return 'The whole monthly limit is allocated.';
}

export function raiseMonthlyLimitToLabel(amountFormatted: string): string {
  return `Raise monthly limit to ${amountFormatted}`;
}

export function saveBudgetLabel(): string {
  return 'Save budget';
}

export function saveLimitLabel(): string {
  return 'Save limit';
}

// Message catalogue (DESIGN.md section 14): Amount and Category rows.
export function amountAboveZeroMessage(): string {
  return 'Enter an amount above Rp0.';
}

export function chooseCategoryMessage(): string {
  return 'Choose a category.';
}

export function budgetSavedToast(categoryName: string, amountFormatted: string): string {
  return `${categoryName} budget saved: ${amountFormatted}.`;
}

export function monthlyLimitSavedToast(amountFormatted: string): string {
  return `Monthly limit saved: ${amountFormatted}.`;
}

export function budgetSaveFailedMessage(): string {
  return 'Could not save. Nothing was changed.';
}

// Budget-Category (category spending review).
export function categoryReviewTitle(categoryName: string, monthLabelText: string): string {
  return `${categoryName} · ${monthLabelText}`;
}

export function expensesInCategoryLabel(): string {
  return 'Expenses in this category';
}

export function itemsCountLabel(count: number): string {
  return `${count} ${count === 1 ? 'item' : 'items'}`;
}

export function noExpensesInCategoryMessage(monthLabelText: string): string {
  return `No expenses in this category in ${monthLabelText}.`;
}

export function monthSpentLabel(monthName: string): string {
  return `${monthName} spent`;
}

export function changeVsMonthLabel(monthName: string): string {
  return `Change vs ${monthName}`;
}

export function lastFourMonthsLabel(): string {
  return 'Last four months';
}

export function dashedEqualsLimitLabel(): string {
  return 'Dashed = limit';
}

// The four-month chart's own accessibility label (DESIGN.md "every chart has an
// exact-value table and a text label") — the visible table beneath it already states
// every figure, but a screen reader hitting the chart View itself needs the same facts
// in one sentence before it reaches that table.
export function categoryHistoryAccessibilityLabel(monthsFormatted: string, limitFormatted: string): string {
  return `${monthsFormatted}. Dashed line marks the ${limitFormatted} limit.`;
}

export function openInTransactionsLabel(): string {
  return 'Open in Transactions';
}

export function editNamedBudgetLabel(categoryName: string): string {
  return `Edit ${categoryName} budget`;
}

export function addNamedBudgetLabel(categoryName: string): string {
  return `Add ${categoryName} budget`;
}

export function deleteNamedBudgetLabel(categoryName: string): string {
  return `Delete ${categoryName} budget`;
}

export function deleteBudgetConfirmTitle(categoryName: string): string {
  return `Delete ${categoryName} budget?`;
}

export function deleteBudgetConfirmMessage(): string {
  return 'This removes the budget limit for this category. Your existing transactions are not affected.';
}

export function deleteBudgetConfirmAction(): string {
  return 'Delete';
}

export function budgetDeletedToast(categoryName: string): string {
  return `${categoryName} budget deleted.`;
}

export function noBudgetForCategoryMessage(categoryName: string, monthLabelText: string): string {
  return `${categoryName} has no budget in ${monthLabelText}.`;
}

export function raiseBudgetNote(categoryName: string, byFormatted: string, totalFormatted: string, limitFormatted: string, exceedsLimit: boolean): string {
  return exceedsLimit
    ? `Raising ${categoryName} by ${byFormatted} would bring total allocation to ${totalFormatted}, above the ${limitFormatted} monthly limit. MONO will ask you to raise the limit as well.`
    : `Raising ${categoryName} by ${byFormatted} would bring total allocation to ${totalFormatted}, within the ${limitFormatted} monthly limit.`;
}

export function backLabel(): string {
  return 'Back';
}

export function categoryNotFoundMessage(): string {
  return 'This category no longer exists.';
}

// Overview tab (DESIGN.md "A. Overview", PAGES.md A1/A2).
export type GreetingKind = 'morning' | 'afternoon' | 'late_afternoon' | 'evening' | 'checkin';

// The line on Overview: by the time of day, or "How are you, Nael?" once the app was opened several
// times that day.
export function welcomeGreeting(nickname: string | null, kind: GreetingKind): string {
  const words: Record<GreetingKind, string> = {
    morning: 'Good morning',
    afternoon: 'Good afternoon',
    late_afternoon: 'Good afternoon',
    evening: 'Good evening',
    checkin: 'How are you',
  };
  const end = kind === 'checkin' ? '?' : '';
  return nickname ? `${words[kind]}, ${nickname}${end}` : `${words[kind]}${end}`;
}

export function hideAmountsLabel(): string {
  return 'Hide amounts';
}

export function showAmountsLabel(): string {
  return 'Show amounts';
}

// The same two buttons on a narrow screen (under 360dp); the accessibility label stays long.
export function hideAmountsShortLabel(): string {
  return 'Hide';
}

export function showAmountsShortLabel(): string {
  return 'Show';
}

export function netWorthChangeLabel(amountFormatted: string, pctFormatted: string, vsDate: string): string {
  return `${amountFormatted} (${pctFormatted}) vs ${vsDate}`;
}

export function yourAccountsLabel(): string {
  return 'Your accounts';
}

export function allAccountsLabel(): string {
  return 'All accounts';
}

export function fixedExpensesLabel(): string {
  return 'Fixed expenses';
}

export function reviewAndRecordLabel(): string {
  return 'Review and record';
}

export function nextDueLabel(name: string, date: string, amountFormatted: string): string {
  return `Next: ${name} · ${date} ${amountFormatted}`;
}

export function thisMonthLabel(): string {
  return 'This month';
}

export function incomeLabel(): string {
  return 'Income';
}

export function expenseLabel(): string {
  return 'Expense';
}

export function recentTransactionsLabel(): string {
  return 'Recent transactions';
}

export function seeAllLabel(): string {
  return 'See all';
}

export function quickRecordTitle(): string {
  return 'Quick record';
}

export function quickRecordAccessibilityLabel(description: string, amountFormatted: string): string {
  return `Record ${description}, ${amountFormatted}.`;
}

// Overview empty state (PAGES.md A2).
export function overviewEmptyMessage(): string {
  return 'No accounts yet. Net worth is calculated from your accounts.';
}

export function setUpInFourStepsLabel(): string {
  return 'Set up in four steps';
}

export function stepsDoneLabel(done: number, total: number): string {
  return `${done} of ${total} done`;
}

export function addAccountStepLabel(): string {
  return 'Add an account';
}

export function addAccountStepHint(): string {
  return 'Track cash, e-wallet or savings, with an opening balance';
}

export function addTransactionStepLabel(): string {
  return 'Record a transaction';
}

export function addTransactionStepHint(): string {
  return 'Income, expense or transfer';
}

export function setBudgetStepLabel(): string {
  return 'Set a monthly budget';
}

export function setBudgetStepHint(): string {
  return 'Spending limit and category limits';
}

export function createBackupStepLabel(): string {
  return 'Create a backup';
}

export function createBackupStepHint(): string {
  return 'Your data lives only on this device';
}

export function chartsAppearTitle(): string {
  return 'Charts appear with your first records';
}

export function chartsAppearBody(): string {
  return 'Net worth history, income versus expenses and asset allocation are drawn from stored records.';
}

export function privacyByDesignNote(): string {
  return 'Private by design. No sign-up, no server, no sync. Records are stored on this phone and work offline.';
}

// Recurring due card (PAGES.md A1).
export function dueTodayLabel(): string {
  return 'Due today';
}

export function noDueExpensesMessage(): string {
  return 'Nothing is due.';
}

export function recurringAllLabel(): string { return 'All'; }
export function recurringOverdueOverview(days: number): string { return `${days} days overdue`; }
export function recurringNextOverview(name: string, date: string): string { return `Next: ${name} · ${date}`; }
export function recurringOthersWaiting(count: number): string { return `+ ${count} more waiting`; }
export function recurringReviewAndRecord(): string { return 'Review and record'; }

export function recurringAccessibilityLabel(name: string, date: string, amountFormatted: string): string {
  return `${name}, due ${date}, ${amountFormatted}`;
}

// ---------------------------------------------------------------- Overview rebuild (R3)
// DESIGN.md "A. Overview", PAGES.md A1/A2.
export function notificationsLabel(): string {
  return 'Notifications';
}

export function bellUnreadLabel(count: number): string {
  return `Notifications, ${count} unread`;
}

export function backToOverviewLabel(): string {
  return 'Overview';
}

export function netWorthLabel(): string {
  return 'Net worth';
}

export function netWorthIncompleteNote(): string {
  return 'Some currencies have no exchange rate yet, so this total is incomplete.';
}

export function expensesCardLabel(): string {
  return 'Expenses';
}

export function incomeCardLabel(): string {
  return 'Income';
}

// "▲ 8,05% vs Sep" — the arrow is drawn, not part of the string.
export function overviewChangeVsLabel(pctFormatted: string, monthAbbrevText: string): string {
  return `${pctFormatted} vs ${monthAbbrevText}`;
}

export function noChangeVsMonthLabel(monthAbbrevText: string): string {
  return `No data for ${monthAbbrevText}`;
}

export function monthFlowCardAccessibilityLabel(label: string, amountFormatted: string, changeText: string): string {
  return `${label} this month, ${amountFormatted}, ${changeText}`;
}

export function netCashFlowLabel(monthAbbrevText: string): string {
  return `Net cash flow · ${monthAbbrevText}`;
}

export function consumptionOnlyNote(): string {
  return 'Income minus expenses. Transfers, opening balances, and FX changes are excluded.';
}

export function accountsCountNote(count: number): string {
  return `${count} ${count === 1 ? 'account' : 'accounts'}. Swipe to see all. Total equals net worth.`;
}

export function cashFlowTitle(): string {
  return 'Cash flow';
}

export function lastTwelveMonthsLabel(): string {
  return 'Last 12 months';
}

export function cashFlowAccessibilityLabel(valuesText: string): string {
  return `Income versus expenses, last six months. ${valuesText}`;
}

export function cashFlowValuesText(monthAbbrevText: string, incomeFormatted: string, expenseFormatted: string): string {
  return `${monthAbbrevText}: income ${incomeFormatted}, expenses ${expenseFormatted}`;
}

export function topCategoriesTitle(): string {
  return 'Top categories';
}

export function amountsLinkLabel(): string {
  return 'Amounts';
}

export function othersCategoryLabel(): string {
  return 'Others';
}

export function noSpendingThisMonthMessage(): string {
  return 'No spending recorded this month yet.';
}

export function topCategoriesRingAccessibilityLabel(valuesText: string): string {
  return `Spending by category this month. ${valuesText}`;
}

export function legendValueText(name: string, percentFormatted: string): string {
  return `${name} ${percentFormatted}`;
}

export function budgetSummaryTitle(monthLabelText: string): string {
  return `Budget · ${monthLabelText}`;
}

export function detailsLabel(): string {
  return 'Details';
}

export function percentUsedLabel(percentFormatted: string): string {
  return `${percentFormatted} used`;
}

export function overLimitAlert(categoryName: string, overFormatted: string): string {
  return `${categoryName} is over its limit by ${overFormatted}`;
}

export function noBudgetThisMonthMessage(): string {
  return 'No monthly limit set for this month.';
}

export function goalsTitle(): string {
  return 'Goals';
}

export function allGoalsLabel(): string {
  return 'All goals';
}

export function goalTargetDateLabel(dateText: string): string {
  return `Target ${dateText}`;
}

export function goalOfTargetLabel(targetFormatted: string): string {
  return `of ${targetFormatted}`;
}

export function goalCompleteLabel(percentFormatted: string): string {
  return `${percentFormatted} complete`;
}

export function goalRemainingLabel(amountFormatted: string): string {
  return `${amountFormatted} remaining`;
}

export function goalAchieved(): string {
  return 'Achieved';
}

export function netWorthHistoryTitle(): string {
  return 'Net worth history';
}

export function netWorthHistoryAccessibilityLabel(valuesText: string): string {
  return `Net worth at each month end. ${valuesText}`;
}

export function whereYourMoneyIsTitle(): string {
  return 'Where your money is';
}

export function byAccountCaption(): string {
  return 'By account';
}

export function whereMoneyAccessibilityLabel(valuesText: string): string {
  return `Net worth by account. ${valuesText}`;
}

export function monthEndValuesNote(): string {
  return 'Month-end values. The latest month is to date.';
}

export function nextRecurringLabel(name: string, dateText: string): string {
  return `Next: ${name} · ${dateText}`;
}

export function axisInMillionsLabel(): string {
  return 'axis in Rp million';
}

export function goalLineLabel(valueText: string): string {
  return `Goal · Rp${valueText}`;
}

export function rangeOneWeekLabel(): string {
  return '1W';
}

export function rangeOneMonthLabel(): string {
  return '1M';
}

export function rangeSixMonthsLabel(): string {
  return '6M';
}

export function rangeOneYearLabel(): string {
  return '1Y';
}

export function accountChartAccessibilityLabel(fromDate: string, toDate: string, startFormatted: string, endFormatted: string, lowFormatted: string, highFormatted: string): string {
  return `Balance from ${fromDate} to ${toDate}: ${startFormatted} to ${endFormatted}, lowest ${lowFormatted}, highest ${highFormatted}.`;
}

export function mapStatusLoading(): string {
  return 'Loading map…';
}

export function mapStatusOnline(): string {
  return 'Street map';
}

export function mapStatusOffline(): string {
  return 'Offline';
}

export function mapStatusNone(): string {
  return 'No location';
}

export function mapAccessibilityLabel(lat: string, lng: string): string {
  return `Map of the transaction location, ${lat}, ${lng}`;
}

export function rangeAllLabel(): string {
  return 'All';
}

export function accountChangeVsLabel(range: string): string {
  switch (range) {
    case '1W':
      return 'vs last week';
    case '1M':
      return 'vs last month';
    case '6M':
      return 'vs last 6 months';
    case '1Y':
      return 'vs last year';
    default:
      return 'vs All';
  }
}

// ---------------------------------------------------------------- Transaction detail
// Tx-Detail, Tx-Detail-Transfer, Tx-Detail-Valas, Tx-Delete (DESIGN.md "C2").
export function editTransactionLabel(): string {
  return 'Edit transaction';
}

export function editLabel(): string {
  return 'Edit';
}

export function deleteLabel(): string {
  return 'Delete';
}

export function txDetailAccountLabel(): string {
  return 'Account';
}

export function txDetailDateLabel(): string {
  return 'Date';
}

export function txDetailSourceLabel(): string {
  return 'Source';
}

export function txDetailNotesLabel(): string {
  return 'Notes';
}

export function txDetailCurrencyLabel(): string {
  return 'Currency';
}

export function txDetailRupiahValueLabel(): string {
  return 'Rupiah value';
}

export function txDetailRateUsedLabel(): string {
  return 'Rate used';
}

export function txDetailFromLabel(): string {
  return 'From';
}

export function txDetailToLabel(): string {
  return 'To';
}

export function noNoteLabel(): string {
  return 'No note';
}

const txSourceLabels: Record<TxSource, string> = {
  manual: 'Manual',
  ai: 'AI chat',
  recurring: 'Fixed expense',
  scan: 'Receipt scan',
  import: 'Notification import',
  nfc: 'Card scan',
};

export function txSourceName(source: TxSource): string {
  return txSourceLabels[source];
}

export function balanceAfterLabel(amountFormatted: string): string {
  return `Balance after ${amountFormatted}`;
}

export function afterLabel(amountFormatted: string): string {
  return `After ${amountFormatted}`;
}

export function pocketAfterLabel(symbol: string, amountFormatted: string): string {
  return `Pocket ${symbol} · after ${amountFormatted}`;
}

export function txCategoryDateLine(categoryName: string, dateText: string): string {
  return `${categoryName} · ${dateText}`;
}

export function txDateTimeLine(dateText: string, timeText: string): string {
  return `${dateText} · ${timeText}`;
}

export function transferExplainer(): string {
  return 'Moves money between your accounts. It is not income or spending and is not counted in reports or budgets.';
}

export function txBudgetCardTitle(categoryName: string): string {
  return `Budget · ${categoryName}`;
}

export function txBudgetOfLimit(limitFormatted: string, percentFormatted: string): string {
  return `of ${limitFormatted} · ${percentFormatted}`;
}

export function txBudgetPartNote(): string {
  return 'This transaction is part of that total.';
}

export function rupiahAtTheTime(rupiahFormatted: string, rateText: string): string {
  return `${rupiahFormatted} at the time (${rateText})`;
}

export function rateEquals(symbol: string, rateFormatted: string): string {
  return `${symbol}1 = ${rateFormatted}`;
}

export function rateFixedNote(): string {
  return 'The rupiah value is fixed when you record the transaction, so later rate changes do not rewrite it.';
}

export function txNotFoundMessage(): string {
  return 'This transaction no longer exists.';
}

export function txDetailLoadError(): string {
  return 'Could not load this transaction.';
}

export function txDetailHeroAccessibilityLabel(title: string, kindLabel: string, subtitle: string, amountFormatted: string): string {
  return `${title}, ${kindLabel}, ${subtitle}, ${amountFormatted}`;
}

export function deleteDialogTitle(): string {
  return 'Delete this transaction?';
}

// The dialog's body as plain and bold parts: the nominals are bold. `toParts` is a clause for a
// transfer's second account, `budgetParts` for an expense that counts toward a budget.
export function deleteDialogParts(input: {
  title: string;
  amount: string;
  accountName: string;
  accountAfter: string;
  toAccountName?: string;
  toAccountAfter?: string;
  budgetCategory?: string;
  budgetAfter?: string;
}): { text: string; strong?: boolean }[] {
  const parts: { text: string; strong?: boolean }[] = [
    { text: `“${input.title}”, ` },
    { text: input.amount, strong: true },
    { text: `, will be removed. ${input.accountName} goes back to ` },
    { text: input.accountAfter, strong: true },
  ];
  if (input.toAccountName && input.toAccountAfter) {
    parts.push({ text: ` and ${input.toAccountName} to ` }, { text: input.toAccountAfter, strong: true });
  }
  if (input.budgetCategory && input.budgetAfter) {
    parts.push({ text: ` and the ${input.budgetCategory} budget to ` }, { text: input.budgetAfter, strong: true });
  }
  parts.push({ text: '. You can undo this for a few seconds.' });
  return parts;
}

export function transactionDeletedMessage(): string {
  return 'Transaction deleted';
}

export function undoLabel(): string {
  return 'Undo';
}

export function transactionRestoreFailedMessage(): string {
  return 'Could not undo the delete.';
}

export function deleteBlockedMessage(): string {
  return 'This would take the account below zero, so it cannot be deleted. The money has already been spent.';
}

export function deleteFailedMessage(): string {
  return 'Could not delete this transaction.';
}

export function editStubMessage(): string {
  return 'The edit form is not built yet.';
}

// The centre + button's add menu (TabFabMenu): three ways to add a transaction.
export function addTransactionLabel(): string {
  return 'Add transaction';
}

export function closeAddMenuLabel(): string {
  return 'Close menu';
}

export function addMenuScanAccessibilityLabel(): string {
  return 'Scan a receipt';
}

export function addMenuAiAccessibilityLabel(): string {
  return 'Add with AI chat';
}

export function addMenuManualAccessibilityLabel(): string {
  return 'Add manually';
}

export function addTransactionTitle(): string {
  return 'Add transaction';
}

export function scanReceiptTitle(): string {
  return 'Scan a receipt';
}

export function addStubMessage(): string {
  return 'The add form is not built yet.';
}

// The second change line under the balance: since the start of the year.
export function ytdCaption(dateText: string): string {
  return `YTD · vs ${dateText}`;
}

export function netWorthYtdChangeLabel(amountFormatted: string, pctFormatted: string, dateText: string): string {
  return pctFormatted
    ? `Year to date ${amountFormatted} (${pctFormatted}) vs ${dateText}`
    : `Year to date ${amountFormatted} vs ${dateText}`;
}

// ---------------------------------------------------------------- Transaction form
// Tx-Add, Tx-Add-Errors, Tx-Add-Transfer and the edit form (DESIGN.md section 14 for the messages).
export function editTransactionTitle(): string {
  return 'Edit transaction';
}

export function chatButtonLabel(): string {
  return 'Chat';
}

export function chatButtonAccessibilityLabel(): string {
  return 'Add this transaction by chat instead';
}

export function amountFieldLabel(): string {
  return 'Amount';
}

export function amountToMoveLabel(): string {
  return 'Amount to move';
}

export function amountAccessibilityLabel(): string {
  return 'Amount in rupiah';
}

export function quickAddLabel(amountFormatted: string): string {
  return `+${amountFormatted}`;
}

export function quickAddAccessibilityLabel(amountFormatted: string): string {
  return `Add ${amountFormatted} to the amount`;
}

export function moreCategoriesLabel(): string {
  return 'More';
}

export function allCategoriesTitle(): string {
  return 'All categories';
}

export function allCategoriesSubtitle(kindLabel: string): string {
  return `Choose a ${kindLabel.toLowerCase()} category`;
}

export function formAccountLabel(): string {
  return 'Account';
}

export function fromLabel(): string {
  return 'From';
}

export function toLabel(): string {
  return 'To';
}

export function balanceAfterColonLabel(amountFormatted: string): string {
  return `Balance after: ${amountFormatted}`;
}

export function swapAccountsLabel(): string {
  return 'Swap From and To';
}

export function transferInfoBanner(): string {
  return 'Moves money between your own accounts. Net worth does not change, and this is not counted as income or an expense.';
}

export function formDateLabel(): string {
  return 'Date';
}

export function todayLabel(): string {
  return 'Today';
}

export function yesterdayLabel(): string {
  return 'Yesterday';
}

export function formDescriptionLabel(): string {
  return 'Description';
}

export function formDescriptionOptionalLabel(): string {
  return 'Description · optional';
}

export function descriptionPlaceholder(): string {
  return 'e.g. Furniture deposit';
}

export function formNotesOptionalLabel(): string {
  return 'Notes · optional';
}

export function notesPlaceholder(): string {
  return 'Add a note';
}

export function saveButtonLabel(type: 'income' | 'expense' | 'transfer' | 'edit'): string {
  return type === 'edit' ? 'Save changes' : `Save ${type}`;
}

export function savingLabel(): string {
  return 'Saving…';
}

export function fieldsNeedAttention(count: number): string {
  return count === 1 ? '1 field needs attention before this can be saved.' : `${count} fields need attention before this can be saved.`;
}

export function pickAccountTitle(): string {
  return 'Choose account';
}

export function pickAccountSubtitle(): string {
  return 'Your balance now is shown for each';
}

export function pickFromTitle(): string {
  return 'Choose the From account';
}

export function pickToTitle(): string {
  return 'Choose the To account';
}

export function valasComingLater(): string {
  return 'Valas: coming later';
}

export function balanceNowLabel(amountFormatted: string): string {
  return `Balance ${amountFormatted}`;
}

export function pickDateTitle(): string {
  return 'Choose date';
}

export function pickDateSubtitle(): string {
  return 'Not later than today';
}

export function previousMonthLabel(): string {
  return 'Previous month';
}

export function nextMonthLabel(): string {
  return 'Next month';
}

export function chooseDateAccessibilityLabel(dateText: string): string {
  return `Date, ${dateText}. Choose another date`;
}

export function typeLockedHint(): string {
  return 'The type of a transfer cannot be changed.';
}

export function couldNotSaveMessage(): string {
  return "Couldn't save. Nothing was changed.";
}

export function txSavedMessage(
  kind: 'income' | 'expense' | 'transfer',
  accountName: string,
  balanceFormatted: string,
  toAccountName?: string,
  toBalanceFormatted?: string,
): string {
  const label = txKindLabel(kind);
  if (kind === 'transfer' && toAccountName && toBalanceFormatted) {
    return `${label} saved. ${accountName} is now ${balanceFormatted}, ${toAccountName} ${toBalanceFormatted}.`;
  }
  return `${label} saved. ${accountName} is now ${balanceFormatted}.`;
}

export function changesSavedMessage(): string {
  return 'Changes saved.';
}

export function undoFailedMessage(): string {
  return 'Could not undo that.';
}

// One field's error, as a sentence. `linkText` is the part of the sentence that is a link
// ("transfer money in first" switches the form to a transfer into that account).
export interface TxErrorMessage {
  text: string;
  linkText?: string;
}

export interface TxErrorInput {
  code: string;
  accountName?: string;
  balance?: number;
  shortfall?: number;
  today?: string;
  type?: 'income' | 'expense' | 'transfer';
}

export const TRANSFER_IN_FIRST_LINK = 'transfer money in first';

export function txFieldErrorMessage(error: TxErrorInput, rpFormat: (n: number) => string, dateFormat: (d: string) => string): TxErrorMessage {
  switch (error.code) {
    case 'amount_required':
      return { text: 'Enter an amount above Rp0.' };
    case 'category_required':
      return { text: 'Choose a category so this counts toward the right budget.' };
    case 'category_kind_mismatch':
      return { text: 'Choose a category that matches the transaction type.' };
    case 'subcategory_mismatch':
      return { text: 'Choose a sub-category of this category, or none.' };
    case 'account_required':
      return { text: 'Choose an account.' };
    case 'to_account_required':
      return { text: 'Choose the account to move the money to.' };
    case 'forex_not_supported':
      return { text: 'Valas accounts are coming later. Pick a rupiah account.' };
    case 'same_account':
      return { text: 'Pick two different accounts.' };
    case 'insufficient_balance': {
      const name = error.accountName ?? 'This account';
      const has = rpFormat(error.balance ?? 0);
      const short = rpFormat(error.shortfall ?? 0);
      if (error.type === 'transfer') {
        return { text: `${name} only has ${has}. Pick another account or lower the amount. Short by ${short}.` };
      }
      return {
        text: `${name} only has ${has}. Pick another account, lower the amount, or ${TRANSFER_IN_FIRST_LINK}. Short by ${short}.`,
        linkText: TRANSFER_IN_FIRST_LINK,
      };
    }
    case 'future_date':
      return { text: `Date cannot be later than ${dateFormat(error.today ?? '')}.` };
    case 'before_opening_date':
      return { text: "This account didn't exist yet on that date." };
    default:
      return { text: couldNotSaveMessage() };
  }
}

// The database's own error code (the guards are a backstop behind the form's checks), as a
// message. Unknown codes never leak a technical string.
export function txDbErrorMessage(
  code: string | undefined,
  ctx: { shortfallFormatted?: string; currency?: string; todayFormatted?: string } = {},
): string {
  switch (code) {
    case 'future_date':
      return ctx.todayFormatted ? `Date cannot be later than ${ctx.todayFormatted}.` : 'Date cannot be in the future.';
    case 'before_opening_date':
      return "This account didn't exist yet on that date.";
    case 'category_kind_mismatch':
      return 'Choose a category that matches the transaction type.';
    case 'subcategory_category_mismatch':
      return 'That sub-category belongs to another category. Choose one of this category, or none.';
    case 'over_category_budget':
      return 'The sub-category budgets add up to more than the category budget.';
    case 'linked_to_trade':
      return 'This record belongs to a stock trade. Change it from Portfolio.';
    case 'insufficient_balance':
      return ctx.shortfallFormatted ? `Short by ${ctx.shortfallFormatted}. Pick another account or lower the amount.` : 'Not enough balance in this account.';
    case 'currency_not_in_account':
      return ctx.currency ? `This account does not have a ${ctx.currency} pocket.` : 'This account does not have a pocket for that currency.';
    case 'missing_fx_rate':
      return ctx.currency ? `Add an exchange rate for ${ctx.currency} first.` : 'Add an exchange rate first.';
    default:
      return couldNotSaveMessage();
  }
}

// The date sheet's weekday row, Monday first.
export function weekdayInitials(): string[] {
  return ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
}

export function chooseAccountPlaceholder(): string {
  return 'Choose account';
}

// ---------------------------------------------------------------- Account detail and form
// Account-Detail and Account-Edit (new and existing).
export function accountKindCaption(typeLabel: string): string {
  return `${typeLabel} · current balance`;
}

const accountTypeNames: Record<'bank' | 'cash' | 'ewallet' | 'savings' | 'forex', string> = {
  bank: 'Bank account',
  cash: 'Cash',
  ewallet: 'E-wallet',
  savings: 'Savings',
  forex: 'Valas account',
};

export function accountTypeName(type: 'bank' | 'cash' | 'ewallet' | 'savings' | 'forex'): string {
  return accountTypeNames[type];
}

export function editAccountLabel(): string {
  return 'Edit account';
}

export function openingBalanceOnLabel(dateText: string): string {
  return `Opening balance · ${dateText}`;
}

export function moneyInLabel(): string {
  return 'Money in';
}

export function moneyOutLabel(): string {
  return 'Money out';
}

export function currentBalanceLabel(): string {
  return 'Current balance';
}

export function moneyInOutNote(): string {
  return 'Money in and out include transfers to and from your other accounts.';
}

export function addToAccountLabel(): string {
  return 'Add';
}

export function transferFromAccountLabel(): string {
  return 'Transfer';
}

export function activityMonthTitle(monthName: string): string {
  return `Activity · ${monthName}`;
}

export function newestFirstLabel(): string {
  return 'Newest first';
}

export function activityFilterLabel(filter: 'all' | 'in' | 'out'): string {
  return filter === 'all' ? 'All' : filter === 'in' ? 'In' : 'Out';
}

export function activityKindLabel(kind: 'income' | 'expense' | 'transfer_out' | 'transfer_in'): string {
  return kind === 'income' ? 'Income' : kind === 'expense' ? 'Expense' : kind === 'transfer_out' ? 'Transfer out' : 'Transfer in';
}

export function activitySubtitle(dateText: string, balanceFormatted: string): string {
  return `${dateText} · Balance ${balanceFormatted}`;
}

export function activityEmptyMessage(monthName: string): string {
  return `Nothing recorded in ${monthName} yet.`;
}

export function activityFilterEmptyMessage(): string {
  return 'No records match this filter.';
}

export function viewAllForAccountLabel(): string {
  return 'View all transactions for this account';
}

export function accountNotFoundMessage(): string {
  return 'This account no longer exists.';
}

export function accountDetailLoadError(): string {
  return 'Could not load this account.';
}

export function newAccountTitle(): string {
  return 'New account';
}

export function accountTypeSectionLabel(): string {
  return 'Account type';
}

export function accountTypeTileLabel(type: 'bank' | 'cash' | 'ewallet' | 'savings'): string {
  return type === 'bank' ? 'Bank' : type === 'cash' ? 'Cash' : type === 'ewallet' ? 'E-wallet' : 'Savings';
}

export function accountNameLabel(): string {
  return 'Account name';
}

export function accountNamePlaceholder(): string {
  return 'e.g. BCA Tabungan';
}

export function openingBalanceLabel(): string {
  return 'Opening balance';
}

export function asOfDateLabel(dateText: string): string {
  return `As of ${dateText}`;
}

export function openingBalanceHelp(): string {
  return 'The balance on that date. Income, expenses and transfers you record afterwards move it. Editing this later recalculates the current balance.';
}

export function accountIconSectionLabel(): string {
  return 'Icon · optional';
}

export function noBankIconLabel(): string {
  return 'No bank';
}

export function bankIconAccessibilityLabel(name: string): string {
  return `${name} icon`;
}

export const bankPickerChoose = () => 'Choose a bank or e-wallet';
export const bankPickerCountryTitle = () => 'Choose a country';
export const bankPickerCountrySubtitle = () => 'Then pick the bank or e-wallet';
export const bankPickerBankSubtitle = () => 'Changes the icon and card colour only. The account stays in rupiah.';
export const bankPickerBack = () => 'Back to countries';
const BANK_COUNTRY_NAMES = { id: 'Indonesia', us: 'United States', eu: 'Europe', gb: 'United Kingdom', cn: 'China', sg: 'Singapore', jp: 'Japan', kr: 'South Korea', th: 'Thailand', au: 'Australia' };
export const bankCountryName = (id: keyof typeof BANK_COUNTRY_NAMES) => BANK_COUNTRY_NAMES[id];

export function accountPrivacyNote(): string {
  return 'No bank login or card number is needed. This is only a label you keep on this device.';
}

export function createAccountLabel(): string {
  return 'Create account';
}

export function accountCreatedMessage(name: string, balanceFormatted: string): string {
  return `Account created. ${name} starts at ${balanceFormatted}.`;
}

export function accountChangesSavedMessage(): string {
  return 'Changes saved.';
}

export function accountFieldErrorMessage(
  error: { code: string; shortfall?: number; firstRecordOn?: string; today?: string },
  rpFormat: (n: number) => string,
  dateFormat: (d: string) => string,
): string {
  switch (error.code) {
    case 'name_required':
      return 'Give the account a name.';
    case 'name_too_long':
      return 'Keep the name to 40 characters or fewer.';
    case 'name_taken':
      return 'You already have an account with this name.';
    case 'balance_invalid':
      return 'Enter an opening balance of Rp0 or more.';
    case 'balance_below_zero':
      return `With this opening balance the account would be ${rpFormat(error.shortfall ?? 0)} below zero. Enter a higher amount.`;
    case 'future_date':
      return `Date cannot be later than ${dateFormat(error.today ?? '')}.`;
    case 'after_first_record':
      return `This account has records from ${dateFormat(error.firstRecordOn ?? '')}. Pick that day or an earlier one.`;
    default:
      return couldNotSaveMessage();
  }
}

export function accountDbErrorMessage(code: string | undefined, ctx: { firstRecordOn?: string } = {}): string {
  switch (code) {
    case 'name_taken':
      return 'You already have an account with this name.';
    case 'before_opening_date':
      return ctx.firstRecordOn ? `This account has records from ${ctx.firstRecordOn}. Pick that day or an earlier one.` : 'This account has records before that date.';
    case 'insufficient_balance':
      return 'With this opening balance the account would go below zero.';
    case 'account_type_locked':
      return 'This account type can no longer be changed.';
    default:
      return couldNotSaveMessage();
  }
}

// AI Chat setup & consent (K1, DESIGN.md "K. AI chat").
export function aiSetupTitle(): string {
  return 'Record by chat';
}

export function aiSetupBadge(): string {
  return 'OPTIONAL FEATURE';
}

export function aiSetupDescription(): string {
  return 'Type "coffee 25k with GoPay" and the AI prepares the transaction as a draft. You check it, then save. This feature stays off until you enter your own Gemini API key.';
}

export function aiSetupSentToGemini(): string {
  return 'SENT TO GEMINI';
}

export function aiSetupNotSent(): string {
  return 'NOT SENT';
}

export function aiSetupSentItem1(): string {
  return 'The message you type';
}

export function aiSetupSentItem2(): string {
  return 'Account, category and sub-category names, so drafts match your data';
}

export function aiSetupSentItem3(): string {
  return "Today's date";
}

export function aiSetupNotSentItem1(): string {
  return 'Balances, transaction history, budgets and goals';
}

export function aiSetupNotSentItem2(): string {
  return 'Backup files';
}

export function aiSetupApiKeyLabel(): string {
  return 'GEMINI API KEY';
}

export function aiSetupWhatsThisLabel(): string {
  return 'What key?';
}

export function aiSetupPasteButton(): string {
  return 'Paste';
}

export function aiSetupKeyNote(): string {
  return 'Created in Google AI Studio. Stored only on this phone (Android Keystore). MONO has no server that receives it.';
}

export function aiSetupBillingWarning(): string {
  return 'Your messages are processed through your API key. Usage follows that key\'s quota or billing. This feature needs the internet; the rest of MONO stays offline.';
}

export function aiSetupSaveAndTest(): string {
  return 'Save and test key';
}

export function aiSetupLaterButton(): string {
  return 'Not now';
}

export function aiSetupTestNote(): string {
  return 'The test sends one short message. No financial data is in it.';
}

export function aiChatGreeting(): string {
  return 'Hi! Type your transaction, for example "coffee 25k with GoPay".';
}

export function aiChatFooterWarning(): string {
  return 'AI can be wrong. Always check the draft before saving.';
}

export function aiChatInputPlaceholder(): string {
  return 'Type a transaction…';
}

export function aiDraftSaveButton(): string {
  return 'Save';
}

export function aiDraftEditButton(): string {
  return 'Edit';
}

export function aiDraftCancelButton(): string {
  return 'Cancel';
}

export function aiDraftExpenseKind(): string {
  return 'EXPENSE';
}

export function aiDraftIncomeKind(): string {
  return 'INCOME';
}

export function aiDraftTransferKind(): string {
  return 'TRANSFER';
}

// ---------------------------------------------------------------- AI chat: fixed sentences
// Every sentence the person reads in the chat is written here, by the app. The model never
// supplies one (CLAUDE.md rule 9). src/features/ai_chat/messages.ts assembles them.
export function aiMsgOutOfScope(): string {
  return 'I can only record transactions. Try typing something like “coffee 25k with gopay”.';
}

export function aiMsgDataLookup(): string {
  return "I don't read your balances, I only record. Balances are in the Accounts tab.";
}

export function aiMsgOpenAccounts(): string {
  return 'Open Accounts';
}

export function aiMsgExamples(): string[] {
  return ['Coffee 25k with gopay', 'Transfer 500k BCA to Jago'];
}

export function aiMsgAskAccountAndCategory(): string {
  return 'Which account, and what for? One tap is enough.';
}

export function aiMsgAskAccount(): string {
  return 'Which account?';
}

export function aiMsgAskCategory(): string {
  return 'What for?';
}

export function aiMsgAskAmount(): string {
  return 'How much was it?';
}

export function aiMsgAskToAccount(): string {
  return 'Move it to which account?';
}

export function aiMsgAskType(): string {
  return 'Is this an expense, an income, or a transfer?';
}

export function aiMsgUnknownTransferTarget(name: string): string {
  return `I couldn't find an account named “${name}”. Transfers only work between your own accounts. Record it as an expense instead?`;
}

export function aiMsgRecordAsExpense(): string {
  return 'Record as expense';
}

export function aiMsgCheckAmount(typedText: string | null, typedFormatted: string | null, draftFormatted: string): string {
  if (typedText == null || typedFormatted == null) {
    return `Check the amount. The draft says ${draftFormatted}, but that number doesn't match your message.`;
  }
  return `Check the amount. You typed “${typedText}” (${typedFormatted}), the draft says ${draftFormatted}.`;
}

export function aiMsgUseAmount(formatted: string): string {
  return `Use ${formatted}`;
}

export function aiMsgDraftsReady(count: number): string {
  return count > 1 ? `I found ${count} transactions. Take a look.` : "Okay, here's the draft. Nothing is saved yet.";
}

export function aiMsgBlockedLead(): string {
  return "The draft was made, but it can't be saved.";
}

export function aiMsgBlockedShortfall(shortfallFormatted: string): string {
  return `Short by ${shortfallFormatted}. Change the account, lower the amount, or move money in first.`;
}

export function aiMsgBlockedReason(code: string): string {
  switch (code) {
    case 'future_date':
      return "That date hasn't happened yet. Change the date.";
    case 'before_opening_date':
      return "This account didn't exist yet on that date. Change the account or the date.";
    case 'same_account':
      return 'The source and destination are the same account. Pick two different accounts.';
    case 'category_kind_mismatch':
      return "The category doesn't match the transaction type. Pick another category.";
    case 'forex_not_supported':
      return "Valas accounts aren't supported in the chat yet. Pick a rupiah account.";
    default:
      return 'Something needs fixing. Tap Edit to check it.';
  }
}

export function aiMsgChangeAccount(): string {
  return 'Change account';
}

export function aiMsgChangeAmount(): string {
  return 'Change amount';
}

export interface AiMsgBlock {
  title: string;
  detail: string;
}

export function aiMsgError(code: string): AiMsgBlock {
  switch (code) {
    case 'no_internet':
      return { title: 'No internet.', detail: 'The chat needs a connection. You can still record manually.' };
    case 'key_rejected':
      return { title: 'Gemini key rejected.', detail: 'Check the key in Settings. No transaction was created.' };
    case 'quota':
      return { title: 'Key quota used up.', detail: 'Try again later, or record manually. Your message is still in the box.' };
    case 'unreadable':
      return { title: "Couldn't read the reply.", detail: 'The AI sent an answer that could not be used. Try a shorter sentence. Nothing was saved.' };
    case 'timeout':
      return { title: 'Took too long.', detail: 'Nothing changed. Try again, or record manually. Your message is still in the box.' };
    case 'too_long':
      return { title: 'Message too long.', detail: 'At most 500 characters. Shorten it first. Nothing changed.' };
    case 'empty':
      return { title: 'The message is empty.', detail: 'Type the transaction first.' };
    case 'busy':
      return { title: 'The last message is still being processed.', detail: 'Wait a moment. Nothing changed.' };
    default:
      return { title: "Couldn't process that.", detail: 'Nothing changed.' };
  }
}

export function aiMsgErrorManualAction(): string {
  return 'Record manually';
}

export function aiMsgErrorSettingsAction(): string {
  return 'Open AI settings';
}

export function aiMsgSaved(kind: 'income' | 'expense' | 'transfer', accountName: string, balanceFormatted: string, toAccountName?: string, toBalanceFormatted?: string): string {
  if (kind === 'transfer' && toAccountName && toBalanceFormatted) {
    return `Transfer saved. ${accountName} is now ${balanceFormatted}, ${toAccountName} ${toBalanceFormatted}.`;
  }
  const label = kind === 'income' ? 'Income' : kind === 'transfer' ? 'Transfer' : 'Expense';
  return `${label} saved. ${accountName} is now ${balanceFormatted}.`;
}

export function aiMsgSavedMany(count: number): string {
  return `${count} transactions saved.`;
}

export function aiMsgNotReady(): string {
  return 'Some drafts are not ready to save. Complete them first. Nothing was saved.';
}

// ---------------------------------------------------------------- AI chat: screens (AI-2)
// Setup (K1), chat (K2), states (K3) and edit one by one (K4). The sentences the assistant
// "says" are in the aiMsg* block above; these are the screens' own labels.
export function aiBackLabel(): string {
  return 'Back';
}

export function aiCloseLabel(): string {
  return 'Close';
}

export function aiUndoLabel(): string {
  return 'Undo';
}

export function aiRetryLabel(): string {
  return 'Try again';
}

export function aiSetupRejectedHelpLabel(): string {
  return 'Key rejected?';
}

export function aiSetupRejectedHelp(): string {
  return 'Create a new key in Google AI Studio, copy it whole without spaces, then paste it here. Make sure the key is active and its quota is not used up.';
}

export function aiSetupGetKeyLink(): string {
  return "Don't have a key? Create one in Google AI Studio";
}

export function aiSetupGetKeyLinkLabel(): string {
  return 'Open Google AI Studio in the browser to create an API key';
}

export function aiSetupShowKeyLabel(): string {
  return 'Show key';
}

export function aiSetupHideKeyLabel(): string {
  return 'Hide key';
}

export function aiSetupTesting(): string {
  return 'Testing key…';
}

export function aiSetupKeySavedTitle(): string {
  return 'Key saved';
}

export function aiSetupKeySavedHint(): string {
  return 'The key is only on this phone. To replace it, paste a new key below.';
}

export function aiSetupReplaceKeyLabel(): string {
  return 'REPLACE KEY';
}

export function aiSettingsSwitchLabel(): string {
  return 'Record by chat (AI)';
}

export function aiSettingsSwitchNeedsKeyHint(): string {
  return 'Save and test a key first.';
}

export function aiSettingsKeyRowLabel(): string {
  return 'Gemini API key';
}

export function aiSettingsKeyRowValue(hasKey: boolean): string {
  return hasKey ? 'Saved' : 'None';
}

export function aiDeleteKeyLabel(): string {
  return 'Delete key';
}

export function aiDeleteKeyTitle(): string {
  return 'Delete the key?';
}

export function aiDeleteKeyMessage(): string {
  return 'The key is removed from this phone and Record by chat is turned off. Transactions you already saved do not change.';
}

export function aiDeleteKeyConfirm(): string {
  return 'Delete';
}

export function aiKeyDeletedToast(): string {
  return 'Key deleted.';
}

export function aiChatHeaderHint(): string {
  return 'Drafts only';
}

export function aiChatManualButton(): string {
  return 'Record manually';
}

export function aiChatSettingsLabel(): string {
  return 'AI settings';
}

export function aiChatOpening(name: string): string {
  const greeting = name.trim() ? `Hi ${name.trim()}!` : 'Hi!';
  return `${greeting} Type your transactions the way you'd say them, for example “coffee 25k with GoPay”. I'll prepare the draft, you tap Save.`;
}

export function aiChatSuggestions(): string[] {
  return ['Gas 40k', 'Transfer 500k BCA to Jago', 'Lunch 48k cash, parking 5k'];
}

export function aiChatSendLabel(): string {
  return 'Send';
}

export function aiChatCounter(count: number, max: number): string {
  return `${count}/${max}`;
}

export function aiChatProcessing(): string {
  return 'Preparing the draft…';
}

export function aiChatCancelRequest(): string {
  return 'Cancel';
}

export function aiChatYouLabel(text: string): string {
  return `You: ${text}`;
}

export function aiChatAssistantLabel(text: string): string {
  return `MONO: ${text}`;
}

export function aiChatMascotLabel(): string {
  return 'MONO mascot';
}

export function aiDraftKindWord(kind: 'income' | 'expense' | 'transfer'): string {
  return kind === 'income' ? 'income' : kind === 'transfer' ? 'transfer' : 'expense';
}

export function aiDraftTag(kind: 'income' | 'expense' | 'transfer'): string {
  return `DRAFT · ${aiDraftKindWord(kind).toUpperCase()}`;
}

export function aiDraftUnsaved(): string {
  return 'Not saved yet';
}

export function aiDraftSavedBadge(): string {
  return 'Saved';
}

export function aiDraftCategoryRow(): string {
  return 'Category';
}

export function aiDraftAccountRow(): string {
  return 'Account';
}

export function aiDraftFromRow(): string {
  return 'From';
}

export function aiDraftToRow(): string {
  return 'To';
}

export function aiDraftDateRow(): string {
  return 'Date';
}

export function aiDraftBalanceAfterRow(accountName: string): string {
  return `${accountName} balance after`;
}

export function aiDraftUntitled(kind: 'income' | 'expense' | 'transfer'): string {
  return kind === 'income' ? 'Income' : kind === 'transfer' ? 'Transfer' : 'Expense';
}

export function aiDraftNotSet(): string {
  return 'Not chosen';
}

export function aiDraftsHeading(count: number): string {
  return `${count} DRAFTS`;
}

export function aiDraftsTotalRow(): string {
  return 'Total';
}

export function aiDraftsSaveN(count: number): string {
  return `Save ${count} transactions`;
}

export function aiDraftsEditEach(): string {
  return 'Edit one by one';
}

export function aiDraftLockedNeeds(): string {
  return 'Incomplete';
}

export function aiDraftLockedCheckAmount(): string {
  return 'Check the amount';
}

export function aiDraftLockedBlocked(): string {
  return "Can't be saved";
}

export function aiDraftCheckboxLabel(title: string, checked: boolean, locked: string | null): string {
  if (locked) return `${title}, ${locked}`;
  return `${title}, ${checked ? 'selected' : 'not selected'}`;
}

export function aiDraftSavingLabel(): string {
  return 'Saving…';
}

export function aiDraftA11y(kind: 'income' | 'expense' | 'transfer', title: string, amountSpoken: string, details: string[], saved: boolean): string {
  const state = saved ? 'saved' : 'not saved yet';
  return [`${aiDraftKindWord(kind)} draft`, title, amountSpoken, ...details, state].join(', ');
}

export function aiDraftsA11y(count: number, totalSpoken: string): string {
  return `${count} transaction drafts, total ${totalSpoken}, not saved yet`;
}

export function aiDraftAmountSpoken(kind: 'income' | 'expense' | 'transfer', formatted: string): string {
  return kind === 'expense' ? `minus ${formatted}` : kind === 'income' ? `plus ${formatted}` : formatted;
}

export function aiEditTitle(): string {
  return 'Edit draft';
}

export function aiEditProgress(index: number, total: number): string {
  return `${index} of ${total}`;
}

export function aiEditFromMessage(): string {
  return 'From your message';
}

export function aiEditSaveContinue(): string {
  return 'Save and continue';
}

export function aiEditSkip(): string {
  return 'Skip';
}

export function aiEditDiscardTitle(): string {
  return 'Discard changes?';
}

export function aiEditDiscardMessage(): string {
  return "Drafts you haven't saved will be lost. Ones you already saved stay saved.";
}

export function aiEditDiscardConfirm(): string {
  return 'Discard';
}

export function aiEditKeepEditing(): string {
  return 'Keep editing';
}

export function aiEditNothingToEdit(): string {
  return 'There are no drafts to edit.';
}

export function aiLoadErrorMessage(): string {
  return "Couldn't read your data. Nothing changed.";
}

export function aiUndoFailed(): string {
  return "Couldn't undo that. Nothing changed.";
}

// ---------------------------------------------------------------- More (pushed from the Overview avatar)
export function moreScreenTitle(): string {
  return 'More';
}

export function moreBackText(): string {
  return 'Overview';
}

export function moreBackLabel(): string {
  return 'Back to Overview';
}

export function moreGroupMoney(): string {
  return 'MONEY';
}

export function moreGroupData(): string {
  return 'DATA AND APP';
}

export function moreGoalsTitle(): string {
  return 'Financial goals';
}

export function moreGoalsSub(): string {
  return 'Targets measured from real balances';
}

export function moreRecurringTitle(): string {
  return 'Fixed expenses';
}

export function moreRecurringSub(dueCount: number): string {
  const base = 'Gym, internet, subscriptions';
  return dueCount > 0 ? `${base} · ${dueCount} due` : base;
}

export function moreReportsTitle(): string {
  return 'Reports';
}

export function moreReportsSub(): string {
  return 'Cash flow, spending, net worth, CSV export';
}

// ---------------------------------------------------------------- Reports (H)
export function reportsBackLabel(): string {
  return 'Back to More';
}

export function reportsRangeMonth(): string {
  return 'Month';
}

export function reportsRange3Months(): string {
  return '3 months';
}

export function reportsRange6Months(): string {
  return '6 months';
}

export function reportsRangeYear(): string {
  return 'Year';
}

export function reportsPreviousPeriodLabel(): string {
  return 'Previous period';
}

export function reportsNextPeriodLabel(): string {
  return 'Next period';
}

export function reportsFlowCaption(rangeText: string): string {
  return `${rangeText} · transfers excluded`;
}

export function reportsNetCashFlowLabel(): string {
  return 'Net cash flow';
}

export function reportsSavingsRateLabel(): string {
  return 'Savings rate';
}

export function reportsSixMonthTrendTitle(): string {
  return 'Six-month trend';
}

export function reportsTrendCaption(): string {
  return 'Rp million. Bars are drawn from the exact values in the table.';
}

export function reportsTrendPartialNote(monthNameText: string, cutoffText: string): string {
  return `* ${monthNameText} to ${cutoffText}. Values rounded to Rp100.000.`;
}

export function reportsRoundedNote(): string {
  return 'Values rounded to Rp100.000.';
}

export function reportsColumnMonth(): string {
  return 'MONTH';
}

export function reportsColumnIncome(): string {
  return 'INCOME';
}

export function reportsColumnExpenses(): string {
  return 'EXPENSES';
}

export function reportsColumnNet(): string {
  return 'NET';
}

export function reportsColumnValue(): string {
  return 'VALUE';
}

export function reportsColumnChange(): string {
  return 'CHANGE';
}

export function reportsColumnCategory(): string {
  return 'CATEGORY';
}

export function reportsColumnAmount(): string {
  return 'AMOUNT';
}

export function reportsColumnShare(): string {
  return 'SHARE';
}

export function reportsSpendingByCategoryTitle(): string {
  return 'Spending by category';
}

export function reportsCategoryCaption(rangeText: string, totalFormatted: string): string {
  return `${rangeText} · total ${totalFormatted}`;
}

export function reportsSharesRoundingNote(): string {
  return 'Shares are rounded and may not add to exactly 100%.';
}

export function reportsNoSpendingMessage(): string {
  return 'No spending in this period.';
}

export function reportsNetWorthTitle(): string {
  return 'Net worth';
}

export function reportsNetWorthCaption(): string {
  return 'Month-end, Rp million · all accounts added together';
}

export function reportsFirstRecordLabel(): string {
  return 'first record';
}

export function reportsTodayWord(): string {
  return 'today';
}

export function reportsNetWorthUp(amountFormatted: string): string {
  return `up ${amountFormatted}`;
}

export function reportsNetWorthDown(amountFormatted: string): string {
  return `down ${amountFormatted}`;
}

export function reportsNetWorthFlat(): string {
  return 'unchanged';
}

export function reportsNetWorthExactNote(
  whenText: string,
  changeText: string,
  valueFormatted: string,
  pctFormatted: string,
  previousMonthText: string,
): string {
  return `Exact ${whenText}: ${valueFormatted}, ${changeText} (${pctFormatted}) from the ${previousMonthText} month-end. Changes use exact values, so they can differ from the rounded columns by 0,1. Transfers do not change net worth.`;
}

export function reportsNetWorthExactFirstNote(whenText: string, valueFormatted: string): string {
  return `Exact ${whenText}: ${valueFormatted}. Changes use exact values, so they can differ from the rounded columns by 0,1. Transfers do not change net worth.`;
}

export function reportsExportTitle(): string {
  return 'Export CSV';
}

export function reportsExportCaption(): string {
  return 'Saved to this device. Nothing is uploaded.';
}

export function reportsExportTransactionsLabel(): string {
  return 'Transactions';
}

export function reportsExportTransactionsSub(): string {
  return 'Selected period, all accounts';
}

export function reportsExportBalancesLabel(): string {
  return 'Account balances';
}

export function reportsExportBalancesSub(): string {
  return 'Month-end, per account';
}

export function reportsCsvButtonLabel(): string {
  return 'CSV';
}

export function reportsExportTransactionsAccessibility(): string {
  return 'Export transactions as CSV';
}

export function reportsExportBalancesAccessibility(): string {
  return 'Export account balances as CSV';
}

export function reportsCsvShareTitle(): string {
  return 'Share CSV';
}

export function reportsCsvReadyToast(): string {
  return 'CSV ready to share.';
}

export function reportsCsvFailedToast(): string {
  return "Couldn't export the file.";
}

export function reportsFooterNote(): string {
  return 'All figures on this screen are computed from your recorded transactions.';
}

export function reportsEmptyTitle(): string {
  return 'Not enough data for a report';
}

export function reportsEmptyBody(): string {
  return 'Keep recording for one full month, then come back.';
}

export function moreCategoriesTitle(): string {
  return 'Categories';
}

export function moreCategoriesSub(): string {
  return 'Income and expense categories';
}

export function moreBackupRestoreTitle(): string {
  return 'Backup and restore';
}

export function moreBackupRestoreSub(): string {
  return 'Export or restore a JSON backup, export CSV';
}

export function moreSettingsTitle(): string {
  return 'Settings';
}

export function moreSettingsSub(): string {
  return 'Currency, privacy, format, about';
}

export function moreFooterLine(version: string | null): string {
  const parts = [version ? `Version ${version}` : null, 'Works offline', 'No account, no sync'];
  return parts.filter(Boolean).join(' · ');
}

export function moreRowLabel(title: string, sub: string): string {
  return `${title}, ${sub}`;
}

export function moreComingSoon(): string {
  return 'This screen is not built yet.';
}

export function moreLogoLabel(): string {
  return 'MONO Finance';
}

// ---------------------------------------------------------------- Database
export function dbOpenFailedMessage(): string {
  return 'The database could not be opened.';
}

export function dbRetryLabel(): string {
  return 'Try again';
}

// ---------------------------------------------------------------- Language
export function moreGroupLanguage(): string {
  return 'LANGUAGE';
}

export function languageEnglishLabel(): string {
  return 'English';
}

export function languageIndonesianLabel(): string {
  return 'Bahasa Indonesia';
}

export function languageSelectorLabel(): string {
  return 'Language';
}

// ---------------------------------------------------------------- Goals (synced from id.ts)
// Goals list screen & edit form (DESIGN.md "G. Goals").
export function goalNeededPaceLabel(amountFormatted: string): string {
  return `Needed pace, estimate`;
}

export function goalNoTargetDate(): string { return 'No target date'; }
export function goalBackLabel(): string { return 'Back to More'; }
export function goalBackText(): string { return 'More'; }
export function goalPastDueLabel(): string { return 'Target date has passed'; }
export function goalTargetAccessibilityLabel(name: string, current: string, target: string, progress: string): string {
  return `${name}, ${current} of ${target}, ${progress} achieved, tap to edit`;
}

export function goalNeededPaceValue(amountFormatted: string): string {
  return `${amountFormatted} / month`;
}

export function goalAccountLinkedLabel(accountName: string): string {
  return `Linked account: ${accountName}`;
}

export function goalNotLinkedLabel(): string {
  return 'Not linked to an account yet';
}

export function goalCalculatedLabel(): string {
  return 'Calculated: all accounts added together';
}

export function goalsEmptyTitle(): string {
  return 'No goals yet';
}

export function goalsEmptyBody(): string {
  return 'Add a goal to track your progress toward a target.';
}

export function addGoalLabel(): string {
  return 'Add goal';
}

export function goalsFooterNote(): string {
  return 'Progress is never typed in. It is computed from the accounts a goal is linked to, so it matches your records.';
}

// Goal edit form.
export function newGoalTitle(): string {
  return 'New goal';
}

export function editGoalTitle(): string {
  return 'Edit goal';
}

export function goalNameLabel(): string {
  return 'NAME';
}

export function goalNamePlaceholder(): string {
  return 'e.g. Emergency fund';
}

export function goalProgressSourceLabel(): string {
  return 'PROGRESS IS CALCULATED FROM';
}

export function goalModeOneAccountLabel(): string {
  return 'One account';
}

export function goalModeOneAccountSub(): string {
  return 'Balance of a linked account';
}

export function goalModeTotalAssetsLabel(): string {
  return 'Total assets';
}

export function goalModeTotalAssetsSub(): string {
  return 'All accounts added together';
}

export function goalLinkedAccountLabel(): string {
  return 'LINKED ACCOUNT';
}

export function goalCurrentBalanceNote(amountFormatted: string): string {
  return `Current balance ${amountFormatted} — read from your records, not typed in.`;
}

export function goalTargetAmountLabel(): string {
  return 'TARGET AMOUNT';
}

export function goalTargetDateLabel2(): string {
  return 'TARGET DATE, OPTIONAL';
}

export function goalPreviewLabel(): string {
  return 'PREVIEW FROM STORED RECORDS';
}

export function goalPreviewSavedSoFar(): string {
  return 'Saved so far';
}

export function goalPreviewRemaining(): string {
  return 'Remaining';
}

export function goalPreviewMonthsLeft(monthsLeft: number, dateFormatted: string): string {
  return `Months left, to ${dateFormatted}`;
}

export function goalPreviewMonthsLeftValue(monthsLeft: number): string {
  return `${monthsLeft}`;
}

export function goalPreviewNeededPace(): string {
  return 'Needed pace, estimate';
}

export function goalDeleteNote(): string {
  return 'Deleting a goal never changes accounts or transactions.';
}

export function goalDeleteLabel(): string { return 'Delete goal'; }
export function goalDeleteConfirmTitle(name: string): string { return `Delete ${name}?`; }
export function goalDeleteConfirmBody(): string { return 'Accounts and transactions do not change.'; }
export function goalDeletedToast(): string { return 'Goal deleted.'; }
export function goalAchievedPreview(): string { return 'This goal is already achieved with the current balance.'; }
export function goalChooseDate(): string { return 'Choose date'; }
export function goalMonthlyValue(amountFormatted: string): string { return `${amountFormatted} / month`; }

export function saveGoalLabel(): string {
  return 'Save goal';
}

export function goalLinkAccountPickerTitle(): string {
  return 'Link an account';
}

export function goalNameTooLong(): string {
  return 'Name must be 40 characters or fewer.';
}

export function goalNameRequired(): string {
  return 'Name is required.';
}

export function goalAmountRequired(): string {
  return 'Target amount must be greater than zero.';
}

export function goalAccountRequired(): string {
  return 'Choose an account to link.';
}

export function goalLinkCTA(): string {
  return 'Link an account or log contributions to start tracking.';
}

// ---- Receipt scan (/tx/scan, /tx/scan/review): the camera, its error states and the review ----
export function receiptFrameHint(): string {
  return 'Fit the whole receipt inside the frame. Make sure the text is readable and not blurry.';
}

export function receiptCloseLabel(): string {
  return 'Close';
}

export function receiptFlashLabel(on: boolean): string {
  return on ? 'Turn flash off' : 'Turn flash on';
}

export function receiptGalleryLabel(): string {
  return 'Choose from gallery';
}

export function receiptShutterLabel(): string {
  return 'Take photo';
}

export function receiptManualLabel(): string {
  return 'Enter manually';
}

export function receiptReadingLabel(): string {
  return 'Reading the receipt…';
}

export function receiptPermissionTitle(): string {
  return 'Camera access is off';
}

export function receiptPermissionBody(): string {
  return 'Allow the camera so MONO can photograph a receipt. The picture is read on your phone, not saved and not sent anywhere. You can also choose a photo from your gallery.';
}

export function receiptOpenSettingsLabel(): string {
  return 'Open settings';
}

export function receiptAllowCameraLabel(): string {
  return 'Allow camera';
}

export function receiptUnreadableMessage(): string {
  return 'The receipt could not be read. Try another photo or enter it manually.';
}

export function receiptForeignMessage(): string {
  return 'Receipts in a foreign currency cannot be read here yet. Enter it manually.';
}

export function receiptRetakeLabel(): string {
  return 'Retake photo';
}

export function receiptReviewTitle(): string {
  return 'Scan result';
}

export function receiptBackLabel(): string {
  return 'Back';
}

export function receiptOnDeviceTitle(): string {
  return 'Read on your phone';
}

export function receiptOnDeviceNote(): string {
  return 'The picture is not saved and not sent. Check it before saving.';
}

export function receiptDraftTag(): string {
  return 'DRAFT · EXPENSE';
}

export function receiptNotSavedLabel(): string {
  return 'Not saved yet';
}

export function receiptDateLine(dateText: string, fromReceipt: boolean): string {
  return fromReceipt ? `${dateText} · from the receipt` : `${dateText} · today`;
}

export function receiptShopLabel(): string {
  return 'Shop';
}

export function receiptTotalPick(): string {
  return 'Total, pick the right one';
}

export function receiptTotalTypeOwn(): string {
  return 'Type it';
}

export function receiptTotalOwnLabel(): string {
  return 'Total (Rp)';
}

export function receiptCategoryLabel(): string {
  return 'Category';
}

export function receiptChooseCategory(): string {
  return 'Choose a category';
}

export function receiptAccountLabel(): string {
  return 'Account';
}

export function receiptDateLabel(): string {
  return 'Date';
}

export function receiptBalanceAfter(amountText: string): string {
  return `Balance after ${amountText}`;
}

export function receiptSimilarNotice(dateText: string, amountText: string, name: string): string {
  return `Looks like the transaction on ${dateText}: ${amountText}${name ? `, ${name}` : ''}. You can still save it.`;
}

export function receiptCancelLabel(): string {
  return 'Cancel';
}

export function receiptSaveLabel(): string {
  return 'Save expense';
}

export function receiptSavingLabel(): string {
  return 'Saving…';
}

export function receiptNothingToReview(): string {
  return 'There is no scan result to review.';
}

export function receiptScanAgainLabel(): string {
  return 'Scan again';
}

export function receiptLoadError(): string {
  return 'Your accounts and categories could not be loaded.';
}

// ---- Receipt scan: "Rapikan dengan AI" and its consent dialog ----
export function receiptAiButton(): string {
  return 'Tidy up with AI';
}

export function receiptAiBusy(): string {
  return 'Tidying up…';
}

export function receiptAiNote(): string {
  return 'Only the recognized text is sent to Gemini, not the picture.';
}

export function receiptAiAdjusted(): string {
  return 'Adjusted by AI';
}

export function receiptAiNothingChanged(): string {
  return 'The AI found nothing to tidy up.';
}

export function receiptCategoryByAi(name: string): string {
  return `${name} ✓`;
}

export function receiptConsentTitle(): string {
  return 'Send the receipt text to Google?';
}

export function receiptConsentLead(): string {
  return 'Sent with your own Gemini key: ';
}

export function receiptConsentStrong(): string {
  return 'the recognized text';
}

export function receiptConsentRest(): string {
  return ' (shop name and items), account and category names, and today\'s date.\n\nNot sent: the receipt picture, balances, transaction history. You will be asked every time.';
}

export function receiptConsentCancel(): string {
  return 'Don\'t send';
}

export function receiptConsentConfirm(): string {
  return 'Send';
}

// ---- Automatic import from notifications: Settings entry, Import-Setup, Import-Settings, Import-Permission, dev sampler ----
export function settingsAssistantGroup(): string {
  return 'Assistant';
}

export function importAutoTitle(): string {
  return 'Automatic import';
}

export function importAutoRowHint(): string {
  return 'Prepare transactions from bank and e-wallet notifications';
}

export function importAutoRowValue(count: number): string {
  return count === 0 ? 'Off' : `${count} ${count === 1 ? 'app' : 'apps'} on`;
}

export function importIntro(): string {
  return 'Cut down on typing. MONO can prepare transactions from your bank or e-wallet notifications. You review them first; nothing is saved until you tap Save.';
}

export function importNotifTitle(): string {
  return 'Android notifications';
}

export function importPillOff(): string {
  return 'Not on yet';
}

export function importPillOn(): string {
  return 'On';
}

export function importNotifDesc(): string {
  return 'Reads notifications from the bank and e-wallet apps you choose. Processed on your phone, with no internet.';
}

export function importEnableAccess(): string {
  return 'Turn on notification access';
}

export function importReadsHeader(): string {
  return 'What MONO reads';
}

export function importReads1(): string {
  return 'Only notifications from the apps you choose.';
}

export function importReads2(): string {
  return 'Amount, type, time, merchant, and the bank or e-wallet name.';
}

export function importNotReadHeader(): string {
  return 'What is not read or kept';
}

export function importNotRead1(): string {
  return 'Other notifications, from apps you did not choose.';
}

export function importNotRead2(): string {
  return 'The full message text. Only what was read from it is kept.';
}

export function importNotRead3(): string {
  return 'Passwords or PINs. MONO never asks for them.';
}

export function importOptionalNote(): string {
  return 'Optional and off by default. You can turn it off any time; transactions you already saved stay.';
}

export function importPendingLink(count: number): string {
  return count === 0 ? 'No transactions waiting for review' : `${count} ${count === 1 ? 'transaction' : 'transactions'} waiting for review`;
}

export function importPendingSub(): string {
  return 'Nothing is saved yet';
}

export function importAccessRow(): string {
  return 'Notification access';
}

export function importLastRead(dateTime: string): string {
  return `Last read ${dateTime}`;
}

export function importNeverRead(): string {
  return 'No notification read yet';
}

export function importAccessOn(): string {
  return 'On';
}

export function importAccessOff(): string {
  return 'Off';
}

export function importFullGroup(): string {
  return 'Fully supported';
}

export function importFullEmpty(): string {
  return 'None yet. An app is listed here once it has its own reader, tested with real texts.';
}

export function importDetectedGroup(): string {
  return 'Detected apps';
}

export function importDetectedHelp(): string {
  return 'Read with the general reader. You always need to check the result.';
}

export function importDetectedEmpty(): string {
  return 'No apps detected yet. Once your bank or e-wallet app sends a notification, its name shows up here.';
}

export function importAppToAccount(name: string): string {
  return `To account ${name}`;
}

export function importAppUnmapped(): string {
  return 'Not linked to an account yet';
}

export function importAppSwitchLabel(appName: string, on: boolean): string {
  return `${appName}, ${on ? 'on' : 'off'}`;
}

export function importOnlyEnabledNote(): string {
  return 'Only the apps switched on above are read. Each app is linked to one MONO account.';
}

export function importProblemsHeader(): string {
  return 'If something is wrong';
}

export function importProblemAccessOffTitle(): string {
  return 'Notification access is off.';
}

export function importProblemAccessOffBody(): string {
  return 'MONO cannot read new notifications.';
}

export function importOpenGuide(): string {
  return 'Open the permission guide';
}

export function importProblemStoppedTitle(): string {
  return 'MONO stopped reading.';
}

export function importProblemStoppedBody(): string {
  return 'Android stopped the MONO notification service.';
}

export function importRestartService(): string {
  return 'Restart it';
}

export function importBatteryNote(): string {
  return 'Some phones stop MONO in the background to save battery. Set MONO to "Unrestricted" in the battery settings so notifications are not missed.';
}

export function importOpenBattery(): string {
  return 'Open battery settings';
}

export function importNativeMissing(): string {
  return 'The notification reader is not in this build. Reinstall the app from the latest build.';
}

export function importAppError(code: string): string {
  return code === 'needs_account' ? 'Choose the MONO account first. Without an account the app stays off.' : code === 'account_missing' ? 'That account was not found or is archived.' : code === 'account_not_rupiah' ? 'Import only goes to a rupiah account, not a Valas account.' : code === 'unknown_app' ? 'This app has not been detected yet.' : 'Could not change the setting. Nothing changed.';
}

export function importGuideTitle(): string {
  return 'Turn on notification access';
}

export function importGuideSubtitle(): string {
  return 'One extra step on Android 13 and up';
}

export function importGuideLead(): string {
  return 'MONO only reads notifications from the bank and e-wallet apps you choose. Because MONO is installed outside the Play Store, Android 13 and up asks for one extra step:';
}

export function importGuideStepTitle(step: number): string {
  return ['Open the MONO app info', 'Tap the three dots at the top right', 'Open Notification access', 'Turn MONO on'][step - 1] ?? '';
}

export function importGuideStepSub(step: number): string {
  return ['Long-press the MONO icon, then choose App info.', 'Choose "Allow restricted settings".', 'In Android settings: Notifications, Device notification access.', 'Accept the Android warning. Come back to MONO afterwards.'][step - 1] ?? '';
}

export function importGuideNote(): string {
  return 'You can take this permission back any time. MONO does not read notifications from apps you did not choose.';
}

export function importGuideOpen(): string {
  return 'Open Android settings';
}

export function importGuideLater(): string {
  return 'Not now';
}

export function importGuideDirect(): string {
  return 'Go straight to Notification access';
}

export function importSamplerTitle(): string {
  return 'Notification sampler';
}

export function importSamplerHint(): string {
  return 'Memory only. Shows the raw text of notifications from the apps you switched on, so you can copy them as real samples. Nothing is written to the database.';
}

export function importSamplerEmpty(): string {
  return 'No notifications yet. Switch an app on in Automatic import, then trigger one.';
}

export function importSamplerCopy(): string {
  return 'Copy';
}

export function importSamplerCopied(): string {
  return 'Copied';
}

export function importSamplerClear(): string {
  return 'Clear';
}

export function importSamplerSystemLabel(): string {
  return 'Allow system apps (dev only)';
}

export function importSamplerSystemHint(): string {
  return 'For the emulator: notifications from adb come from a system app. Turn this on, trigger one, switch the app on in Automatic import, then trigger again.';
}

// ---- Backup status strip on More, and the "Buat cadangan" flow ----
export function backupStripTitle(): string {
  return 'Stored only on this device';
}

export function backupNoneLine(): string {
  return 'No backup yet';
}

export function backupLastLine(unit: string, n: number): string {
  return `Last backup ${unit === 'today' ? 'today' : unit === 'yesterday' ? 'yesterday' : unit === 'days' ? `${n} days ago` : unit === 'weeks' ? `${n} ${n === 1 ? 'week' : 'weeks'} ago` : unit === 'months' ? `${n} ${n === 1 ? 'month' : 'months'} ago` : `${n} ${n === 1 ? 'year' : 'years'} ago`}`;
}

export function backupChangedLine(count: number): string {
  return `${count} ${count === 1 ? 'transaction' : 'transactions'} changed since then`;
}

export function backupStripLabel(title: string, line: string, changed: string): string {
  return `${title}. ${line}.${changed ? ` ${changed}.` : ''} Tap to open backups.`;
}

export function backupNowLabel(): string {
  return 'Back up now';
}

export function backupSavedToast(): string {
  return 'Backup saved.';
}

export function backupFailedToast(): string {
  return 'The backup could not be made. Nothing changed.';
}

export function backupShareTitle(): string {
  return 'Save the MONO backup';
}
// ---- Backup screen (I1, I2, I3) ----
export function backupScreenTitle(): string { return 'Backup & restore'; }

export function backupBannerTitle(): string { return 'Your data lives only on this device'; }
export function backupBannerText(): string { return 'No account, no cloud. If the phone is lost, so is the data, unless you keep a backup file.'; }

export function backupLastCardTitle(): string { return 'Last backup'; }
export function backupSavedLabel(): string { return 'Saved'; }
export function backupFileLabel(): string { return 'File'; }
export function backupSizeLabel(): string { return 'Size'; }
export function backupChangesLabel(): string { return 'Changes since'; }
export function backupChangesCount(n: number): string { return n === 1 ? '1 transaction' : `${n} transactions`; }
export function backupNever(): string { return 'Never'; }

export function backupLastFull(dateTime: string, fileName: string, sizeKb: string, changed: number): string { const c = changed === 1 ? '1 transaction' : `${changed} transactions`; return `${dateTime} · ${fileName} · ${sizeKb} KB · ${c} changed`; }

export function backupNeverDone(): string { return 'No backup yet'; }

export function backupCreateNow(): string { return 'Create backup now'; }

export function backupCreating(): string { return 'Creating backup…'; }
export function backupCreateHelp(): string { return 'Creates one JSON file and saves it in a folder you choose, such as Downloads. Want it in Drive or Gmail? Use Share.'; }
export function backupShareNow(): string { return 'Share'; }
export function backupSavedToFolderToast(): string { return 'Backup saved in the folder you chose.'; }

export function backupContentsTitle(): string { return 'What a backup contains'; }
export function backupAccountsLabel(): string { return 'Accounts'; }
export function backupTransactionsLabel(): string { return 'Transactions, incl. transfers'; }
export function backupBudgetsGoalsCatsLabel(): string { return 'Budgets · goals · categories'; }
export function backupFixedExpensesLabel(): string { return 'Fixed expenses'; }
export function backupSettingsLabel(): string { return 'Settings'; }
export function backupSettingsIncluded(): string { return 'Included'; }
export function backupFormatNote(v: number): string { return `Format: MONO backup, schema version ${v}. Not encrypted, so keep the file somewhere private.`; }

export function backupContentsAccounts(n: number): string { return `${n} ${n === 1 ? 'account' : 'accounts'}`; }

export function backupContentsTransactions(n: number): string { return `${n} ${n === 1 ? 'transaction' : 'transactions'}`; }

export function backupContentsBudgets(n: number): string { return `${n} ${n === 1 ? 'budget' : 'budgets'}`; }

export function backupContentsGoals(n: number): string { return `${n} ${n === 1 ? 'goal' : 'goals'}`; }

export function backupContentsCategories(n: number): string { return `${n} ${n === 1 ? 'category' : 'categories'}`; }

export function backupContentsRecurring(n: number): string { return `${n} fixed ${n === 1 ? 'expense' : 'expenses'}`; }

export function backupContentsSettings(): string { return 'Settings'; }

export function backupContentsFormat(): string { return 'JSON, not encrypted'; }

export function backupRestoreTitle(): string { return 'Restore from a backup'; }
export function backupRestoreSubtitle(): string { return 'You will see what the file contains and what will be replaced before anything changes.'; }

export function backupChooseFile(): string { return 'Choose backup file'; }
export function backupSeeInvalidLink(): string { return 'See what an invalid file looks like'; }

export function backupRecentTitle(): string { return 'Recent backups'; }

export function backupRecentEmpty(): string { return 'No backups on this device yet'; }
export function backupRecentCaption(): string { return 'History only lists files created here. Where you saved them is up to you.'; }
export function backupSampleNote(): string { return 'Sample data: every count and file name on this screen is a placeholder.'; }

export function backupRecentRow(fileName: string, dateTime: string, sizeKb: string): string { return `${fileName} · ${dateTime} · ${sizeKb} KB`; }

export function restoreConfirmTitle(): string { return 'Replace my data?'; }

export function restoreFileInfo(fileName: string, dateTime: string, sizeKb: string): string { return `${fileName} · ${dateTime} · ${sizeKb} KB`; }

export function restoreFileSchemaV(v: number): string { return `Schema v${v} · Passed all checks`; }

export function restoreCompareHeader(): string { return 'This device vs backup file'; }

export function restoreCompareAccounts(device: number, file: number): string { return `Accounts: ${device} → ${file}`; }

export function restoreCompareTransactions(device: number, file: number): string { return `Transactions: ${device} → ${file}`; }

export function restoreCompareBudgets(device: number, file: number): string { return `Budgets: ${device} → ${file}`; }

export function restoreCompareGoals(device: number, file: number): string { return `Goals: ${device} → ${file}`; }

export function restoreCompareCategories(device: number, file: number): string { return `Categories: ${device} → ${file}`; }

export function restoreCompareRecurring(device: number, file: number): string { return `Fixed expenses: ${device} → ${file}`; }

export function restoreWarning(changedAfter: number, dateTime: string): string { if (changedAfter <= 0) return 'All your current data will be replaced with the backup file. This cannot be undone.'; const t = changedAfter === 1 ? '1 transaction' : `${changedAfter} transactions`; return `All your current data will be replaced. ${t} added after ${dateTime} will be lost.`; }

export function restoreSafetyBackupLabel(): string { return 'Save a safety backup first'; }

export function restoreConfirmTick(): string { return 'I understand my current data will be replaced.'; }

export function restoreReplaceButton(): string { return 'Replace my data'; }

export function restoreReplacing(): string { return 'Restoring…'; }

export function restoreSuccessToast(): string { return 'Data restored successfully.'; }

export function restoreFailedToast(): string { return 'Restore failed. Your data was not changed.'; }

export function restoreSafetyFailedToast(): string { return 'Could not save safety backup. Your data was not changed.'; }

export function restoreInvalidTitle(): string { return "This file can't be restored"; }

export function restoreInvalidLead(fileName: string): string { return `${fileName} could not be verified. Your data on this device was not changed.`; }

export function restoreCheckJson(): string { return 'Can be read as JSON'; }

export function restoreCheckMarker(): string { return 'Has the MONO backup marker'; }

export function restoreCheckVersion(fileV: number, supportedV: number): string { return `Schema version ${fileV} (this app reads up to v${supportedV})`; }

export function restoreCheckCounts(): string { return 'Row counts match'; }

export function restoreCheckChecksum(): string { return 'Checksum matches'; }

export function restoreCheckRefs(): string { return 'Internal references are consistent'; }

export function restoreChooseAnother(): string { return 'Choose another file'; }

export function restorePickError(): string { return 'Could not open the file. Try another file.'; }

export function currencyName(code: string): string {
  return CURRENCY_NAMES_EN[code] ?? code;
}

export function ratesTitle(): string {
  return 'Exchange rates';
}

export function ratesAutoTitle(): string {
  return 'Update automatically';
}

export function ratesAutoHelp(): string {
  return 'Once a day when MONO is open and online. On by default.';
}

export function ratesAutoSwitchLabel(on: boolean): string {
  return on ? 'Update automatically, on' : 'Update automatically, off';
}

export function ratesUpdateNow(): string {
  return 'Update rates now';
}

export function ratesUpdating(): string {
  return 'Updating rates…';
}

export function ratesLastUpdated(dateTime: string): string {
  return `Last updated ${dateTime}`;
}

export function ratesNeverUpdated(): string {
  return 'Never updated';
}

export function ratesInUseHeader(): string {
  return 'Rates in use';
}

export function ratesSourceApi(): string {
  return 'Exchange Rate API';
}

export function ratesSourceManual(): string {
  return 'Typed by you';
}

export function ratesRowSub(source: string, dateTime: string): string {
  return `${source} · ${dateTime}`;
}

export function ratesRowNoRate(): string {
  return 'No rate yet';
}

export function ratesRowSetRate(): string {
  return 'Set a rate';
}

export function ratesRowPer(rate: string, symbol: string): string {
  return `${rate} per ${symbol}1`;
}

export function ratesRowLabel(code: string, name: string, detail: string): string {
  return `${code}, ${name}, ${detail}. Tap to type your own rate.`;
}

export function ratesNoCurrencies(): string {
  return 'No currencies yet. Add a currency to the Valas account and its rate shows up here.';
}

export function ratesFailTitle(): string {
  return 'Couldn\'t update rates.';
}

export function ratesFailOffline(dateTime: string | null): string {
  return dateTime ? `No internet. MONO keeps using the ${dateTime} rates. Nothing changed or was lost.` : 'No internet. No rate is stored yet; type one yourself.';
}

export function ratesFailLimited(minutes: number): string {
  return `The rate service asked us to wait. Try again later; the button is back in ${minutes} minutes. Your stored rates did not change.`;
}

export function ratesFailInvalid(): string {
  return 'The rate service sent an answer we cannot use. MONO keeps the rates it has stored.';
}

export function ratesCooldown(minutes: number): string {
  return `Rates were just updated. Try again in ${minutes} minutes.`;
}

export function ratesNoPockets(): string {
  return 'No currency is held yet, so there is no rate to fetch.';
}

export function ratesUpdatedToast(): string {
  return 'Rates updated';
}

export function ratesHowHeader(): string {
  return 'How rates are used';
}

export function ratesHowBody(): string {
  return 'Account totals and net worth value each pocket at the rates above, marked ≈. Every transaction stores its rupiah value on the day it was recorded, so budgets and reports do not change when rates change.';
}

export function ratesPrivacy(): string {
  return 'Only one request with no content goes to the service. Your notes, balances and account names never go with it.';
}

export function ratesAttribution(): string {
  return 'Rates by Exchange Rate API';
}

export function ratesManualTitle(code: string): string {
  return `Your own ${code} rate`;
}

export function ratesManualSubtitle(name: string): string {
  return `${name}. Used until the next update.`;
}

export function ratesManualLabel(symbol: string): string {
  return `Rupiah per ${symbol}1`;
}

export function ratesManualInvalid(): string {
  return 'Enter a sensible rupiah rate, for example 16.250 or 16.250,5.';
}

export function ratesManualSave(): string {
  return 'Save rate';
}

export function ratesManualSaved(code: string): string {
  return `${code} rate saved`;
}

export function ratesCloseLabel(): string {
  return 'Close';
}

export function setRateFirst(code: string): string {
  return `There is no rate for ${code} yet. Set the rate first.`;
}

export function setRateButton(): string {
  return 'Set rate';
}

export function valasFormTitleNew(): string {
  return 'New Valas account';
}

export function valasFormTitleEdit(): string {
  return 'Edit Valas account';
}

export function valasTypeTile(): string {
  return 'Valas · foreign currency';
}

export function valasExistsHint(): string {
  return 'You already have a Valas account. Add the currency to that account.';
}

export function valasNameLabel(): string {
  return 'Account name';
}

export function valasNamePlaceholder(): string {
  return 'Valas';
}

export function valasCurrenciesLabel(): string {
  return 'Currencies';
}

export function valasCurrencyNone(): string {
  return 'No currency yet. Add at least one.';
}

export function valasOpeningLabel(code: string): string {
  return `${code} opening balance`;
}

export function valasRemoveCurrency(code: string): string {
  return `Remove ${code} from the list`;
}

export function valasAddCurrency(): string {
  return 'Add currency';
}

export function valasOpeningDateLabel(date: string): string {
  return `Opening balance as of ${date}`;
}

export function valasOpeningHelp(): string {
  return 'Each currency starts with its opening balance on this date. The Valas account itself has no opening balance.';
}

export function valasCreateButton(): string {
  return 'Create account';
}

export function valasSaveButton(): string {
  return 'Save';
}

export function valasSavingLabel(): string {
  return 'Saving…';
}

export function valasCreatedToast(name: string): string {
  return `${name} account created`;
}

export function valasSavedToast(): string {
  return 'Changes saved';
}

export function valasPocketArchivedToast(code: string): string {
  return `${code} pocket archived`;
}

export function valasPocketAddedToast(code: string): string {
  return `${code} pocket added`;
}

export function valasAmountInvalid(): string {
  return 'Enter the opening balance as a number, for example 250,00.';
}

export function valasPocketsNeedAmount(): string {
  return 'Check the opening balances that are marked.';
}

export function valasForexError(code: string): string {
  switch (code) {
    case 'name_invalid':
      return 'The account needs a name, 40 letters at most.';
    case 'no_pockets':
      return 'Add at least one currency.';
    case 'duplicate_currency':
      return 'That currency is already in the Valas account.';
    case 'unsupported_currency':
      return 'That currency is not supported yet.';
    case 'amount_invalid':
      return 'The opening balance is not valid.';
    case 'not_forex_account':
      return 'This is not the Valas account.';
    default:
      return 'Could not save. Nothing changed.';
  }
}

export function valasAddSheetTitle(): string {
  return 'Add currency';
}

export function valasAddSheetSubtitle(): string {
  return 'Pick the currency you want to hold.';
}

export function valasSearchPlaceholder(): string {
  return 'Search currencies';
}

export function valasAlreadyAdded(): string {
  return 'Already added';
}

export function valasSearchEmpty(): string {
  return 'No currency matches.';
}

export function valasNeedRateNote(): string {
  return 'A rate is needed to show the rupiah value. Update the rates on the Exchange rates screen, or type your own there.';
}

export function valasCurrencyRowLabel(code: string, name: string, added: boolean): string {
  return added ? `${code}, ${name}, already added` : `${code}, ${name}`;
}

export function valasDetailCaption(): string {
  return 'Multi-currency account · value today';
}

export function valasDetailApproxNote(dateTime: string): string {
  return `An estimate from the ${dateTime} rates.`;
}

export function valasDetailIncomplete(): string {
  return 'The rupiah value is incomplete: a currency has no rate yet.';
}

export function valasNoPocketsTotal(): string {
  return 'No currency yet';
}

export function valasPocketsHeader(): string {
  return 'Currency pockets';
}

export function valasPocketsEmpty(): string {
  return 'No currency pockets yet. Add one.';
}

export function valasPocketLabel(code: string, name: string, amount: string, detail: string): string {
  return `${code}, ${name}, ${amount}, ${detail}`;
}

export function valasPocketArchive(code: string): string {
  return `Archive ${code}`;
}

export function valasPocketArchiveBlocked(code: string): string {
  return `The ${code} pocket still holds money. Empty it before archiving.`;
}

export function valasButtonAdd(): string {
  return 'Add';
}

export function valasButtonExchange(): string {
  return 'Exchange';
}

export function valasActivityTitle(month: string): string {
  return `${month} activity`;
}

export function valasFilterAll(): string {
  return 'All';
}

export function valasActivityEmpty(): string {
  return 'No activity this month.';
}

export function valasActivityFilterEmpty(code: string): string {
  return `No ${code} activity this month.`;
}

export function valasRatesLink(dateTime: string | null): string {
  return dateTime ? `Exchange rates · ${dateTime}` : 'Exchange rates';
}

export function valasFrozenNote(): string {
  return 'Every transaction stores its rupiah value on the day it was recorded, so budgets and reports do not change when rates change.';
}

export function valasViewAll(): string {
  return 'View all transactions for this account';
}

export function valasActivityRowLabel(title: string, kind: string, date: string, amount: string, value: string): string {
  return `${title}, ${kind}, ${date}, ${amount}${value}`;
}

export function valasActivityValue(value: string): string {
  return `, worth ${value}`;
}

export function valasFieldError(code: string): string {
  switch (code) {
    case 'name_invalid':
      return 'The account needs a name, 40 letters at most.';
    case 'name_taken':
      return 'You already have an account with this name.';
    case 'no_pockets':
      return 'Add at least one currency.';
    case 'amount_invalid':
      return 'Enter the opening balance as a number, for example 250,00.';
    case 'future_date':
      return 'The date cannot be in the future.';
    default:
      return 'Check this field.';
  }
}

export function valasPocketBalanceLabel(code: string, amount: string): string {
  return `${code} balance is now ${amount}`;
}

export function valasPocketsEditHeader(): string {
  return 'Existing pockets';
}

export function valasArchiveHelp(): string {
  return 'A pocket can be archived only when its balance is exactly 0. An archived currency can be added again later.';
}

export function valasPocketFieldLabel(): string {
  return 'Currency';
}

export function valasPocketChipLabel(code: string, name: string, balance: string): string {
  return `${code}, ${name}, balance ${balance}`;
}

export function valasAmountTitle(code: string): string {
  return `Amount in ${code}`;
}

export function valasAmountToMoveTitle(code: string): string {
  return `Amount to move (${code})`;
}

export function valasAmountAccessibility(code: string): string {
  return `Amount in ${code}`;
}

export function valasLiveValue(value: string, ratePer: string): string {
  return `≈ ${value} · ${ratePer}`;
}

export function valasBalanceAfter(amount: string): string {
  return `Balance after: ${amount}`;
}

export function valasBudgetNote(category: string, value: string): string {
  return `Counted toward the ${category} budget as about ${value}, the value on the day it is recorded. It stays the same if rates change.`;
}

export function valasYouSend(): string {
  return 'You send';
}

export function valasYouReceive(): string {
  return 'You receive';
}

export function valasExchangeTitle(): string {
  return 'Exchange currency';
}

export function valasExchangeRateYours(): string {
  return 'Your rate';
}

export function valasExchangeRateLatest(): string {
  return 'Latest stored rate';
}

export function valasExchangeDifference(): string {
  return 'Difference';
}

export function valasExchangeNoLatest(): string {
  return 'There is no rate to compare with yet.';
}

export function valasExchangeNote(): string {
  return 'MONO keeps both amounts and works out the rate itself. Net worth only moves by that difference.';
}

export function valasCrossRate(from: string, perUnit: string, to: string): string {
  return `1 ${from} = ${perUnit} ${to}`;
}

export function valasDifferenceText(percent: string, amount: string): string {
  return `${percent} (${amount})`;
}

export function valasEnterBoth(): string {
  return 'Enter both amounts to see the rate.';
}

export function valasGoToRates(): string {
  return 'Set rate';
}

export function txValasFieldError(error: { code: string; currency?: string; balance?: number; shortfall?: number; type?: string }, moneyFormat: (n: number) => string): TxErrorMessage {
  const code = error.currency ?? '';
  switch (error.code) {
    case 'pocket_required':
      return { text: 'Choose the currency to use.' };
    case 'missing_fx_rate':
    case 'missing_rate':
      return { text: `There is no rate for ${code} yet. Set the rate first.`, linkText: 'Set the rate' };
    case 'amount_to_required':
      return { text: 'Enter the amount you receive.' };
    case 'same_pocket':
      return { text: 'Pick two different currencies.' };
    case 'insufficient_balance': {
      const has = moneyFormat(error.balance ?? 0);
      const wanted = moneyFormat((error.balance ?? 0) + (error.shortfall ?? 0));
      const short = moneyFormat(error.shortfall ?? 0);
      const what = error.type === 'transfer' ? 'This exchange' : 'This expense';
      return { text: `The ${code} pocket has ${has}. ${what} is ${wanted}. Short by ${short}.` };
    }
    default:
      return { text: 'Check this field.' };
  }
}

export function valasSheetMeta(value: string): string {
  return `≈ ${value} · pick the currency next`;
}

export function valasPocketFromLabel(): string {
  return 'Currency you send';
}

export function valasPocketToLabel(): string {
  return 'Currency you receive';
}

export function settingsRatesRowHint(): string {
  return 'Rates that value the foreign money in the Valas account. Automatic updates are on by default.';
}

// Categories (list, edit form, archive, archived list): CLAUDE.md rule 21.
export const catListAdd = () => `Add category`;
export const catListExpenseHeader = (count: number) => `Expense, ${count}`;
export const catListIncomeHeader = (count: number) => `Income, ${count}`;
export const catListSystemHeader = () => `System, not editable`;
export const catListTransferName = () => `Transfer`;
export const catListTransferSub = () => `Not income, not expense`;
export const catListBudgetTag = () => `Budget set`;
export const catListRowLabel = (name: string) => `${name}, tap to edit`;
export const catListRowLabelWithBudget = (name: string) => `${name}, budget set, tap to edit`;
export const catListRowSubs = (names: string) => `Sub-categories: ${names}`;
export const catListArchivedRow = (count: number) => `Archived, ${count}`;
export const catListLoadError = () => `Categories could not be loaded.`;
export const catFormNewTitle = () => `New category`;
export const catFormEditTitle = () => `Edit category`;
export const catFormKindLabel = () => `Type`;
export const catFormKindExpense = () => `Expense`;
export const catFormKindIncome = () => `Income`;
export const catFormKindLockedNote = (count: number) => `The type cannot change because it is used in ${count} transactions.`;
export const catFormKindLockedOther = () => `The type cannot change because a budget or fixed expense uses it.`;
export const catFormKindLockedLabel = (kindLabel: string) => `${kindLabel}, locked`;
export const catFormNameLabel = () => `Name`;
export const catFormNamePlaceholder = () => `Example: Coffee`;
export const catFormNameCount = (count: number, max: number) => `${count}/${max}`;
export const catFormRenameNote = () => `Renaming updates old transactions and reports.`;
export const catFormIconLabel = () => `Icon`;
export const catFormIconSelected = (name: string) => `${name}, selected`;
export const catFormPreviewFallback = () => `Category name`;
export const catFormPreviewSub = () => `Preview in the list and pickers`;
export const catFormUsageTitle = () => `Usage`;
export const catFormUsageTransactions = () => `Transactions`;
export const catFormUsageLastUsed = () => `Last used`;
export const catFormUsageNever = () => `Never`;
export const catFormUsageBudget = () => `Budget this month`;
export const catFormUsageBudgetYes = () => `Yes`;
export const catFormUsageBudgetNo = () => `None`;
export const catFormArchiveButton = () => `Archive category`;
export const catFormSave = () => `Save category`;
export const catFormLoadError = () => `This category could not be loaded.`;
export const catArchiveTitle = (name: string) => `Archive ${name}?`;
export const catArchiveBody = (count: number) => `This category no longer appears in the pickers for new transactions. ${count} earlier transactions and the reports stay intact. This month's budget is kept, but it is not created again next month.`;
export const catArchiveRestoreHint = () => `You can restore it any time from Categories → Archived.`;
export const catArchiveConfirm = () => `Archive`;
export const catArchiveBlockedTitle = () => `Cannot archive yet`;
export const catArchiveBlockedOk = () => `Got it`;
export const catDiscardTitle = () => `Discard changes?`;
export const catDiscardBody = () => `The changes to this category are not saved yet.`;
export const catDiscardConfirm = () => `Discard`;
export const catDiscardKeep = () => `Keep editing`;
export const catSavedToast = () => `Category saved.`;
export const catArchivedToast = () => `Category archived.`;
export const catRestoredToast = () => `Category restored.`;
export const catErrorNameEmpty = () => `Enter a category name.`;
export const catErrorNameTooLong = (max: number) => `Use at most ${max} characters.`;
export const catErrorNameTaken = (kindLabel: string) => `This name is already used in ${kindLabel}. Use another name.`;
export const catErrorNameTakenArchived = () => `This name belongs to an archived category. Restore it first or use another name.`;
export const catErrorLastActive = (kindWord: string) => `There must be at least one active ${kindWord} category. Add another category first, then archive this one.`;
export const catErrorUsedByRecurring = (name: string) => `Used by the fixed expense ${name}. Change its category first.`;
export const catErrorKindLocked = () => `The type cannot change because this category is already used.`;
export const catErrorNotFound = () => `This category no longer exists.`;
export const catKindWordExpense = () => `expense`;
export const catKindWordIncome = () => `income`;
export const catArchivedTitle = () => `Archived`;
export const catArchivedIntro = () => `Archived categories do not appear in new pickers. Earlier transactions and reports still use them.`;
export const catArchivedRowSub = (count: number, lastUsed: string) => `${count} transactions · ${lastUsed}`;
export const catArchivedRowSubNone = (count: number) => `${count} transactions`;
export const catArchivedRestore = () => `Restore`;
export const catArchivedRestoreLabel = (name: string) => `Restore ${name}`;
export const catArchivedFootnote = () => `Deleting cannot be undone. What was recorded under the category moves to another one first.`;
export const catIconName = (key: string): string => {
  switch (key) {
    case 'food':
      return 'Food';
    case 'coffee':
      return 'Coffee';
    case 'car':
      return 'Car';
    case 'plane':
      return 'Plane';
    case 'bag':
      return 'Shopping bag';
    case 'shirt':
      return 'Clothes';
    case 'bolt':
      return 'Electricity';
    case 'phone':
      return 'Phone';
    case 'heart':
      return 'Heart';
    case 'medical':
      return 'Medical';
    case 'film':
      return 'Film';
    case 'home':
      return 'Home';
    case 'book':
      return 'Book';
    case 'education':
      return 'Education';
    case 'gift':
      return 'Gift';
    case 'paw':
      return 'Pet';
    case 'briefcase':
      return 'Work';
    case 'wallet':
      return 'Wallet';
    case 'tag':
      return 'Tag';
    case 'dot':
      return 'Dot';
    default:
      return 'Dot';
  }
};

// ---- Settings screen (Board J, PAGES.md J) ----
export function settingsGroupPrivacy(): string { return 'PRIVACY'; }

export function settingsHideOnLaunchTitle(): string { return 'Hide amounts on launch'; }
export function settingsHideOnLaunchSub(): string { return 'Shows Rp•••••••• until you tap the eye icon'; }
export function settingsBlockScreenshotsTitle(): string { return 'Block screenshots and preview'; }
export function settingsBlockScreenshotsSub(): string { return 'Hides MONO in the recent apps switcher'; }

export function settingsGroupFormat(): string { return 'FORMAT'; }
export function settingsCurrencyTitle(): string { return 'Currency'; }
export function settingsCurrencySub(): string { return 'Rupiah, no decimals. Foreign currency lives in Forex pockets.'; }
export function settingsCurrencyValue(): string { return 'Rp · IDR'; }
export function settingsRatesTitle(): string { return 'Exchange rates'; }
export function settingsRatesSub(timeText?: string, isAuto?: boolean): string {
  if (!timeText) return 'Updated 28 Oct 2026, 09:00 · manual';
  return `Updated ${timeText} · ${isAuto ? 'automatic' : 'manual'}`;
}
export function settingsRatesValue(): string { return 'Forex'; }
export function settingsNumberFormatTitle(): string { return 'Number format'; }
export function settingsNumberFormatSub(isId?: boolean): string {
  return isId ? 'Rp1.234.567 · percent 12,34%' : 'Rp1,234,567 · percent 12.34%';
}
export function settingsNumberFormatId(): string { return 'Indonesia'; }
export function settingsNumberFormatIntl(): string { return 'International'; }
export function settingsMonthStartTitle(): string { return 'Month starts on'; }
export function settingsMonthStartSub(): string { return 'Used by budgets and reports'; }
export function settingsMonthStartValue(day: number): string { return `Day ${day}`; }
export function settingsTimezoneTitle(): string { return 'Time zone'; }
export function settingsTimezoneSub(): string { return 'Used for dates and timestamps'; }
export function settingsTimezoneValue(label: string, offset: number): string { return `${label}, UTC+${offset}`; }

export function settingsGroupAssistant(): string { return 'ASSISTANT'; }
export function settingsAiChatTitle(): string { return 'Record via chat (AI)'; }
export function settingsAiChatSub(): string { return 'Uses Gemini with your API key. Off by default.'; }
export function settingsAiKeyTitle(): string { return 'Gemini API key'; }
export function settingsAiKeySub(): string { return 'Stored on device, not included in backup'; }
export function settingsAiKeyNotSet(): string { return 'Not set'; }
export function settingsAiKeyConfigured(): string { return 'Configured'; }
export function settingsImportAutoTitle(): string { return 'Automatic import'; }
export function settingsImportAutoSub(): string { return 'Notifications and Gmail. Off by default.'; }
export function settingsStatusActive(): string { return 'Active'; }
export function settingsStatusInactive(): string { return 'Off'; }

export function settingsGroupData(): string { return 'DATA'; }
export function settingsNotificationsTitle(): string { return 'Notifications'; }
export function settingsNotificationsSub(): string { return 'Reminders for logging, bills, budgets, goals, and backups'; }
export function settingsBackupTitle(): string { return 'Backup & restore'; }
export function settingsBackupSub(lastDate?: string | null): string {
  return lastDate ? `Last backup ${lastDate}` : 'Never';
}
export function settingsCategoriesTitle(): string { return 'Categories'; }
export function settingsCategoriesSub(): string { return 'Rename, add, or archive'; }

export function settingsGroupErase(): string { return 'ERASE'; }
export function settingsEraseTitle(): string { return 'Erase all data on this device'; }
export function settingsEraseSub(): string { return 'Deletes all records. Cannot be undone without a backup.'; }
export function settingsEraseDialogTitle(): string { return 'Erase all data?'; }
export function settingsEraseDialogMessage(): string { return 'All accounts, transactions, budgets, goals, and records will be permanently deleted from this device. This cannot be undone.'; }
export function settingsEraseDialogConfirm(): string { return 'Erase all data'; }
export function settingsEraseSuccessToast(): string { return 'All data on this device has been erased.'; }

export function settingsGroupAbout(): string { return 'ABOUT'; }
export function settingsAboutAppTitle(): string { return 'MONO Finance'; }
export function settingsAboutVersion(version: string, build: string, schema: string): string {
  return `Version ${version} · build ${build} · database schema ${schema}`;
}
export function settingsAboutOfflineTitle(): string { return 'Works offline'; }
export function settingsAboutOfflineSub(): string { return 'No account, no analytics. Only optional AI chat and optional rate updates use the internet.'; }
export function settingsAboutLicensesTitle(): string { return 'Open-source licenses'; }
export function settingsAboutLicensesSub(): string { return 'Open-source components and libraries'; }

export function settingsNotifBackupTitle(): string { return 'Backup reminder'; }
export function settingsNotifBackupSub(): string { return 'Reminds you to create regular backups'; }
export function settingsNotifRecurringTitle(): string { return 'Fixed expense reminders'; }
export function settingsNotifRecurringSub(): string { return 'Notifications for bills and scheduled payments'; }

// Location (settings, backup, transaction form and detail) and small shared labels.
export function settingsLocationTitle(): string { return 'Save transaction location'; }
export function settingsLocationSub(): string { return 'Records the phone\'s position when you add a transaction. Stays on this device.'; }
export function settingsLocationDeleteTitle(): string { return 'Delete saved locations?'; }
export function settingsLocationDeleteMessage(count: number): string { return `You have ${count} saved locations. You can keep the old ones or delete every transaction location.`; }
export function settingsLocationKeepOld(): string { return 'Keep them'; }
export function settingsLocationDeleteAll(): string { return 'Delete all locations'; }
export function settingsLocationDeniedTitle(): string { return 'Location permission denied'; }
export function settingsLocationDeniedMessage(): string { return 'Location permission was denied. You can change it in your device settings.'; }
export function settingsLocationOpenSettings(): string { return 'Open settings'; }
export function settingsLocationSheetSubtitle(): string { return 'The location is only saved on this device.'; }
export function settingsLocationSheetBody(): string { return 'What is saved: coordinates, accuracy, time and an optional place name. The location is taken only when you add a transaction and the coordinates are never sent anywhere. When you open a transaction\'s details, the street map is downloaded from OpenFreeMap: the map server only learns the approximate area (a few kilometres), not the exact point. Locations are included in backup files.'; }
export function settingsLocationEnable(): string { return 'Turn on'; }
export function backupLocationCountLabel(): string { return 'Transactions with a location'; }
export function backupIncludesLocation(): string { return 'The backup includes transaction locations.'; }
export function recurringDateDecrease(): string { return 'Earlier day'; }
export function recurringDateIncrease(): string { return 'Later day'; }
export function dateSheetClear(): string { return 'Clear date'; }
export function dateSheetBack(): string { return 'Back'; }
export function locationSaved(): string { return 'Saved location'; }
export function locationNotYet(): string { return 'Location not available yet'; }
export function mapCardTitle(): string { return 'Transaction location'; }
export function mapCardNotYetA11y(): string { return 'Transaction location not available yet'; }
export function mapCardEmptyHint(): string { return 'Add a location when you record a transaction'; }
export function txLocationCapturing(): string { return 'Location: capturing...'; }
export function txLocationUnavailable(): string { return 'Location unavailable'; }
export function txLocationRetry(): string { return ' Tap to retry'; }
export function txLocationPlaceLabel(): string { return 'Place name (optional)'; }
export function txLocationPlacePlaceholder(): string { return 'Example: Home'; }

// Analysis: the financial health score (formula, no AI) and its "how it is calculated" page.
export function analysisTitle(): string { return `Analysis`; }
export function analysisRunningPeriod(): string { return `running period`; }
export function analysisPeriodRange(range: string, running: boolean): string { return `${range}${running ? ` · running period` : ``}`; }
export function analysisScoreTitle(): string { return `Financial health score`; }
export function analysisOutOf(): string { return `of 100`; }
export function analysisBand(band: "healthy" | "fair" | "weak" | "needs_work"): string { return ({ healthy: `Healthy`, fair: `Fair`, weak: `At risk`, needs_work: `Needs work` })[band]; }
export function analysisDelta(delta: number, month: string): string { return `${delta > 0 ? `+${delta}` : delta < 0 ? `−${-delta}` : `±0`} from ${month}`; }
export function analysisNote(): string { return `Calculated on this phone from your records. Not AI and sent nowhere.`; }
export function analysisHowLink(): string { return `How it is calculated`; }
export function analysisScoreA11y(score: number, band: string): string { return `Financial health score ${score} out of 100, ${band}`; }
export function analysisCountedNote(counted: number, missing: string): string { return `This score is calculated from ${counted} of 5 things, because there are no ${missing} yet.`; }
export function analysisMissing(id: "budget" | "fixed" | "wealth"): string { return ({ budget: `budgets`, fixed: `fixed expenses`, wealth: `net worth history` })[id]; }
export function analysisAnd(): string { return ` and `; }
export function analysisBut(): string { return `but`; }
export function analysisLoadError(): string { return `The score could not be calculated.`; }
export function analysisRetry(): string { return `Try again`; }
export function analysisLoading(): string { return `Calculating…`; }
export function analysisSectionParts(): string { return `What the score is made of`; }
export function analysisSectionPartsSub(score: number): string { return `${score} of 100`; }
export function analysisComponentName(id: "savings" | "budget" | "emergency" | "fixed" | "wealth"): string { return ({ savings: `Savings rate`, budget: `Budget discipline`, emergency: `Emergency fund`, fixed: `Fixed expenses`, wealth: `Net worth direction` })[id]; }
export function analysisLowestTag(): string { return `Lowest`; }
export function analysisSkippedTag(): string { return `Not counted`; }
export function analysisPartA11y(name: string, points: number, max: number, detail: string): string { return `${name}: ${points} of ${max} points. ${detail}`; }
export function analysisDetailSavings(pct: string, target: string): string { return `${pct} of income · target ${target} or more`; }
export function analysisDetailSavingsNoIncome(): string { return `No income in this period`; }
export function analysisDetailBudget(within: number, total: number): string { return `${within} of ${total} budgets within the limit`; }
export function analysisDetailEmergency(months: string, target: number): string { return `${months} months of expenses · target ${target} months`; }
export function analysisDetailEmergencyNoExpense(): string { return `No expenses in this period`; }
export function analysisDetailFixed(pct: string, healthy: boolean, target: string): string { return `${pct} of income${healthy ? ` · healthy under ${target}` : ``}`; }
export function analysisDetailWealth(rises: number, comparisons: number): string { return `${rises === comparisons ? `Up ${rises} ${rises === 1 ? `month` : `months`} in a row` : `Up in ${rises} of ${comparisons} months`}`; }
export function analysisSkippedLink(id: "budget" | "fixed" | "wealth"): string { return ({ budget: `Create a budget`, fixed: `Add a fixed expense`, wealth: `Not enough history yet` })[id]; }
export function analysisSectionImprove(): string { return `What could raise it`; }
export function analysisSectionImproveSub(): string { return `biggest impact first`; }
export function analysisPlusPoints(points: number): string { return `+${points} ${points === 1 ? `pt` : `pts`}`; }
export function analysisInfoTag(): string { return `Info`; }
export function analysisImpBudgetTitle(name: string): string { return `${name} is over its limit`; }
export function analysisImpBudgetBody(spent: string, limit: string, over: string, others: number): string { return `Spent ${spent} of a ${limit} limit, ${over} over. If every budget stays within its limit, budget discipline is full.${others > 0 ? ` ${others === 1 ? `Another budget is` : `${others} other budgets are`} over too.` : ``}`; }
export function analysisImpBudgetFoot(used: string, daysLeft: number | null): string { return `${used} used${daysLeft === null ? `` : daysLeft === 0 ? ` · last day` : ` · ${daysLeft} ${daysLeft === 1 ? `day` : `days`} left`}`; }
export function analysisImpBudgetLink(name: string): string { return `View ${name} budget`; }
export function analysisImpEmergencyTitle(months: string): string { return `Emergency fund is only ${months} months`; }
export function analysisImpEmergencyBody(months: string, add: string, target: number): string { return `All your accounts together cover ${months} months of expenses. Adding ${add} brings it to ${target} months.`; }
export function analysisImpEmergencyFoot(months: string, target: number): string { return `${months} months · target ${target} months`; }
export function analysisImpEmergencyLink(): string { return `Open goals`; }
export function analysisImpSavingsTitle(pct: string): string { return `You save ${pct} of your income`; }
export function analysisImpSavingsBody(cut: string, target: string): string { return `Spending about ${cut} less brings your savings to ${target} of income.`; }
export function analysisImpSavingsLink(): string { return `See reports`; }
export function analysisImpFixedTitle(pct: string): string { return `Fixed expenses are ${pct} of income`; }
export function analysisImpFixedBody(target: string): string { return `Fixed expenses under ${target} of income leave more room. This is for information only and does not change the score.`; }
export function analysisImpFixedLink(): string { return `See fixed expenses`; }
export function analysisWatchTag(): string { return `Heads up`; }
export function analysisWatchTitle(name: string): string { return `${name} is almost full`; }
export function analysisWatchBody(name: string, pct: string, limit: string, remaining: string, hasLeft: boolean, daysLeft: number, other: string | null): string { return `${hasLeft ? `${name} is already at ${pct} of its ${limit} limit, with only ${remaining} left for ${daysLeft === 0 ? `today` : `${daysLeft} ${daysLeft === 1 ? `day` : `days`}`}.` : `${name} has reached its ${limit} limit, with nothing left for ${daysLeft === 0 ? `today` : `${daysLeft} ${daysLeft === 1 ? `day` : `days`}`}.`}${other ? ` ${other}` : ``}`; }
export function analysisWatchOther(name: string, pct: string): string { return `${name} is also at ${pct}.`; }
export function analysisWatchLink(): string { return `View all budgets`; }
export function analysisSectionGood(): string { return `Already going well`; }
export function analysisGoodSavings(pct: string, target: string, far: boolean): string { return `You save ${pct} of your income, ${far ? `well above` : `at or above`} the ${target} target.`; }
export function analysisGoodBudget(within: number, total: number): string { return `${within} of ${total} budgets are within their limit.`; }
export function analysisGoodEmergency(months: string): string { return `Your accounts cover ${months} months of expenses.`; }
export function analysisGoodFixed(amount: string, pct: string): string { return `Fixed expenses are ${amount} a month, only ${pct} of income.`; }
export function analysisGoodWealthRose(netWorth: string, change: string, pct: string | null, month: string): string { return `Net worth is ${netWorth}, up ${change}${pct ? ` (${pct})` : ``} from the end of ${month}.`; }
export function analysisGoodWealthMostly(rises: number, comparisons: number): string { return `Net worth rose in ${rises} of the last ${comparisons} months.`; }
export function analysisSummaryLead(band: "healthy" | "fair" | "weak" | "needs_work", running: boolean, month: string): string { return ({ healthy: `Your finances ${running ? `look healthy this month` : `looked healthy in ${month}`}.`, fair: `Your finances ${running ? `are doing fine this month` : `were doing fine in ${month}`}.`, weak: `${running ? `This month is` : `${month} was`} still a little shaky.`, needs_work: `${running ? `This month has` : `${month} had`} room to improve, one step at a time.` })[band]; }
export function analysisStrongPhrase(id: "savings" | "budget" | "emergency" | "fixed" | "wealth"): string { return ({ savings: `your savings are strong`, budget: `you stay within your budgets`, emergency: `your emergency fund is well filled`, fixed: `your fixed expenses are light`, wealth: `your net worth keeps rising` })[id]; }
export function analysisWeakPhrase(id: "savings" | "budget" | "emergency" | "fixed" | "wealth", n: number, months: string): string { return ({ savings: `savings are still thin`, budget: n === 1 ? `one budget is over its limit` : `${n} budgets are over their limits`, emergency: `the emergency fund is only ${months} months`, fixed: `fixed expenses take a big share of income`, wealth: `net worth has not been rising steadily` })[id]; }
export function analysisCalmPhrase(id: "savings" | "budget" | "emergency" | "fixed" | "wealth"): string { return ({ savings: `Spending is close to income, so little is left to save.`, budget: `A few budgets went over their limits, which is easy to adjust next period.`, emergency: `Your emergency fund is still growing, and every bit you set aside helps.`, fixed: `Fixed expenses take a large share of income, so they are worth reviewing.`, wealth: `Your net worth has been moving up and down lately.` })[id]; }
export function analysisAddMissing(missing: string): string { return `Add ${missing} so the score is more complete.`; }
export function analysisSectionTrend(): string { return `Score over 6 months`; }
export function analysisSubtitle(): string { return 'Track your financial health and discover insights.'; }
export function analysisTabsA11y(): string { return 'Analysis sections'; }
export function analysisTabOverview(): string { return 'Overview'; }
export function analysisTabScore(): string { return 'Score'; }
export function analysisTabSpending(): string { return 'Spending'; }
export function analysisTabTrend(): string { return 'Trend'; }
export function analysisKpiBalance(): string { return 'Total balance'; }
export function analysisKpiIncome(): string { return 'Total income'; }
export function analysisKpiExpense(): string { return 'Total expense'; }
export function analysisKpiCashflow(): string { return 'Cash flow'; }
export function analysisKpiA11y(label: string, amount: string, change: string | null): string { return `${label}: ${amount}${change ? `, ${change}` : ''}`; }
export function analysisKpiFoot(month: string, running: boolean): string { return running ? `Change against the same days of ${month}` : `Change against ${month}`; }
export function analysisSpendingTitle(): string { return 'Spending overview'; }
export function analysisSpendingEmpty(): string { return 'No spending in this period.'; }
export function analysisSeeDetails(): string { return 'See details'; }
export function liquidTargetNowTitle(): string { return 'Right now'; }
export function liquidTargetTitle(): string { return 'Liquid target'; }
export function liquidTargetField(): string { return 'Minimum liquid share (%)'; }
export function liquidTargetHelper(): string { return 'The least share of your money you want to keep liquid, from 1 to 100.'; }
export function liquidTargetInvalid(): string { return 'Enter a whole number from 1 to 100.'; }
export function liquidTargetSave(): string { return 'Save target'; }
export function liquidTargetRemove(): string { return 'Remove target'; }
export function liquidTargetSet(): string { return 'Set a liquid target'; }
export function liquidTargetEditA11y(): string { return 'Change the liquid target'; }
export function liquidTargetLine(percent: number): string { return `Target: at least ${percent}% liquid`; }
export function liquidTargetMet(): string { return 'On target'; }
export function liquidTargetBelow(points: string): string { return `${points} points below the target`; }
export function liquidTargetBelowPlain(): string { return 'Below the target'; }
export function summaryLiquidOnly(): string { return 'Liquid only'; }
export function accountLiquidLabel(): string { return 'Liquid'; }
export function accountLiquidHint(): string { return 'Money you can use right away. Switch it off for savings you do not touch.'; }
export function liquidityTitle(): string { return 'Liquid and not liquid'; }
export function liquidityCaption(): string { return 'By your ticks on each account'; }
export function liquidLabel(): string { return 'Liquid'; }
export function notLiquidLabel(): string { return 'Not liquid'; }
export function liquidityA11y(values: string): string { return `Liquid and not liquid money: ${values}`; }
export function liquidityHint(): string { return 'Mark an account as not liquid when you edit it.'; }
export function analysisLiquidityTitle(): string { return 'Liquid money over 6 months'; }
export function analysisLiquidityCaption(): string { return 'The share of your money that is liquid, at the end of each month'; }
export function analysisLiquidityA11y(list: string): string { return `Liquid share by month: ${list}`; }
export function analysisLiquidityColShare(): string { return 'Share'; }
export function analysisLiquidityNone(): string { return 'no money yet'; }
export function analysisTrendLegendScore(): string { return 'Score'; }
export function analysisTrendLegendEstimate(): string { return 'Estimate'; }
export function analysisTrendEstimate(month: string): string { return `${month} · estimate`; }
export function analysisTrendForecastNote(): string { return 'Grey bars: an estimate from the trend of your scores, not a promise.'; }
export function analysisTrendForecastA11y(list: string): string { return `Estimate from the trend: ${list}`; }
export function analysisSpendingTotal(): string { return 'Total'; }
export function analysisInsightsTitle(): string { return 'Insights'; }
export function analysisBudgetsTitle(): string { return 'Budgets'; }
export function analysisBudgetsNone(): string { return 'No budgets set for this period.'; }
export function analysisBudgetLine(spent: string, limit: string): string { return `${spent} of ${limit}`; }
export function analysisTrendUntil(date: string): string { return `* until ${date}`; }
export function analysisTrendColMonth(): string { return `Month`; }
export function analysisTrendColScore(): string { return `Score`; }
export function analysisTrendNone(): string { return `Not enough data`; }
export function analysisTrendA11y(summary: string): string { return `Financial health score over the last 6 months: ${summary}`; }
export function analysisNotReadyRing(): string { return `none yet`; }
export function analysisNotReadyTitle(): string { return `Score not ready yet`; }
export function analysisNotReadyBody(): string { return `The score appears once there are enough records to read. After that it moves with your habits.`; }
export function analysisNeedTitle(): string { return `What it needs`; }
export function analysisNeedAccounts(need: number): string { return `At least ${need} ${need === 1 ? `account` : `accounts`}`; }
export function analysisHaveAccounts(have: number): string { return `${have === 0 ? `No accounts yet` : `${have} ${have === 1 ? `account` : `accounts`} so far`}`; }
export function analysisNeedTransactions(need: number): string { return `At least ${need} transactions`; }
export function analysisHaveTransactions(have: number, met: boolean): string { return `${met ? `${have} transactions recorded` : `Only ${have} recorded so far`}`; }
export function analysisNeedSpan(need: number): string { return `At least ${need} days of data`; }
export function analysisHaveSpan(have: number, met: boolean): string { return `${met ? `${have} days of data` : `Only ${have} ${have === 1 ? `day` : `days`} of data so far`}`; }
export function analysisAddTransaction(): string { return `Add a transaction`; }
export function analysisMoreTitle(): string { return `Analysis`; }
export function analysisMoreSub(): string { return `Financial health score`; }
export function analysisMoreScoreA11y(score: number): string { return `Score ${score} out of 100`; }
export function analysisHowTitle(): string { return `How it is calculated`; }
export function analysisHowBack(): string { return `Analysis`; }
export function analysisHowIntro(): string { return `A score from 0 to 100 made of five things. The formula is fixed and runs on your phone, with no AI, so the same data always gives the same score.`; }
export function analysisHowSectionParts(): string { return `Five parts`; }
export function analysisHowTotal(total: number): string { return `${total} points in all`; }
export function analysisHowPoints(points: number): string { return `${points} ${points === 1 ? `point` : `points`}`; }
export function analysisHowSavingsFormula(): string { return `(Income − expenses) ÷ income in this period.`; }
export function analysisHowSavingsRule(full: string): string { return `Full at ${full} or more. Zero at 0% or less. In between it rises in a straight line.`; }
export function analysisHowBudgetFormula(): string { return `Budgets that stay within their limit ÷ number of budgets.`; }
export function analysisHowBudgetExample(within: number, total: number, pct: string, max: number, points: number): string { return `Example: ${within} of ${total} = ${pct} of ${max} points = ${points} points.`; }
export function analysisHowEmergencyFormula(): string { return `Total of all accounts ÷ expenses of this period.`; }
export function analysisHowEmergencyRule(full: number, balance: string, expense: string, months: string, pct: string, max: number, points: number): string { return `Full at ${full} months. Example: ${balance} ÷ ${expense} = ${months} months = ${pct} of ${max} points = ${points} points.`; }
export function analysisHowEmergencyYoung(days: number): string { return `In the first ${days - 1} days of a running period the previous full period is used for the expenses.`; }
export function analysisHowFixedFormula(): string { return `Estimated fixed expenses per month ÷ income.`; }
export function analysisHowFixedRule(full: string, zero: string): string { return `Full at ${full} or less. Zero at ${zero} or more.`; }
export function analysisHowWealthFormula(): string { return `Periods in which net worth rose ÷ periods compared (up to the last 6 months).`; }
export function analysisHowWealthExample(rises: number, comparisons: number, points: number): string { return `Example: up in ${rises} of ${comparisons} comparisons = ${points} points.`; }
export function analysisHowSectionMeaning(): string { return `What the score means`; }
export function analysisHowSectionNotes(): string { return `Notes`; }
export function analysisHowNotePeriod(): string { return `The period follows the month start day in Settings. A running month uses data up to today.`; }
export function analysisHowNoteTransfers(): string { return `Transfers between your own accounts do not count as income or expenses.`; }
export function analysisHowNoteSkipped(): string { return `With no budget or fixed expense yet, that part is skipped and its weight is shared with the others. The score is then marked "calculated from N of 5 things".`; }
export function analysisHowNoteMinimum(transactions: number, days: number): string { return `The score appears after at least ${transactions} transactions and ${days} days of data.`; }
export function analysisHowNoteAdvice(): string { return `The score is made from your own records and is not financial advice.`; }



// Overview: net cash flow block with its Week / Month / Year switch.
export function flowTitle(range: string): string { return `Net cash flow · ${range}`; }
export function flowRangeName(key: "week" | "month" | "year", month: string): string { return ({ week: `7 days`, month: month, year: `12 months` })[key]; }
export function flowSegment(key: "week" | "month" | "year"): string { return ({ week: `Week`, month: `Month`, year: `Year` })[key]; }
export function flowIn(range: string): string { return `In · ${range}`; }
export function flowOut(range: string): string { return `Out · ${range}`; }
export function flowVs(pct: string, against: string): string { return `${pct} vs ${against}`; }
export function flowAgainst(key: "week" | "month" | "year", previousMonth: string): string { return ({ week: `the 7 days before`, month: `${previousMonth} (same days)`, year: `the 12 months before` })[key]; }
export function flowNoCompare(): string { return `Nothing earlier to compare with`; }
export function flowChartA11y(title: string, net: string, start: string, end: string): string { return `${title}: ${net} from ${start} to ${end}. The line is the running total.`; }
export function flowTileA11y(label: string, amount: string): string { return `${label}: ${amount}. Open transactions`; }
export function analysisBannerTitle(): string { return `Financial Insights`; }
export function analysisBannerSub(): string { return `Evaluate your spending patterns & habits`; }
export function heroActionRecord(): string { return `Record`; }
export function heroActionTransfer(): string { return `Transfer`; }
export function heroActionScan(): string { return `Scan`; }

// Analysis: the optional AI review (Gemini, the person's own key).
export function analysisAiTitle(): string { return `AI analysis`; }
export function analysisAiTag(): string { return `Written by AI`; }
export function analysisAiSetupBody(): string { return `Get a short written review of this period from Gemini, using your own API key. The score above stays a formula.`; }
export function analysisAiSetupButton(): string { return `Set up AI`; }
export function analysisAiConsentTitle(): string { return `Send a summary to Gemini?`; }
export function analysisAiConsentSent(): string { return `Sent: the score and its five parts, income, expenses, the share saved, fixed expenses, your budgets, spending per category, the score of the last 6 periods and your 10 biggest expenses of the period (date, a shortened description with long numbers blanked, category and amount).`; }
export function analysisAiConsentNotSent(): string { return `Never sent: account names, balances, goals, notes, receipts, backups or your key. It goes straight from this phone to Google with your key, nothing passes through MONO.`; }
export function analysisAiConsentAuto(): string { return `After you allow it, the review is written automatically whenever you open a period that can be scored. You can turn that off at any time.`; }
export function analysisAiAllow(): string { return `Allow`; }
export function analysisAiLater(): string { return `Not now`; }
export function analysisAiLoading(): string { return `AI is writing the review…`; }
export function analysisAiTipsLabel(): string { return `Tips`; }
export function analysisAiFooter(): string { return `Written by AI from a summary of your numbers. It can be wrong and is not financial advice. The score above is still the formula.`; }
export function analysisAiRegenerate(): string { return `Write again`; }
export function analysisAiTurnOff(): string { return `Turn off automatic AI analysis`; }
export function analysisAiSettings(): string { return `Open AI settings`; }
export function analysisAiA11y(title: string): string { return `${title}. Written by AI, can be wrong.`; }

// Notifications: the inbox, its settings, the Android channels and the notification texts.
export function notifBackHome(): string { return `Overview`; }
export function notifInboxTitle(): string { return `Notifications`; }
export function notifMarkAllRead(): string { return `Mark all as read`; }
export function notifEmptyTitle(): string { return `No notifications yet`; }
export function notifEmptyBody(): string { return `Reminders for bills, budgets and goals will show up here.`; }
export function notifEmptyButton(): string { return `Set up notifications`; }
export function notifGroupToday(): string { return `Today`; }
export function notifGroupYesterday(): string { return `Yesterday`; }
export function notifGroupOlder(): string { return `Earlier`; }
export function notifShortDate(day: number, month: number): string { return `${day} ${[`Jan`, `Feb`, `Mar`, `Apr`, `May`, `Jun`, `Jul`, `Aug`, `Sep`, `Oct`, `Nov`, `Dec`][month - 1]}`; }
export function notifSettingsBack(): string { return `Settings`; }
export function notifDeniedTitle(): string { return `Notifications are off on the phone`; }
export function notifDeniedBody(): string { return `Reminders will not appear until you allow them in the system settings.`; }
export function notifDeniedButton(): string { return `Open phone settings`; }
export function notifGroupGeneral(): string { return `GENERAL`; }
export function notifGroupReminders(): string { return `REMINDERS`; }
export function notifGroupBills(): string { return `RECURRING BILLS`; }
export function notifGroupBudgets(): string { return `BUDGETS`; }
export function notifGroupGoals(): string { return `GOALS`; }
export function notifGroupBackup(): string { return `BACKUP`; }
export function notifAllow(): string { return `Allow notifications`; }
export function notifAllowSub(): string { return `Everything is scheduled on this phone, no server.`; }
export function notifQuiet(): string { return `Quiet hours`; }
export function notifQuietSub(): string { return `System notifications are held back, the inbox keeps working.`; }
export function notifDaily(): string { return `Daily record reminder`; }
export function notifDailyTime(): string { return `Reminder time`; }
export function notifDailyWarn(time: string): string { return `Will appear at ${time} because of quiet hours.`; }
export function notifBillDue(): string { return `Due tomorrow`; }
export function notifBillDueSub(): string { return `The day before, at 09.00`; }
export function notifBillOverdue(): string { return `Overdue`; }
export function notifBillOverdueSub(): string { return `The day after the due date, at 09.00`; }
export function notifBudgetNear(): string { return `Nearing the limit`; }
export function notifBudgetNearSub(): string { return `At 80% used`; }
export function notifBudgetOver(): string { return `Over the limit`; }
export function notifBudgetOverSub(): string { return `At 100% used`; }
export function notifGoal(): string { return `Goal progress`; }
export function notifGoalSub(): string { return `50%, 75%, reached`; }
export function notifBackup(): string { return `Backup reminder`; }
export function notifBackupSub(): string { return `Every 7 days`; }
export function notifHideNote(): string { return `"Hide amounts" is on: reminders do not show amounts.`; }
export function notifPickTime(): string { return `Choose hour and minute`; }
export function notifHour(): string { return `Hour`; }
export function notifMinute(): string { return `Minute`; }
export function notifSelect(): string { return `Select`; }
export function notifDailyTimeTitle(): string { return `Daily reminder time`; }
export function notifQuietStartTitle(): string { return `Quiet hours start`; }
export function notifQuietEndTitle(): string { return `Quiet hours end`; }
export function notifChannelName(id: "reminders" | "bills" | "budgets"): string { return ({ reminders: `Reminders`, bills: `Bills`, budgets: `Budgets` })[id]; }
export function notifChannelDescription(id: "reminders" | "bills" | "budgets"): string { return ({ reminders: `Daily record and backup reminders`, bills: `Bills that are due or overdue`, budgets: `Budget and goal alerts` })[id]; }
export function notifDailyTitle(): string { return `No transactions yet today`; }
export function notifDailyBody(): string { return `Record your spending before you forget.`; }
export function notifRecordNow(): string { return `Record now`; }
export function notifBillDueTitle(name: string): string { return `${name} is due tomorrow`; }
export function notifBillDueBody(amount: string | null, varies: boolean, account: string): string { return `${amount === null ? `Bill from ${account}.` : varies ? `About ${amount} from ${account}.` : `${amount} from ${account}.`}`; }
export function notifOverdueTitle(name: string): string { return `${name} is overdue`; }
export function notifOverdueBody(date: string): string { return `Due ${date} and not recorded yet.`; }
export function notifBudgetNearTitle(category: string): string { return `${category} budget is almost used up`; }
export function notifBudgetNearBody(pct: string, spent: string | null, limit: string | null, daysLeft: number): string { return `${spent === null || limit === null ? `Used ${pct}%. ${daysLeft} days left.` : `Used ${pct}%: ${spent} of ${limit}. ${daysLeft} days left.`}`; }
export function notifBudgetOverTitle(category: string): string { return `${category} budget exceeded`; }
export function notifBudgetOverBody(pct: string, spent: string | null, limit: string | null): string { return `${spent === null || limit === null ? `Used ${pct}% of the limit.` : `Spent ${spent} of ${limit}.`}`; }
export function notifGoalReachedTitle(name: string): string { return `${name} reached`; }
export function notifGoalReachedBody(current: string | null, target: string | null): string { return `${current === null || target === null ? `Goal reached!` : `${current} of ${target}.`}`; }
export function notifGoalMilestoneTitle(name: string, pct: string): string { return `${name} ${pct}% reached`; }
export function notifGoalMilestoneBody(pct: string, current: string | null, target: string | null): string { return `${current === null || target === null ? `${pct}% of the goal.` : `${current} of ${target}.`}`; }
export function notifBackupTitle(): string { return `Time for a backup`; }
export function notifBackupBody(days: number | null): string { return `${days === null ? `You have never made a backup.` : `Last backup ${days} days ago.`}`; }

// Welcome (first launch).
export function welcomeTitle(): string { return `Welcome to MONO`; }
export function welcomeBody(): string { return `Record money, watch your budgets and see your net worth. Everything stays on this phone.`; }
export function welcomePromiseLocal(): string { return `Only on this device. No account, no sync.`; }
export function welcomePromiseNoBank(): string { return `No bank login or card number.`; }
export function welcomePromiseCalculated(): string { return `Every figure is calculated from your records.`; }
export function welcomeNicknameLabel(): string { return `Nickname`; }
export function welcomeNicknameOptional(): string { return `Optional`; }
export function welcomeNicknamePlaceholder(): string { return `For example: Nael`; }
export function welcomeNicknameHint(): string { return `Only used for the greeting on the Overview screen.`; }
export function welcomeStart(): string { return `Start`; }
export function welcomeRestorePrompt(): string { return `Have a backup file?`; }
export function welcomeRestoreLink(): string { return `Restore`; }
export function welcomeRestoreA11y(): string { return `Have a backup file? Restore it`; }
export function welcomeSaveFailed(): string { return `Could not save. Try again.`; }

// Profile picture.
export function profileGroupTitle(): string { return `PROFILE`; }
export function profileAvatarTitle(): string { return `Profile picture`; }
export function profileAvatarSub(): string { return `Choose a MONO fox`; }
export function profilePickerTitle(): string { return `Choose a profile picture`; }
export function profilePickerSubtitle(): string { return `Shown on the Overview. Only on this phone.`; }
export function profileAvatarDefault(): string { return `Default`; }
export function profileAvatarPose(id: "sunglasses" | "glasses" | "money_eyes" | "headphones" | "thinking" | "checking_portfolio" | "thumbs_up" | "saving_money" | "hoodie_on"): string { return ({ sunglasses: `Sunglasses`, glasses: `Glasses`, money_eyes: `Money eyes`, headphones: `Headphones`, thinking: `Thinking`, checking_portfolio: `Checking portfolio`, thumbs_up: `Thumbs up`, saving_money: `Saving money`, hoodie_on: `Hoodie on` })[id]; }

// Notification import: the review queue and the check screen (boards N3 and N4).
export function importReviewTitle(): string { return `Review transactions`; }
export function importReviewIntro(): string { return `Read from the notifications of the apps you chose. Nothing is saved until you tap Save.`; }
export function importReviewEmptyTitle(): string { return `Nothing to review`; }
export function importReviewEmptyBody(): string { return `Transactions found in notifications show up here for you to check.`; }
export function importBadgeGuessed(): string { return `Guessed`; }
export function importBadgeCheck(): string { return `Needs checking`; }
export function importPickCategory(): string { return `Choose a category`; }
export function importPickKind(): string { return `Choose a type`; }
export function importSaveAll(count: number): string { return `Save ${count} that ${count === 1 ? 'is' : 'are'} complete`; }
export function importSavedAll(count: number): string { return `${count} ${count === 1 ? 'transaction' : 'transactions'} saved.`; }
export function importSavedSomeFailed(saved: number, failed: number): string { return `${saved} saved, ${failed} need${failed === 1 ? 's' : ''} your check first.`; }
export function importSave(): string { return `Save`; }
export function importSaving(): string { return `Saving...`; }
export function importReject(): string { return `Reject`; }
export function importRejectedToast(): string { return `Transaction rejected.`; }
export function importSavedToast(): string { return `Transaction saved.`; }
export function importBackLabel(): string { return `Back`; }
export function importEditTitle(): string { return `Check transaction`; }
export function importFromApp(app: string, dateTime: string): string { return `Read from a ${app} notification, ${dateTime}`; }
export function importKindLabel(): string { return `Type`; }
export function importAmountLabel(): string { return `Amount`; }
export function importMerchantLabel(): string { return `Shop or recipient`; }
export function importMerchantPlaceholder(): string { return `No name`; }
export function importCategoryLabel(): string { return `Category`; }
export function importAccountLabel(): string { return `Account`; }
export function importDateLabel(): string { return `Date`; }
export function importRemember(merchant: string): string { return `Remember the category for ${merchant}`; }
export function importRememberSwitch(): string { return `Remember the category for this shop`; }
export function importNeedsKind(): string { return `First choose whether this is an expense or income.`; }
export function importItemGone(): string { return `This transaction is no longer in the queue.`; }
export function importDraftTag(): string { return `Draft from a notification`; }
export function importNotSaved(): string { return `Not saved yet`; }

// Nickname in Settings.
export function profileNicknameTitle(): string { return `Nickname`; }
export function profileNicknameEmpty(): string { return `Not set`; }
export function profileNicknameSheetSubtitle(): string { return `Shown in the Overview greeting and the AI chat.`; }
export function profileNicknamePlaceholder(): string { return `For example: Nael`; }
export function profileNicknameHint(): string { return `Leave empty to use the default greeting. Only on this phone.`; }
export function profileNicknameSave(): string { return `Save`; }

// Scan an e-money card (NFC): the Nfc-Tap, Nfc-Emoney-Result, Nfc-New-Account and Nfc-States boards.
export function nfcScanTitle(): string { return `Scan card`; }
export function nfcTapTitle(): string { return `Hold the card to the back of your phone`; }
export function nfcTapBody(): string { return `Hold it for a moment until you feel a vibration. Do not slide it. The NFC area is usually near the rear camera.`; }
export function nfcEmoneyOnlyChip(): string { return `E-money cards only`; }
export function nfcReadingTitle(): string { return `Reading the card...`; }
export function nfcReadingBody(): string { return `Keep the card where it is.`; }
export function nfcResultTitle(): string { return `Card balance read`; }
export function nfcCardKind(): string { return `E-money card`; }
export function nfcBalanceOnCard(): string { return `Balance on the card`; }
export function nfcReadAt(date: string, time: string): string { return `Read ${date} · ${time}`; }
export function nfcBalanceInApp(): string { return `In MONO`; }
export function nfcDifference(): string { return `Difference`; }
export function nfcAccountLine(name: string, last4: string): string { return `${name} · •••• ${last4}`; }
export function nfcExplain(kind: 'expense' | 'income', name: string): string { return `The difference is recorded as ${kind === 'expense' ? 'an expense' : 'an income'} "${name}" so the MONO balance matches the card. The balance is not changed directly.`; }
export function nfcRecordButton(signedAmount: string): string { return `Record adjustment ${signedAmount}`; }
export function nfcSkip(): string { return `Skip, don't record`; }
export function nfcSameBalance(): string { return `The MONO balance already matches the card.`; }
export function nfcDone(): string { return `Done`; }
export function nfcRecorded(account: string, balance: string): string { return `Adjustment recorded. ${account} is now ${balance}.`; }
export function nfcExperimentalNote(): string { return `Read with experimental support. Compare the numbers with the receipt or the bank app.`; }
export function nfcEstimatedNote(): string { return `This balance is an estimate worked out from the last transaction record on the card.`; }
export function nfcBalanceChanged(): string { return `The MONO balance changed after you scanned. Scan again to see the latest difference.`; }
export function nfcNewTitle(): string { return `New card`; }
export function nfcAccountName(): string { return `Account name`; }
export function nfcCardNumber(): string { return `Card number`; }
export function nfcCardNumberMasked(last4: string): string { return `•••• ${last4}`; }
export function nfcCardNumberNote(): string { return `Only the last 4 digits and a fingerprint of the number are kept.`; }
export function nfcOpeningBalance(): string { return `Opening balance`; }
export function nfcOpeningBalanceNote(): string { return `Taken from the card, can be changed`; }
export function nfcNewExplain(): string { return `This card is not registered in MONO yet. Once the account is made, the next scan recognises it right away.`; }
export function nfcCreateAccount(): string { return `Create e-money account`; }
export function nfcLinkExisting(): string { return `Link to an existing account`; }
export function nfcPickerTitle(): string { return `Choose an e-wallet account`; }
export function nfcPickerEmpty(): string { return `There is no e-wallet account to link yet.`; }
export function nfcAccountCreated(name: string): string { return `${name} was created.`; }
export function nfcLinked(name: string): string { return `Card linked to ${name}.`; }
export function nfcOffTitle(): string { return `NFC is off`; }
export function nfcOffBody(): string { return `Turn on NFC in your phone settings, then come back to MONO.`; }
export function nfcOpenSettings(): string { return `Open NFC settings`; }
export function nfcFillManually(): string { return `Enter manually`; }
export function nfcUnsupportedTitle(): string { return `This card is not supported yet`; }
export function nfcUnsupportedBody(): string { return `Only some e-money cards can be read. Debit and credit cards do not keep a balance, so they cannot be used here.`; }
export function nfcScanAnother(): string { return `Scan another card`; }
export function nfcLostTitle(): string { return `Card removed too quickly`; }
export function nfcLostBody(): string { return `Hold it against the phone again until you feel a vibration, and do not slide it.`; }
export function nfcTryAgain(): string { return `Try again`; }
export function nfcScanButton(): string { return `Scan card`; }
export function nfcFillFromCard(): string { return `Fill in from an e-money card`; }
export function nfcUnlinkRow(): string { return `Unlink card`; }
export function nfcUnlinkTitle(): string { return `Unlink this card?`; }
export function nfcUnlinkBody(last4: string): string { return `The link to the card ending ${last4} is removed. The account and its transactions stay as they are.`; }
export function nfcUnlinkConfirm(): string { return `Unlink`; }
export function nfcUnlinked(): string { return `Card unlinked.`; }
export function nfcLinkedCardRow(last4: string): string { return `Linked card •••• ${last4}`; }
export function nfcLinkFailure(reason: string): string {
  switch (reason) {
    case 'already_linked':
      return `This card is already linked to another account.`;
    case 'account_has_card':
      return `This account already has a card.`;
    case 'not_ewallet':
      return `Only an e-wallet account can be linked to a card.`;
    case 'account_not_found':
      return `This account is not available any more.`;
    case 'name_invalid':
      return `The account name must be 1 to 40 characters.`;
    case 'name_taken':
      return `You already have an account with this name.`;
    case 'balance_invalid':
      return `Enter an opening balance of Rp0 or more.`;
    default:
      return couldNotSaveMessage();
  }
}

// What became of an app's notifications (counts only): "Read 5 · queued 1 · dropped: no amount 4".
export function importDropReason(reason: string): string {
  switch (reason) {
    case 'security':
      return 'security code';
    case 'reminder':
      return 'bill reminder';
    case 'no_amount':
      return 'no Rp amount';
    case 'no_money_word':
      return 'no payment word';
    case 'promo':
      return 'promo';
    case 'duplicate':
      return 'duplicate';
    case 'no_account':
      return 'no account';
    default:
      return 'empty';
  }
}

export function importStatsLine(read: number, queued: number, droppedText: string): string {
  const base = `Read ${read} · queued ${queued}`;
  return droppedText ? `${base} · dropped: ${droppedText}` : base;
}

// Sub-categories (optional labels inside a category).
export function subcategoryLabel(): string {
  return 'Sub-category · optional';
}

export function subcategoryNone(): string {
  return 'None';
}

// Managing sub-categories (the category edit screen).
export function catSubTitle(): string {
  return 'Sub-categories · optional';
}

export function catSubHelp(): string {
  return 'Split this category into smaller labels, like Alone and Together. Each transaction can pick one, or none.';
}

export function catSubEmpty(): string {
  return 'No sub-categories yet.';
}

export function catSubAddPlaceholder(): string {
  return 'New sub-category, e.g. Alone';
}

export function catSubAdd(): string {
  return 'Add';
}

export function catSubUses(count: number): string {
  return count === 1 ? '1 transaction' : `${count} transactions`;
}

export function catSubArchivedTag(): string {
  return 'Archived';
}

export function catSubSaveName(): string {
  return 'Save name';
}

export function catSubArchive(): string {
  return 'Archive';
}

export function catSubRestore(): string {
  return 'Restore';
}

export function catSubDelete(): string {
  return 'Delete';
}

export function catSubErrorEmpty(): string {
  return 'Enter a name.';
}

export function catSubErrorTooLong(max: number): string {
  return `Use at most ${max} characters.`;
}

export function catSubErrorTaken(): string {
  return 'This category already has a sub-category with that name.';
}

export function catSubErrorTakenArchived(): string {
  return 'An archived sub-category has that name. Restore it, or pick another name.';
}

export function catSubErrorInUse(count: number): string {
  return count === 1 ? '1 transaction uses it, so it can only be archived.' : `${count} transactions use it, so it can only be archived.`;
}

export function catSubErrorGone(): string {
  return 'That sub-category is gone.';
}

// The mark on the month's budget bar.
export function budgetTodayMarker(): string {
  return 'Today';
}

// Savings-drop penalty, savings budget and the Summary page.
export function analysisDropTitle(): string {
  return 'Saved less than last month';
}
export function analysisDropDetail(from: string, to: string): string {
  return `Share of income saved: ${from} to ${to}`;
}
export function analysisDropPoints(points: number): string {
  return `−${points}`;
}
export function analysisDropA11y(points: number, from: string, to: string): string {
  return `Saved less than last month: ${from} to ${to}, ${points} points off`;
}
export function analysisHowDrop(step: number, max: number, day: number): string {
  return `Saving a smaller share of your income than the month before takes points off: 1 for every ${step}% lost, up to ${max}. Not counted before day ${day} of the month.`;
}
export function savingsTitle(): string {
  return 'Savings budget';
}
export function savingsPrompt(): string {
  return 'Set how much you want to save each month. Saved means income minus expenses.';
}
export function savingsSetButton(): string {
  return 'Set savings target';
}
export function savingsOfTarget(amount: string): string {
  return `of ${amount}`;
}
export function savingsToGo(amount: string): string {
  return `${amount} to go`;
}
export function savingsReached(): string {
  return 'Target reached';
}
export function savingsPercent(percent: string): string {
  return `${percent} reached`;
}
export function savingsShort(amount: string): string {
  return `Spent ${amount} more than you earned`;
}
export function savingsEditLabel(): string {
  return 'Edit savings target';
}
export function savingsEditTitle(): string {
  return 'Savings target';
}
export function savingsFieldLabel(): string {
  return 'Save each month';
}
export function savingsHelper(): string {
  return 'Counted as the income minus the expenses of the month. Transfers between your accounts do not count.';
}
export function savingsSaveButton(): string {
  return 'Save target';
}
export function savingsRemoveButton(): string {
  return 'Remove target';
}
export function savingsA11y(saved: string, target: string, percent: string): string {
  return `Saved ${saved} of ${target}, ${percent}`;
}
export function summaryTitle(): string {
  return 'Summary';
}
export function summaryBack(): string {
  return 'Overview';
}
export function summaryOpen(): string {
  return 'See summary';
}
export function summaryTabCurrent(): string {
  return 'Current';
}
export function summaryTabHistory(): string {
  return 'History';
}
export function summaryRangeName(range: 'month' | '3m' | '6m' | 'year'): string {
  return range === 'month' ? 'This month' : range === '3m' ? '3 months' : range === '6m' ? '6 months' : '1 year';
}
export function summaryMonths(count: number): string {
  return `${count} months`;
}
export function summaryNet(): string {
  return 'Net total';
}
export function summaryIncome(): string {
  return 'Income';
}
export function summaryExpense(): string {
  return 'Expenses';
}
export function summaryCorrection(): string {
  return 'Balance correction';
}
export function summaryRunningTitle(): string {
  return 'Net total over time';
}
export function summaryRunningA11y(from: string, to: string, end: string): string {
  return `Net total from ${from} to ${to}, ending at ${end}`;
}
export function summaryWhereTitle(): string {
  return 'Where it went';
}
export function summaryNoSub(): string {
  return 'No sub-category';
}
export function summaryCategoryA11y(name: string, percent: string, amount: string): string {
  return `${name}, ${percent}, ${amount}`;
}
export function summaryNoSpending(): string {
  return 'No expenses in this period.';
}
export function summaryHeatTitle(): string {
  return 'Spending calendar';
}
export function summaryHeatPick(): string {
  return 'Tap a day to see what was spent.';
}
export function summaryHeatDay(date: string, amount: string): string {
  return `${date}: ${amount}`;
}
export function summaryHeatPrev(): string {
  return 'Previous month';
}
export function summaryHeatNext(): string {
  return 'Next month';
}
export function summaryWeekday(index: number): string {
  return ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'][index];
}
export function summaryAllAccounts(): string {
  return 'All accounts';
}
export function summaryHistoryTitle(): string {
  return 'Income and expenses';
}
export function summaryHistoryA11y(values: string): string {
  return `Income and expenses per month: ${values}`;
}
export function summaryHistoryMonthValues(month: string, income: string, expense: string): string {
  return `${month} income ${income}, expenses ${expense}`;
}
export function summaryPartialNote(): string {
  return '* This month is not over yet.';
}
export function summaryEmpty(): string {
  return 'No records in this period.';
}

export const removeConfirmLabel = () => `Delete`;
export const removeRowLabel = (name: string) => `Delete ${name}`;
export const removeTitle = (name: string) => `Delete ${name}?`;
export const removeMoveTitle = () => `Move its records to`;
export const removeMoveSubtitle = (name: string) => `Choose where the records of ${name} go`;
export const removeFailed = () => `Couldn't delete. Nothing was changed.`;
export const catRemoveBody = (records: number, fixed: number, budgets: number, to: string | null) =>
  [
    to ? `Moving to ${to}: ${records} transactions and ${fixed} fixed expenses.` : '',
    budgets > 0 ? `Its budgets (${budgets}) are removed.` : '',
    `Its sub-categories are removed too. This can't be undone.`,
  ].filter(Boolean).join(' ');
export const catRemoveNoReplacement = () => `Add or restore another category of this kind first.`;
export const accArchiveButton = () => `Archive account`;
export const accArchiveTitle = (name: string) => `Archive ${name}?`;
export const accArchiveBody = () => `It leaves the lists and pickers. Its history stays and its balance still counts in your net worth. You can restore it from the Accounts tab.`;
export const accArchiveConfirm = () => `Archive`;
export const accArchiveBlockedTitle = () => `Cannot archive yet`;
export const accArchiveBlockedFixed = () => `A fixed expense still uses this account. Change its account or stop it first.`;
export const accArchiveBlockedGoal = () => `A goal follows this account. Change or delete the goal first.`;
export const accArchivedRow = (count: number) => `Archived accounts (${count})`;
export const accArchivedStill = (amount: string) => `${amount} still counts in your net worth`;
export const accArchivedTitle = () => `Archived accounts`;
export const accArchivedIntro = () => `These accounts are hidden from lists and pickers. Their balances still count in your net worth until you delete them.`;
export const accRestore = () => `Restore`;
export const accRestoreLabel = (name: string) => `Restore ${name}`;
export const accRemoveEmptyBody = (amount: string) => `It has no records. Its opening balance of ${amount} leaves your net worth. This can't be undone.`;
export const accRemoveMoveBody = (records: number, transfers: number, to: string) =>
  [
    `Its records (${records}) and its balance move to ${to}, so your net worth does not change.`,
    transfers > 0 ? `Transfers between the two accounts (${transfers}) are removed.` : '',
    `This can't be undone.`,
  ].filter(Boolean).join(' ');
export const accRemoveNoReplacement = () => `Add or restore another rupiah account first.`;

export const importCheckButton = () => `Check reading`;
export const importCheckTitle = () => `What MONO sees now`;
export const importCheckHint = () => `No message text is shown or saved. If something looks wrong, send a screenshot of this box.`;
export const importCheckAccess = (on: boolean) => `Notification access: ${on ? 'on' : 'OFF'}`;
export const importCheckService = (on: boolean) => `Reader service: ${on ? 'connected' : 'NOT connected'}`;
export const importCheckApps = (names: string) => `Switched on: ${names || 'none. Turn the bank app on above.'}`;
export const importCheckShadeNone = () => `Nothing from BCA or a switched-on app is in the notification bar. Make a transaction, leave its notification there, then check again.`;
export const importCheckShadeEntry = (pkg: string, status: string) => `In the bar, ${pkg}: ${status}`;
export const importCheckRead = () => `readable`;
export const importCheckSkipNotOn = () => `ignored, this app is not switched on`;
export const importCheckSkipGroup = () => `ignored, a group summary`;
export const importCheckSkipOngoing = () => `ignored, an ongoing notification`;
export const importCheckSkipNoText = () => `no text MONO can read`;
export const notifReviewHeader = () => `Waiting for review`;
export const notifReviewAll = (count: number) => `Review all (${count})`;
export const importNoticeTitle = () => `Transaction to review`;
export const importNoticeBody = (app: string) => `${app}: tap to check it before it is saved.`;
export const importNoticeChannel = () => `Transactions to review`;

export const debtsTitle = () => `Debts`;
export const debtsMoreSub = () => `Money lent and borrowed`;
export const debtsOwedToMe = () => `Owed to you`;
export const debtsIOwe = () => `You owe`;
export const debtsSettled = () => `Settled`;
export const debtsEmptyTitle = () => `No debts yet`;
export const debtsEmptyBody = () => `Record money you lend or borrow. Your balances change, but it never counts as income or expense.`;
export const debtsAdd = () => `Add debt`;
export const debtsLoadError = () => `Debts could not be loaded.`;
export const debtNewTitle = () => `New debt`;
export const debtLent = () => `I lent`;
export const debtBorrowed = () => `I borrowed`;
export const debtPersonLabel = (lent: boolean): string => (lent ? `Who borrows it` : `Who lends it`);
export const debtPersonPlaceholder = () => `Name`;
export const debtAccountLabel = (leaves: boolean): string => (leaves ? `From account` : `Into account`);
export const debtPickAccount = () => `Choose an account`;
export const debtDateLabel = () => `Date`;
export const debtDueLabel = () => `Due date (optional)`;
export const debtDueNone = () => `Not set`;
export const debtDueClear = () => `Remove due date`;
export const debtNoteLabel = () => `Note (optional)`;
export const debtSave = () => `Save`;
export const debtAccountNameFor = (lent: boolean, person: string) => (lent ? `Loan to ${person}` : `Loan from ${person}`);
export const debtMoveText = (lent: boolean, repayment: boolean, person: string) =>
  repayment ? (lent ? `Paid back by ${person}` : `Paid back to ${person}`) : (lent ? `Lent to ${person}` : `Borrowed from ${person}`);
export const debtRemaining = () => `Remaining`;
export const debtOfTotal = (total: string) => `of ${total}`;
export const debtDueOn = (date: string) => `Due ${date}`;
export const debtOverdue = (date: string) => `Overdue since ${date}`;
export const debtPaidOff = () => `Paid off`;
export const debtPayTitle = (lent: boolean): string => (lent ? `Record money received` : `Record a payment`);
export const debtPayButton = () => `Save payment`;
export const debtHistory = () => `History`;
export const debtDelete = () => `Delete this debt`;
export const debtDeleteTitle = () => `Delete this debt?`;
export const debtDeleteBody = () => `The loan and its payments are removed, and your balances go back to how they would be without it. This can't be undone.`;
export const debtNotFound = () => `This debt no longer exists.`;
export const debtErrorText = (code: string): string => {
  switch (code) {
    case 'person_required': return `Enter a name (30 characters at most).`;
    case 'amount_required': return `Enter an amount.`;
    case 'account_required': return `Choose an account.`;
    case 'future_date': return `The date cannot be after today.`;
    case 'before_opening_date': return `The date is before the account or the loan started.`;
    case 'insufficient_balance': return `The account does not have enough money for this.`;
    case 'more_than_owed': return `That is more than what remains.`;
    case 'due_before_start': return `The due date is before the loan.`;
    default: return `Couldn't save. Nothing was changed.`;
  }
};

export const achievementsTitle = () => `Streak and achievements`;
export const achievementsMoreSub = () => `Days in a row and 30 badges`;
const BADGES: readonly (readonly [string, string])[] = [
  ['First step', 'Record your first transaction.'],
  ['Fifty days', 'Record on 50 different days.'],
  ['Perfect month', 'Record on every day of a month.'],
  ['On a roll', 'Reach a 3-day streak.'],
  ['A whole year', 'Reach a 365-day streak.'],
  ['One week', 'Reach a 7-day streak.'],
  ['Two weeks', 'Reach a 14-day streak.'],
  ['One month', 'Reach a 30-day streak.'],
  ['Two months', 'Reach a 60-day streak.'],
  ['Hundred days', 'Reach a 100-day streak.'],
  ['Growing', 'End a month with a higher net worth than the month before.'],
  ['Momentum', 'Net worth up three months in a row.'],
  ['Goal reached', 'Complete a financial goal.'],
  ['Target saver', 'Meet your savings target in a finished month.'],
  ['First savings', 'Finish a month with more income than spending.'],
  ['Organised', 'Keep 3 accounts.'],
  ['Collector', 'Keep 5 accounts.'],
  ['Safe keeping', 'Make a backup.'],
  ['Planner', 'Set a budget.'],
  ['Hundred records', 'Record 100 transactions.'],
  ['Bookkeeper', 'Record 500 transactions.'],
  ['Ten million', 'Reach a net worth of Rp10.000.000.'],
  ['Hundred million', 'Reach a net worth of Rp100.000.000.'],
  ['Within budget', 'Finish a month with no budget over.'],
  ['Settled', 'Pay off a debt.'],
  ['Master', 'Earn 20 other badges.'],
  ['On target', 'Stay within the monthly limit 3 months in a row.'],
  ['One year together', 'Have a record from a year ago.'],
  ['Thousand records', 'Record 1.000 transactions.'],
  ['Half saved', "Save half of a month's income."],
];
export const achievementName = (id: number): string => BADGES[id - 1][0];
export const achievementText = (id: number): string => BADGES[id - 1][1];
export const achievementsCount = (earned: number, total: number) => `${earned} / ${total} badges`;
export const achievementEarned = () => `Earned`;
export const achievementLocked = () => `Locked`;
export const streakDays = (days: number): string => `${days}-day streak`;
export const streakLongest = (days: number) => `Longest: ${days}`;
export const streakTodayDone = () => `Recorded today.`;
export const streakTodayOpen = () => `Record today to keep it going.`;
export const streakLabel = (days: number, done: boolean) => `Streak ${days}. ${done ? 'Recorded today.' : 'Record today to keep it going.'}`;
export const streakWeek = () => `Last 7 days`;
export const streakDayLabel = (date: string, recorded: boolean) => `${date}: ${recorded ? 'recorded' : 'no record'}`;
export const achievementsLoadError = () => `Achievements could not be loaded.`;

export const portfolioTitle = () => `Portfolio`;
export const portfolioMoreSub = () => `Stocks: buy, sell, dividends`;
export const portfolioMarketValue = () => `Market value`;
export const portfolioMarketValueEstimate = () => `Market value (estimate)`;
export const portfolioUnrealizedNote = () => `unrealized`;
export const portfolioInvested = () => `Invested`;
export const portfolioOtherSlice = () => `Other`;
export const portfolioAllocationA11y = (parts: string) => `Allocation: ${parts}`;
export const portfolioPricesUpdated = () => `Prices updated`;
export const portfolioPricesOld = () => `Prices not updated`;
export const priceSourceName = (source: 'yahoo' | 'manual') => source === 'manual' ? 'manual' : 'Yahoo';
export const portfolioNoPrices = () => `No prices yet`;
export const portfolioStaleWarning = (days: number) => `Prices are ${days} days old, so the market value can be off.`;
export const portfolioEditPrices = () => `Edit`;
export const portfolioRefresh = () => `Update`;
export const portfolioRefreshing = () => `Updating...`;
export const tradeBuyLabel = () => `Buy`;
export const tradeSellLabel = () => `Sell`;
export const tradeDividendLabel = () => `Dividend`;
export const portfolioYourStocks = () => `Your stocks`;
export const portfolioStocks = (count: number) => `${count} ${count === 1 ? 'stock' : 'stocks'}`;
export const portfolioLots = (qty: string) => `${qty} ${qty === '1' ? 'lot' : 'lots'}`;
export const portfolioShares = (qty: string) => `${qty} ${qty === '1' ? 'share' : 'shares'}`;
export const portfolioOldTag = () => `old`;
export const portfolioDividendsYear = (year: string) => `Dividends ${year}`;
export const portfolioDividendsSummary = (count: number, code: string, date: string) => `${count} ${count === 1 ? 'payment' : 'payments'} · last ${code}, ${date}`;
export const portfolioFootnote = () => `Stock value is shares × the latest price, from Yahoo Finance (can be delayed) or typed by you. Buying and selling are not counted as expense or income.`;
export const portfolioNetWorthLabel = () => `In net worth`;
export const portfolioModeMarket = () => `Market value`;
export const portfolioModeCost = () => `Invested`;
export const portfolioModeOff = () => `Not counted`;
export const portfolioModeHelp = () => `Not counted leaves only cash and accounts, so buying a stock lowers net worth.`;
export const portfolioIncomplete = () => `Some stocks are not counted: no exchange rate for their currency yet.`;
export const portfolioAll = () => `All`;
export const portfolioNew = () => `New portfolio`;
export const portfolioName = () => `Name`;
export const portfolioNamePlaceholder = () => `e.g. Stockbit, US broker`;
export const portfolioSave = () => `Save`;
export const portfolioDefaultName = () => `Portfolio`;
export const portfolioMenu = (name: string) => `${name} options`;
export const portfolioRename = () => `Rename`;
export const portfolioCountInAll = () => `Counted in All`;
export const portfolioNotCountedInAll = () => `Left out of All`;
export const portfolioDelete = () => `Delete portfolio`;
export const portfolioDeleteTitle = (name: string) => `Delete ${name}?`;
export const portfolioDeleteBody = () => `Its stocks and the money records they made are removed, so account balances go back to what they were without them. This can\'t be undone.`;
export const portfolioInvestAccountName = (name: string) => `Stocks ${name}`;
export const portfolioEmptyTitle = () => `No stocks yet`;
export const portfolioEmptyBody = () => `Record your first purchase. The money leaves the account you pick, and the value follows the latest price.`;
export const portfolioEmptyAction = () => `Record a purchase`;
export const portfolioAddRecordA11y = () => `Record a stock trade`;
export const stockLastPrice = () => `Last price`;
export const stockRecordedOn = (date: string, source: string) => `Recorded ${date} · ${source}`;
export const stockChartA11y = (code: string, from: string, to: string) => `${code} price from ${from} to ${to}`;
export const stockChartYahoo = () => `Prices from Yahoo Finance, may be delayed. Times are the exchange's.`;
export const stockChartSaved = () => `Saved closing prices. Candles need a connection.`;
export const stockChartLoading = () => `Getting prices…`;
export const stockChartNoData = () => `No prices for this range.`;
export const stockChartLine = () => `Line`;
export const stockChartCandle = () => `Candle`;
export const stockRangeLabel = (range: '1D' | '1W' | '1M' | '1Y') => range;
export const stockPastRange = (range: '1D' | '1W' | '1M' | '1Y') => ({ '1D': 'past day', '1W': 'past week', '1M': 'past month', '1Y': 'past year' })[range];
export const stockCandleValues = (open: string, high: string, low: string, close: string): [string, string] => [`O ${open}  H ${high}`, `L ${low}  C ${close}`];
export const stockCandleDetail = (open: string, high: string, low: string) => `Open ${open} · High ${high} · Low ${low}`;
export const stockChartManual = () => `From the prices you recorded, not market data.`;
export const stockHoldings = () => `Holdings`;
export const stockQuantity = () => `Quantity`;
export const stockAverage = () => `Average buy`;
export const stockPerShare = () => `per share`;
export const stockUnrealized = () => `Unrealized`;
export const stockRealized = () => `Realized`;
export const stockSoldNote = (qty: string) => `from ${qty} sold`;
export const stockHistory = () => `History`;
export const stockRecords = (count: number) => `${count} ${count === 1 ? 'record' : 'records'}`;
export const stockTradeTitle = (kind: 'open' | 'buy' | 'sell' | 'dividend', qty: string) => kind === 'buy' ? `Buy ${qty}` : kind === 'sell' ? `Sell ${qty}` : kind === 'open' ? `Already owned ${qty}` : 'Dividend';
export const stockTradeAt = (price: string, account: string | null) => `@ ${price}${account ? ` · ${account}` : ''}`;
export const stockDividendDetail = (perShare: string, shares: string) => `${perShare} × ${shares}`;
export const stockTradeDeleteA11y = (title: string) => `${title}. Press to delete this record.`;
export const stockFootnote = () => `Average buy is a weighted average. Fees are recorded separately as expenses.`;
export const stockDelete = () => `Remove this stock`;
export const stockDeleteTitle = (code: string) => `Remove ${code}?`;
export const stockDeleteBody = () => `Its history and the money records it made are removed, so account balances go back. This can\'t be undone.`;
export const tradeDeleteTitle = () => `Delete this record?`;
export const tradeDeleteBody = () => `The money records it made are removed too, and balances go back.`;
export const stockGone = () => `This stock is no longer in the portfolio.`;
export const stockMenu = () => `Stock options`;
export const tradeTitle = () => `Record stock`;
export const tradeStock = () => `Stock`;
export const tradePickStock = () => `Choose a stock`;
export const tradeHeld = (qty: string) => `You hold ${qty}`;
export const tradeAvailable = (qty: string) => `Available ${qty}`;
export const tradeQuantity = () => `Quantity`;
export const tradeLotUnit = () => `lots`;
export const tradeShareUnit = () => `shares`;
export const tradeLess = () => `One less`;
export const tradeMore = () => `One more`;
export const tradePricePerShare = () => `Price per share`;
export const tradeLastPrice = (price: string) => `last price ${price}`;
export const tradeAll = (qty: string) => `All ${qty}`;
export const tradeFee = () => `Fee`;
export const tradeDate = () => `Date`;
export const tradeSource = () => `Pay from`;
export const tradeDestination = () => `Money goes to`;
export const tradeChooseAccount = () => `Choose an account`;
export const tradeBalanceAfter = (balance: string) => `Balance after: ${balance}`;
export const tradeOwned = () => `I already owned these (no money moves)`;
export const tradeDividendPerShare = () => `Dividend per share`;
export const tradeTax = () => `Tax withheld · optional`;
export const tradeRupiahTotal = () => `Total in rupiah`;
export const tradeRupiahHelp = () => `Filled from the latest rate. Change it to what your broker charged.`;
export const tradeNoRate = (code: string) => `No rate for ${code} yet. Type the rupiah total.`;
export const tradeSummaryBuy = () => `Purchase value`;
export const tradeSummarySell = () => `Sale value`;
export const tradeSummaryFee = (percent: string | null) => `Fee${percent ? ` ${percent}` : ''}`;
export const tradeSummaryTax = () => `Tax`;
export const tradeTotalOut = () => `Total out`;
export const tradeTotalIn = () => `Total in`;
export const tradeNewAverage = () => `New average buy`;
export const tradeFromAverage = (average: string) => `from ${average}`;
export const tradeRealized = () => `Realized profit`;
export const tradeRealizedNote = (shares: string, price: string, average: string, left: string) => `${shares} × (${price} − ${average}) · ${left} left`;
export const tradeDividendLine = (shares: string, perShare: string) => `Dividend ${shares} × ${perShare}`;
export const tradeDividendInfo = () => `Recorded as income in the Investment category; it does not change what the stock cost.`;
export const tradeSellHint = () => `You cannot sell more than you hold.`;
export const tradeOnlyHave = (qty: string) => `Only ${qty} held`;
export const tradeFillPrice = () => `Enter a price`;
export const tradeSaveBuy = () => `Save purchase`;
export const tradeSaveSell = () => `Save sale`;
export const tradeSaveDividend = () => `Save dividend`;
export const tradeSaveOwned = () => `Save holding`;
export const tradePortfolio = () => `Portfolio`;
export const tradeDescription = (kind: 'buy' | 'sell' | 'dividend', qty: string, code: string) => kind === 'buy' ? `Buy ${qty} ${code}` : kind === 'sell' ? `Sell ${qty} ${code}` : `Dividend ${code}`;
export const tradeFeeDescription = (code: string) => `Fee ${code}`;
export const pickTitle = () => `Choose a stock`;
export const pickSearchPlaceholder = () => `Search a name or code`;
export const pickSearchGo = () => `Search`;
export const pickClear = () => `Clear search`;
export const pickNoMatch = () => `Nothing found.`;
export const pickSearching = () => `Searching...`;
export const pickHeld = (qty: string) => `Held ${qty}`;
export const pickManualTitle = () => `Code not listed?`;
export const pickManualSub = () => `Add it with a code and a name`;
export const pickManualCode = () => `Code`;
export const pickManualName = () => `Name`;
export const pickMarketIdx = () => `Indonesia (IDX)`;
export const pickMarketUs = () => `United States`;
export const pickManualUse = () => `Use this stock`;
export const pricesTitle = () => `Update prices`;
export const pricesSub = () => `Type the closing price per share. No internet needed.`;
export const pricesDate = (date: string) => `Price date · ${date}`;
export const pricesPrevious = (price: string) => `Before ${price}`;
export const pricesA11y = (code: string) => `Price of ${code}`;
export const pricesSave = () => `Save prices`;
export const netWorthCashLabel = () => `Cash and accounts`;
export const netWorthInvestLabel = () => `Investments`;
export const portfolioErrorText = (code: string): string => {
  switch (code) {
    case 'name_required': return 'Enter a name (30 characters at most).';
    case 'name_taken': return 'A portfolio with this name already exists.';
    case 'stock_required': return 'Choose a stock first.';
    case 'qty_required': return 'Enter how many.';
    case 'price_required': return 'Enter a price.';
    case 'unknown_currency': return 'MONO does not know this stock\'s currency.';
    case 'account_required': return 'Choose an account.';
    case 'future_date': return 'The date cannot be in the future.';
    case 'before_opening_date': return 'The date is before that account was opened.';
    case 'insufficient_balance': return 'Not enough balance in that account.';
    case 'oversold': return 'That would sell more shares than were held.';
    case 'not_held': return 'You held none of this stock on that date.';
    case 'fee_too_high': return 'The fee or tax is larger than the amount.';
    case 'amount_required': return 'Enter the rupiah total.';
    case 'failed': return 'Could not save. Nothing was changed.';
    case 'offline': return 'No connection. Try again later.';
    case 'rate_limited': return 'The price service asked to slow down. Try again later.';
    case 'not_found': return 'That code was not found.';
    default: return 'The price service did not answer as expected. Try again later.';
  }
};

export const subBudgetsLabel = () => `Sub-categories (optional)`;
export const subBudgetsHelp = () => `A limit inside this budget. Leave empty for none.`;
export const subBudgetsNone = () => `Add sub-categories in Categories to give each its own limit.`;
export const subBudgetsAllocated = (sum: string, limit: string) => `${sum} of ${limit} given to sub-categories`;
export const subBudgetsOver = (amount: string) => `Sub-categories are ${amount} over this budget. Lower one or raise the budget.`;
export const subBudgetsSection = () => `Sub-categories`;
export const portfolioCardEmpty = () => `Record your stocks and watch their value here.`;
export const portfolioCardOpen = () => `Open`;

// Home screen widgets
export const widgetScan = () => `Scan`;
export const widgetRecord = () => `Record`;
export const widgetTransfer = () => `Transfer`;
export const widgetNetWorth = () => `Net worth`;
export const widgetBudget = () => `Budget`;
export const widgetCashFlow = () => `Cash flow`;
export const widgetTransfersExcluded = () => `transfers excluded`;
export const widgetIncome = () => `Income`;
export const widgetExpenses = () => `Expenses`;
export const widgetNet = () => `Net`;
export const widgetUsed = () => `used`;
export const widgetLeft = () => `left`;
export const widgetOverBy = () => `Over by`;
export const widgetNoLimit = () => `No monthly limit`;
export const widgetEmpty = () => `Open MONO to load your figures`;
export const widgetVs = (month: string) => `vs ${month}`;

// Correct an account balance
export const adjustBalanceLabel = () => `Correct balance`;
export const adjustTitle = () => `Correct balance`;
export const adjustNow = () => `Balance in MONO`;
export const adjustActual = () => `Actual balance`;
export const adjustActualHelp = () => `What the bank or wallet app shows now`;
export const adjustSave = () => `Save correction`;
export const adjustNothing = () => `Same as in MONO: nothing to correct`;
export const adjustNote = () => `Saved as a transaction in the balance adjustment category. It shows in Transactions, but not in your budget.`;
export const adjustChanged = () => `The balance changed while this screen was open. Check the difference and save again.`;
export const adjustDescription = () => `Balance correction`;
export const adjustDifference = (kind: 'income' | 'expense', amount: string) => kind === 'income' ? `${amount} more, recorded as income` : `${amount} less, recorded as an expense`;

// Valas chart and one currency pocket
export const valasChartFromFlows = () => `From money added or taken out`;
export const valasChartFromRates = () => `From rates moving`;
export const valasChartFewRates = () => `The line moves when a rate is saved. Update rates (or switch on automatic updates) to follow the currency.`;
export const valasChartIncomplete = () => `A currency with no rate is left out of this line.`;
export const valasChartA11y = (from: string, to: string, first: string, last: string) => `Valas value from ${from} to ${to}: ${first} to ${last}`;
export const valasPocketOpenHint = () => `Opens this currency's chart and details`;
export const pocketChartRate = () => `Rate`;
export const pocketChartValue = () => `Value`;
export const pocketChartAmount = () => `Amount`;
export const pocketChartA11y = (code: string, from: string, to: string, first: string, last: string) => `${code} from ${from} to ${to}: ${first} to ${last}`;
export const pocketRateChange = () => `Rate change`;
export const pocketAboutTitle = (code: string) => `About ${code}`;
export const pocketRateNow = () => `Current rate`;
export const pocketHigh = () => `Highest in range`;
export const pocketLow = () => `Lowest in range`;
export const pocketBought = () => `Your average exchange rate`;
export const pocketBoughtDetail = (idr: string, amount: string) => `${idr} for ${amount}`;
export const pocketConvert = (idr: string) => `${idr} buys about`;
export const pocketMonthIn = (month: string) => `In, ${month}`;
export const pocketMonthOut = (month: string) => `Out, ${month}`;
export const pocketHeldSince = () => `Held since`;
export const pocketRecords = () => `Records`;
export const pocketRatesSaved = () => `Rates saved`;
export const pocketArchived = () => `This currency is archived.`;
export const pocketNotFound = () => `This currency is not in the Valas account.`;
export const valasChartMarket = () => `Daily rates from Yahoo Finance (unofficial, may be delayed), shown only, never saved. Today uses your saved rate.`;
export const notifTestSend = () => `Send a test reminder`;
export const notifTestScheduled = () => `Sent: it arrives in 5 seconds. Leave the app to see it in the notification shade.`;
export const notifTestDenied = () => `Notifications are not allowed for MONO. Allow them in Android settings.`;

// Card picture (Edit account)
export const accCardImageLabel = () => `Card picture`;
export const accCardImagePick = () => `Use my own picture`;
export const accCardImageChange = () => `Change picture`;
export const accCardImageRemove = () => `Use the bank's card again`;
export const accCardImageHelp = () => `Pick any picture; it is cropped to a card's shape. It stays on this phone and is not in backups.`;
export const accCardImageFailed = () => `The picture could not be saved. Try another one.`;
export const accCardImageSaved = () => `Card picture saved`;

// A draft's saved location (AI chat, notification import).
export function aiDraftLocationRemove(): string { return 'Remove'; }
export function aiDraftLocationRemoveA11y(): string { return 'Remove saved location'; }
export function locationAdd(): string { return 'Add location'; }
export function settingsLocationAutoTitle(): string { return 'Include automatic records (AI chat and notifications)'; }
export function settingsLocationAutoSub(): string { return 'The position when you send a chat message, or a recent one when a notification comes in. Never sent to the AI.'; }

// The map (/map, /map/place/[key], /map/places).
export function mapTitle(): string { return 'Map'; }
export function mapPlacesTitle(): string { return 'Places'; }
export function mapKindAll(): string { return 'All'; }
export function mapKindExpense(): string { return 'Spending'; }
export function mapKindIncome(): string { return 'Income'; }
export function mapBackA11y(): string { return 'Back'; }
export function mapBackToMapA11y(): string { return 'Back to the map'; }
export function mapCloseA11y(): string { return 'Close'; }
export function mapA11y(): string { return 'Transaction map with a circle per place. Red is spending, green is income, silver is a group of places.'; }
export function mapSheetCaption(month: string): string { return `${month} · on the map`; }
export function mapLocatedOf(located: number, total: number): string { return `${located} of ${total} transactions`; }
export function mapExpenseLabel(): string { return 'Spending'; }
export function mapIncomeLabel(): string { return 'Income'; }
export function mapSeePlaces(): string { return 'See list of places'; }
export function mapUnlocatedNote(count: number, amount: string): string { return `${count} transactions without a location · ${amount}. Circle size = total at that place.`; }
export function mapCircleNote(): string { return 'Circle size = total at that place.'; }
export function mapLocateMeA11y(): string { return 'Go to my location'; }
export function mapYourPositionA11y(): string { return 'Your position'; }
export function mapPermTitle(): string { return 'Location is off'; }
export function mapPermBody(): string { return 'Older points still show. New transactions won\'t save a location until you allow it.'; }
export function mapPermAllow(): string { return 'Allow location'; }
export function mapPermLater(): string { return 'Later'; }
export function mapEmptyTitle(): string { return 'No transactions with a location yet'; }
export function mapEmptyBody(): string { return 'Turn on "Save location" when you record a transaction. Its point will show up here.'; }
export function mapEmptyAction(): string { return 'Record a transaction'; }
export function mapEmptyFoot(): string { return 'Locations are only kept on your phone.'; }
export function mapOfflineTitle(): string { return 'No internet'; }
export function mapOfflineBody(): string { return 'The base map can\'t load. Your points and figures still show.'; }
export function mapTopPlaces(): string { return 'Top places'; }
export function mapSeeAllPlaces(count: number): string { return `See all ${count} places`; }
export function mapUnnamedPlace(): string { return 'Unnamed place'; }
export function mapPlaceSub(category: string, count: number): string { return `${category} · ${count}×`; }
export function mapPlaceCountOnly(count: number): string { return `${count}×`; }
export function mapPlaceA11y(name: string, amount: string, count: number): string { return `${name}, ${amount}, ${count} transactions`; }
export function mapClusterA11y(count: number, amount: string): string { return `${count} transactions, ${amount}. Tap to zoom in.`; }
export function mapPlaceTotal(): string { return 'Total'; }
export function mapPlaceCount(): string { return 'Transactions'; }
export function mapPlaceAverage(): string { return 'Average'; }
export function mapPlaceTxHeading(): string { return 'Transactions here'; }
export function mapPlaceTxSub(date: string, account: string): string { return `${date} · ${account}`; }
export function mapPlaceMore(count: number, amount: string): string { return `${count} more · ${amount}`; }
export function mapOpenInMaps(): string { return 'Open in maps'; }
export function mapSeeInTransactions(): string { return 'See in Transactions'; }
export function mapPlacesSummary(places: number, count: number): string { return `${places} places · ${count} transactions · largest total first`; }
export function mapNoLocationRow(): string { return 'No location'; }
export function mapNoLocationSub(count: number): string { return `${count} transactions · not on the map`; }
export function mapPlacesFoot(): string { return 'Locations are only kept on your phone and are included in backups.'; }
export function mapPlaceGone(): string { return 'Nothing here in this period.'; }
export function mapAllCategories(): string { return 'All categories'; }
export function mapCategoriesA11y(): string { return 'Filter by category'; }
export function mapSheetCaptionCategory(month: string, category: string): string { return `${month} · ${category}`; }
export function mapSheetCollapseA11y(): string { return 'Show less'; }
export function mapSheetExpandA11y(): string { return 'Show more'; }
export function moreMapTitle(): string { return 'Map'; }
export function moreMapSub(): string { return 'Spending and income by place'; }
export function settingsAboutMapTilesTitle(): string { return 'Map tiles'; }
export function settingsAboutMapTilesSub(): string { return 'The map loads tiles from OpenFreeMap; the area you view may be visible to the provider.'; }

// Overview redesign: the Income | scan | Expense capsule, the round quick actions and the month's expense cards.
export const heroActionIncome = () => `Income`;
export const heroActionExpense = () => `Expense`;
export const quickActionFixed = () => `Fixed`;
export const quickActionSummary = () => `Summary`;
export const quickActionMore = () => `More`;
export const monthExpensesTitle = (month: string) => `${month} expenses`;

// Overview: the balance of the largest accounts, one line each.
export const accountsLinesTitle = () => `Balance by account`;
export const accountsPagerDots = (index: number, count: number) => `Account ${index} of ${count}`;
export const netWorthSubtitle = () => `All accounts together`;
export const portfolioVsInvested = (amount: string) => `vs ${amount} invested`;
export const portfolioChartA11y = (from: string, to: string, start: string, end: string) => `Market value of the stocks from ${from} to ${to}: ${start} to ${end}.`;
