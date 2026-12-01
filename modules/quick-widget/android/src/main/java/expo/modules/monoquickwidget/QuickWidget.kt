package expo.modules.monoquickwidget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.widget.RemoteViews

/**
 * The home screen widget: Scan, AI chat and Add, the same three choices as the + button. It shows no amount, name or
 * anything else from the database; a tap only opens MONO on a link that src/features/widget turns into the screen.
 */
class QuickWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    val views = views(context)
    for (id in ids) manager.updateAppWidget(id, views)
  }

  companion object {
    const val PREFS = "mono_quick_widget"

    private class Button(val view: Int, val label: Int, val key: String, val link: String, val request: Int)

    private val buttons = listOf(
      Button(R.id.mono_widget_scan, R.id.mono_widget_scan_label, "scan", "monofinance://widget/scan", 1),
      Button(R.id.mono_widget_ai, R.id.mono_widget_ai_label, "ai", "monofinance://widget/ai", 2),
      Button(R.id.mono_widget_add, R.id.mono_widget_add_label, "add", "monofinance://widget/add", 3),
    )

    /** Draws every widget again (the app's words changed). */
    fun refresh(context: Context) {
      val manager = AppWidgetManager.getInstance(context) ?: return
      val ids = manager.getAppWidgetIds(ComponentName(context, QuickWidget::class.java))
      if (ids.isEmpty()) return
      val views = views(context)
      for (id in ids) manager.updateAppWidget(id, views)
    }

    private fun views(context: Context): RemoteViews {
      val views = RemoteViews(context.packageName, R.layout.mono_quick_widget)
      val words = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      val flags = PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= 23) PendingIntent.FLAG_IMMUTABLE else 0)
      for (button in buttons) {
        // the words the app gave; before that, the layout's own English ones stay
        words.getString(button.key + "_label", null)?.let { views.setTextViewText(button.label, it) }
        words.getString(button.key + "_a11y", null)?.let { views.setContentDescription(button.view, it) }
        val open = Intent(Intent.ACTION_VIEW, Uri.parse(button.link))
          .setPackage(context.packageName)
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        views.setOnClickPendingIntent(button.view, PendingIntent.getActivity(context, button.request, open, flags))
      }
      return views
    }
  }
}
