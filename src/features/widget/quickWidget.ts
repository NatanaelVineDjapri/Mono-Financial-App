// The JavaScript side of the home screen widgets (modules/quick-widget): they cannot read the database or the app's
// dictionaries, so they are given their words and, when a widget with figures is on the home screen, a snapshot of the
// figures. Safe where the native module is not there (Jest, an older build).
import { requireOptionalNativeModule } from 'expo';

import {
  addMenuManualAccessibilityLabel,
  addMenuScanAccessibilityLabel,
  widgetBudget,
  widgetCashFlow,
  widgetEmpty,
  widgetNetWorth,
  widgetRecord,
  widgetScan,
  widgetTransfer,
} from '@/i18n';

interface NativeWidgets {
  setWords(words: Record<string, string>): void;
  hasMoneyWidgets(): boolean;
  setSnapshot(json: string): void;
}

const native = requireOptionalNativeModule<NativeWidgets>('MonoQuickWidget');

export const widgetsAvailable: boolean = native != null;

function safe<T>(fn: (m: NativeWidgets) => T, fallback: T): T {
  if (!native) return fallback;
  try {
    return fn(native);
  } catch {
    return fallback; // the widget keeps what it has
  }
}

export const hasMoneyWidgets = () => safe(m => m.hasMoneyWidgets(), false);
export const setWidgetSnapshot = (json: string) => safe(m => m.setSnapshot(json), undefined);

export function syncQuickWidgetWords(): void {
  safe(
    m =>
      m.setWords({
        record: widgetRecord(),
        record_a11y: addMenuManualAccessibilityLabel(),
        transfer: widgetTransfer(),
        scan: widgetScan(),
        scan_a11y: addMenuScanAccessibilityLabel(),
        empty: widgetEmpty(),
        net_title: widgetNetWorth(),
        budget_title: widgetBudget(),
        flow_title: widgetCashFlow(),
      }),
    undefined,
  );
}
