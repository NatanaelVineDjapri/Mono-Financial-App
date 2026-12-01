// The JavaScript side of the home screen widget (modules/quick-widget): the widget cannot read the app's dictionaries, so
// it is given its words. Safe where the native module is not there (Jest, an older build).
import { requireOptionalNativeModule } from 'expo';

import { addMenuAiAccessibilityLabel, addMenuManualAccessibilityLabel, addMenuScanAccessibilityLabel, widgetAdd, widgetAi, widgetScan } from '@/i18n';

const native = requireOptionalNativeModule<{ setWords(words: Record<string, string>): void }>('MonoQuickWidget');

export function syncQuickWidgetWords(): void {
  try {
    native?.setWords({
      scan_label: widgetScan(),
      scan_a11y: addMenuScanAccessibilityLabel(),
      ai_label: widgetAi(),
      ai_a11y: addMenuAiAccessibilityLabel(),
      add_label: widgetAdd(),
      add_a11y: addMenuManualAccessibilityLabel(),
    });
  } catch {
    // The widget keeps the words it has.
  }
}
