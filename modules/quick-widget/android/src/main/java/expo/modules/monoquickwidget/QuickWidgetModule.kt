package expo.modules.monoquickwidget

import android.content.Context
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** The bridge to JavaScript: only the widget's words, in the app's language. */
class QuickWidgetModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext) { "React context lost" }

  override fun definition() = ModuleDefinition {
    Name("MonoQuickWidget")

    // keys: scan_label, scan_a11y, ai_label, ai_a11y, add_label, add_a11y
    Function("setWords") { words: Map<String, String> ->
      val edit = context.getSharedPreferences(QuickWidget.PREFS, Context.MODE_PRIVATE).edit()
      for ((key, value) in words) edit.putString(key, value)
      edit.apply()
      QuickWidget.refresh(context)
    }
  }
}
