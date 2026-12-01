package expo.modules.monoquickwidget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.widget.RemoteViews
import kotlin.math.min

/**
 * The four home screen widgets. Each is one picture (Draw) with invisible touch areas over it. A tap opens MONO on a link
 * that src/features/widget turns into the screen; the net worth widget's eye hides or shows the figures without opening it.
 */
abstract class MonoWidget : AppWidgetProvider() {
  /** The size in dp to draw at when the launcher does not say. */
  protected abstract val defaultSize: Pair<Int, Int>

  protected abstract fun views(context: Context, store: WidgetStore, widthPx: Int, heightPx: Int): RemoteViews

  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    for (id in ids) draw(context, manager, id)
  }

  override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle?) {
    draw(context, manager, id)
  }

  /** The last widget of this kind was removed: with none left that shows figures, the figures go. */
  override fun onDisabled(context: Context) {
    if (!hasMoneyWidgets(context)) WidgetStore(context).clearSnapshot()
  }

  private fun draw(context: Context, manager: AppWidgetManager, id: Int) {
    try {
      val options = manager.getAppWidgetOptions(id)
      // portrait: the narrowest width and the tallest height the launcher reports
      val width = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH).takeIf { it > 0 } ?: defaultSize.first
      val height = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT).takeIf { it > 0 } ?: defaultSize.second
      // sharp, but never a picture too large to hand to the launcher
      val density = min(context.resources.displayMetrics.density, 1100f / width)
      manager.updateAppWidget(id, views(context, WidgetStore(context), (width * density).toInt(), (height * density).toInt()))
    } catch (_: Throwable) {
      // A widget that cannot be drawn keeps its last picture; nothing is logged.
    }
  }

  protected fun layout(context: Context, layout: Int, picture: Bitmap, description: String): RemoteViews {
    val views = RemoteViews(context.packageName, layout)
    views.setImageViewBitmap(R.id.mono_widget_picture, picture)
    views.setContentDescription(R.id.mono_widget_picture, description)
    return views
  }

  protected fun open(context: Context, action: String): PendingIntent {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse("monofinance://widget/$action"))
      .setPackage(context.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    return PendingIntent.getActivity(context, action.hashCode(), intent, FLAGS)
  }

  companion object {
    val FLAGS = PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= 23) PendingIntent.FLAG_IMMUTABLE else 0)
    private val MONEY = listOf(NetWorthWidget::class.java, BudgetWidget::class.java, CashFlowWidget::class.java)

    private fun idsOf(context: Context, kind: Class<*>): IntArray =
      AppWidgetManager.getInstance(context)?.getAppWidgetIds(ComponentName(context, kind)) ?: IntArray(0)

    fun hasMoneyWidgets(context: Context): Boolean = MONEY.any { idsOf(context, it).isNotEmpty() }

    /** Draws every widget again (new words or figures). */
    fun refreshAll(context: Context) {
      val manager = AppWidgetManager.getInstance(context) ?: return
      for (widget in listOf(QuickWidget(), NetWorthWidget(), BudgetWidget(), CashFlowWidget())) {
        val ids = idsOf(context, widget.javaClass)
        if (ids.isNotEmpty()) widget.onUpdate(context, manager, ids)
      }
    }
  }
}

/** Quick actions, 4×1: Record, Transfer, Scan. */
class QuickWidget : MonoWidget() {
  override val defaultSize = 320 to 73

  override fun views(context: Context, store: WidgetStore, widthPx: Int, heightPx: Int): RemoteViews {
    val labels = listOf(store.word("record", "Record"), store.word("transfer", "Transfer"), store.word("scan", "Scan"))
    val views = layout(context, R.layout.mono_widget_actions, Draw.actions(context, widthPx, heightPx, labels), "MONO")
    views.setContentDescription(R.id.mono_widget_first, store.word("record_a11y", labels[0]))
    views.setContentDescription(R.id.mono_widget_second, labels[1])
    views.setContentDescription(R.id.mono_widget_third, store.word("scan_a11y", labels[2]))
    views.setOnClickPendingIntent(R.id.mono_widget_first, open(context, "add"))
    views.setOnClickPendingIntent(R.id.mono_widget_second, open(context, "transfer"))
    views.setOnClickPendingIntent(R.id.mono_widget_third, open(context, "scan"))
    return views
  }
}

/** Net worth, 2×2: the figure, its change, the last months, the eye and +. */
class NetWorthWidget : MonoWidget() {
  override val defaultSize = 156 to 156

  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == TOGGLE) {
      WidgetStore(context).toggleHidden()
      refreshAll(context)
      return
    }
    super.onReceive(context, intent)
  }

  override fun views(context: Context, store: WidgetStore, widthPx: Int, heightPx: Int): RemoteViews {
    val data = store.snapshot()
    val title = store.word("net_title", "Net worth")
    val hint = store.word("empty", EMPTY)
    val hidden = store.hidden()
    val picture = if (data == null) Draw.empty(context, widthPx, heightPx, 312f, title, hint) else Draw.netWorth(context, widthPx, heightPx, data, hidden)
    val description = data?.optJSONObject(if (hidden) "hidden" else "shown")?.optString("netA11y") ?: "$title. $hint"
    val views = layout(context, R.layout.mono_widget_net, picture, description)
    val eye = Intent(context, NetWorthWidget::class.java).setAction(TOGGLE)
    views.setOnClickPendingIntent(R.id.mono_widget_picture, open(context, "home"))
    views.setOnClickPendingIntent(R.id.mono_widget_first, PendingIntent.getBroadcast(context, 0, eye, FLAGS))
    views.setOnClickPendingIntent(R.id.mono_widget_second, open(context, "add"))
    return views
  }

  companion object {
    private const val TOGGLE = "expo.modules.monoquickwidget.TOGGLE_AMOUNTS"
  }
}

/** This month's budget, 2×2: how much of the monthly limit is used, as a ring. */
class BudgetWidget : MonoWidget() {
  override val defaultSize = 156 to 156

  override fun views(context: Context, store: WidgetStore, widthPx: Int, heightPx: Int): RemoteViews {
    val data = store.snapshot()
    val title = store.word("budget_title", "Budget")
    val hint = store.word("empty", EMPTY)
    val hidden = store.hidden()
    val picture = if (data == null) Draw.empty(context, widthPx, heightPx, 312f, title, hint) else Draw.budget(context, widthPx, heightPx, data, hidden)
    val description = data?.optJSONObject(if (hidden) "hidden" else "shown")?.optString("budgetA11y") ?: "$title. $hint"
    val views = layout(context, R.layout.mono_widget_plain, picture, description)
    views.setOnClickPendingIntent(R.id.mono_widget_picture, open(context, "budget"))
    return views
  }
}

/** Cash flow, 4×2: this month's income, expenses and net, and the last months as bars. */
class CashFlowWidget : MonoWidget() {
  override val defaultSize = 320 to 156

  override fun views(context: Context, store: WidgetStore, widthPx: Int, heightPx: Int): RemoteViews {
    val data = store.snapshot()
    val title = store.word("flow_title", "Cash flow")
    val hint = store.word("empty", EMPTY)
    val hidden = store.hidden()
    val picture = if (data == null) Draw.empty(context, widthPx, heightPx, 650f, title, hint) else Draw.cashFlow(context, widthPx, heightPx, data, hidden)
    val description = data?.optJSONObject(if (hidden) "hidden" else "shown")?.optString("flowA11y") ?: "$title. $hint"
    val views = layout(context, R.layout.mono_widget_plain, picture, description)
    views.setOnClickPendingIntent(R.id.mono_widget_picture, open(context, "reports"))
    return views
  }
}

private const val EMPTY = "Open MONO to load your figures"
