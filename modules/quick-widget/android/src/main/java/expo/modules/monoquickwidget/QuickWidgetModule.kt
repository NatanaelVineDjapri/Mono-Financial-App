package expo.modules.monoquickwidget

import android.content.Context
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** The bridge to JavaScript: the widgets' words, and their figures when a widget that shows figures is placed. */
class QuickWidgetModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext) { "React context lost" }

  override fun definition() = ModuleDefinition {
    Name("MonoQuickWidget")

    Function("setWords") { words: Map<String, String> ->
      WidgetStore(context).setWords(words)
      MonoWidget.refreshAll(context)
    }

    Function("hasMoneyWidgets") { MonoWidget.hasMoneyWidgets(context) }

    Function("setSnapshot") { json: String ->
      WidgetStore(context).setSnapshot(json)
      MonoWidget.refreshAll(context)
    }
  }
}
