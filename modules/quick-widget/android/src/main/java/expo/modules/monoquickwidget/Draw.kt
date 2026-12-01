package expo.modules.monoquickwidget

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.DashPathEffect
import android.graphics.LinearGradient
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.SweepGradient
import android.graphics.Typeface
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import kotlin.math.max
import kotlin.math.min

/**
 * The widgets are drawn as pictures, after the owner's mockup, with the app's own IBM Plex Sans: a widget's native views
 * cannot draw the ring, the lines or the font. All sizes are in the mockup's units; the canvas is scaled to the widget,
 * and what is anchored to the right or bottom edge follows the widget's real shape.
 */
object Draw {
  private val CARD = Color.parseColor("#171717")
  private val BORDER = Color.parseColor("#2B2B2B")
  private val SURFACE = Color.parseColor("#111111")
  private val TEXT = Color.parseColor("#F5F5F5")
  private val SECOND = Color.parseColor("#A3A3A3")
  private val SILVER = Color.parseColor("#C7CDD6")
  private val SILVER_DIM = Color.parseColor("#5E6570")
  private val DARK = Color.parseColor("#0A0A0A")
  private val POSITIVE = Color.parseColor("#4ADE80")
  private val NEGATIVE = Color.parseColor("#FF6B6B")

  // ---- fonts: the very files the app bundles (res/raw), copied once to the cache
  private val fonts = HashMap<String, Typeface>()

  private fun font(context: Context, weight: String): Typeface = fonts.getOrPut(weight) {
    try {
      val name = "node_modules_expogooglefonts_ibmplexsans_${weight}_ibmplexsans_$weight"
      val id = context.resources.getIdentifier(name, "raw", context.packageName)
      val file = File(context.cacheDir, "mono_widget_$weight.ttf")
      if (!file.exists() || file.length() == 0L) context.resources.openRawResource(id).use { input -> file.outputStream().use { input.copyTo(it) } }
      Typeface.createFromFile(file)
    } catch (_: Throwable) {
      if (weight == "400regular") Typeface.DEFAULT else Typeface.DEFAULT_BOLD
    }
  }

  private class Pen(val context: Context, val canvas: Canvas) {
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG)

    fun type(size: Float, color: Int, weight: String = "400regular"): Paint = paint.apply {
      reset()
      isAntiAlias = true
      textSize = size
      this.color = color
      typeface = font(context, weight)
      fontFeatureSettings = "tnum"
    }

    /** Text at a baseline; `anchor` 0 starts there, 1 ends there, 0.5 is centred. It shrinks rather than being cut. */
    fun text(value: String, x: Float, y: Float, size: Float, color: Int, weight: String = "400regular", anchor: Float = 0f, maxWidth: Float = Float.MAX_VALUE): Float {
      val pen = type(size, color, weight)
      var width = pen.measureText(value)
      if (width > maxWidth) {
        pen.textSize = size * maxWidth / width
        width = pen.measureText(value)
      }
      canvas.drawText(value, x - width * anchor, y, pen)
      return width
    }

    fun fill(color: Int): Paint = paint.apply {
      reset()
      isAntiAlias = true
      style = Paint.Style.FILL
      this.color = color
    }

    fun stroke(color: Int, width: Float): Paint = paint.apply {
      reset()
      isAntiAlias = true
      style = Paint.Style.STROKE
      strokeWidth = width
      strokeCap = Paint.Cap.ROUND
      strokeJoin = Paint.Join.ROUND
      this.color = color
    }

    fun round(rect: RectF, radius: Float, paint: Paint) = canvas.drawRoundRect(rect, radius, radius, paint)
  }

  /** A bitmap of the widget's size with the card on it; `body` draws in mockup units and is told the card's size in them. */
  private fun card(context: Context, widthPx: Int, heightPx: Int, designWidth: Float, designHeight: Float, gradient: Boolean, body: Pen.(Float, Float) -> Unit): Bitmap {
    val bitmap = Bitmap.createBitmap(max(1, widthPx), max(1, heightPx), Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    val scale = min(widthPx / designWidth, heightPx / designHeight)
    canvas.scale(scale, scale)
    val w = widthPx / scale
    val h = heightPx / scale
    val pen = Pen(context, canvas)
    val box = RectF(1f, 1f, w - 1f, h - 1f)
    val background = pen.fill(CARD)
    if (gradient) background.shader = LinearGradient(0f, 0f, w * 0.4f, h, Color.parseColor("#1F2023"), Color.parseColor("#121213"), Shader.TileMode.CLAMP)
    pen.round(box, 48f, background)
    canvas.save()
    canvas.clipPath(Path().apply { addRoundRect(box, 48f, 48f, Path.Direction.CW) })
    pen.body(w, h)
    canvas.restore()
    pen.round(box, 48f, pen.stroke(BORDER, 2f))
    return bitmap
  }

  private fun toneColor(tone: Int) = if (tone > 0) POSITIVE else if (tone < 0) NEGATIVE else SECOND

  /** Before the app has handed over any figures. */
  fun empty(context: Context, widthPx: Int, heightPx: Int, designWidth: Float, title: String, hint: String): Bitmap =
    card(context, widthPx, heightPx, designWidth, 312f, false) { w, h ->
      text(title, 32f, 56f, 22f, SECOND)
      val words = hint.split(" ")
      val lines = ArrayList<String>()
      val measure = type(22f, TEXT)
      for (word in words) {
        val last = lines.lastOrNull()
        if (last != null && measure.measureText("$last $word") <= w - 64f) lines[lines.size - 1] = "$last $word" else lines.add(word)
      }
      lines.forEachIndexed { i, line -> text(line, 32f, h / 2f + i * 30f, 22f, TEXT, maxWidth = w - 64f) }
    }

  fun netWorth(context: Context, widthPx: Int, heightPx: Int, data: JSONObject, hidden: Boolean): Bitmap =
    card(context, widthPx, heightPx, 312f, 312f, true) { w, h ->
      val words = data.getJSONObject("words")
      val figures = data.getJSONObject(if (hidden) "hidden" else "shown")

      line(data.getJSONArray("line"), w, h)

      text(words.getString("netLabel"), 30f, 56f, 22f, SECOND, maxWidth = w - 100f)
      eye(w - 44f, 46f, hidden)
      text(figures.getString("netValue"), 30f, 124f, 42f, TEXT, "700bold", maxWidth = w - 60f)
      val change = figures.getString("netChange")
      if (change.isNotEmpty()) {
        val used = text(change, 30f, 164f, 22f, toneColor(data.getInt("netTone")), "700bold")
        text(words.getString("vs"), 30f + used + 8f, 164f, 22f, SECOND, maxWidth = w - 70f - used)
      }

      val cx = w - 60f
      val cy = h - 60f
      canvas.drawCircle(cx, cy, 36f, fill(SILVER))
      canvas.drawLine(cx - 12f, cy, cx + 12f, cy, stroke(DARK, 3.5f))
      canvas.drawLine(cx, cy - 12f, cx, cy + 12f, stroke(DARK, 3.5f))
    }

  // the net worth of the last months, along the bottom
  private fun Pen.line(values: JSONArray, w: Float, h: Float) {
    if (values.length() < 2) return
    val top = h - 116f
    val bottom = h - 12f
    val step = w / (values.length() - 1)
    val points = (0 until values.length()).map { i -> floatArrayOf(i * step, bottom - values.getInt(i) / 1000f * (bottom - top)) }
    val path = Path()
    path.moveTo(points[0][0], points[0][1])
    for (i in 1 until points.size) {
      val mid = (points[i - 1][0] + points[i][0]) / 2f
      path.cubicTo(mid, points[i - 1][1], mid, points[i][1], points[i][0], points[i][1])
    }
    val area = Path(path)
    area.lineTo(w, h)
    area.lineTo(0f, h)
    area.close()
    val shade = fill(SILVER)
    shade.shader = LinearGradient(0f, top, 0f, h, Color.argb(50, 199, 205, 214), Color.argb(4, 199, 205, 214), Shader.TileMode.CLAMP)
    canvas.drawPath(area, shade)
    canvas.drawPath(path, stroke(SILVER, 3f))
  }

  private fun Pen.eye(cx: Float, cy: Float, closed: Boolean) {
    val outline = Path().apply {
      moveTo(cx - 13f, cy)
      cubicTo(cx - 7f, cy - 11f, cx + 7f, cy - 11f, cx + 13f, cy)
      cubicTo(cx + 7f, cy + 11f, cx - 7f, cy + 11f, cx - 13f, cy)
      close()
    }
    canvas.drawPath(outline, stroke(SECOND, 2.4f))
    canvas.drawCircle(cx, cy, 3.8f, stroke(SECOND, 2.4f))
    if (closed) canvas.drawLine(cx - 11f, cy + 10f, cx + 11f, cy - 10f, stroke(SECOND, 2.4f))
  }

  fun budget(context: Context, widthPx: Int, heightPx: Int, data: JSONObject, hidden: Boolean): Bitmap =
    card(context, widthPx, heightPx, 312f, 312f, false) { w, h ->
      val words = data.getJSONObject("words")
      val figures = data.getJSONObject(if (hidden) "hidden" else "shown")
      val used = data.getInt("budgetBp")
      val over = used > 10000
      val percent = figures.getString("budgetPercent")

      val percentWidth = if (percent.isEmpty()) 0f else text(percent, w - 30f, 52f, 22f, if (over) NEGATIVE else SECOND, anchor = 1f)
      text(words.getString("budgetTitle"), 30f, 52f, 22f, SECOND, maxWidth = w - 72f - percentWidth)

      val cx = w / 2f
      val cy = h / 2f + 5f
      val radius = min(72f, h / 2f - 78f)
      val box = RectF(cx - radius, cy - radius, cx + radius, cy + radius)
      canvas.drawCircle(cx, cy, radius, stroke(Color.parseColor("#242424"), 16f))
      if (used > 0) {
        val arc = stroke(SILVER, 16f)
        val sweep = SweepGradient(cx, cy, Color.parseColor("#E8EBF0"), Color.parseColor("#7E8794"))
        sweep.setLocalMatrix(Matrix().apply { setRotate(-90f, cx, cy) })
        arc.shader = sweep
        canvas.drawArc(box, -90f, min(used, 10000) / 10000f * 360f, false, arc)
      }
      if (over) {
        // the part over the limit: red and dashed, on top (never colour alone: "Over by" is written below)
        val red = stroke(NEGATIVE, 16f)
        red.strokeCap = Paint.Cap.BUTT
        red.pathEffect = DashPathEffect(floatArrayOf(7f, 4f), 0f)
        canvas.drawArc(box, -90f, min(used - 10000, 10000) / 10000f * 360f, false, red)
      }

      if (used < 0) {
        text(words.getString("noLimit"), cx, h - 30f, 22f, SECOND, anchor = 0.5f, maxWidth = w - 40f)
        return@card
      }
      text(percent, cx, cy + 4f, 30f, if (over) NEGATIVE else TEXT, "700bold", anchor = 0.5f, maxWidth = radius * 1.5f)
      text(words.getString("used"), cx, cy + 28f, 18f, SECOND, anchor = 0.5f, maxWidth = radius * 1.5f)

      // "Rp743.000 left" or "Over by Rp112.000"
      val before = words.getString("budgetBefore")
      val after = words.getString("budgetAfter")
      val amount = figures.getString("budgetAmount")
      val beforeWidth = if (before.isEmpty()) 0f else type(22f, SECOND).measureText("$before ")
      val amountWidth = type(24f, TEXT, "700bold").measureText(amount)
      val afterWidth = if (after.isEmpty()) 0f else type(22f, SECOND).measureText(" $after")
      val total = beforeWidth + amountWidth + afterWidth
      val shrink = min(1f, (w - 40f) / total)
      var x = cx - total * shrink / 2f
      val y = h - 30f
      if (before.isNotEmpty()) {
        text("$before ", x, y, 22f * shrink, NEGATIVE)
        x += beforeWidth * shrink
      }
      text(amount, x, y, 24f * shrink, if (over) NEGATIVE else TEXT, "700bold")
      x += amountWidth * shrink
      if (after.isNotEmpty()) text(" $after", x, y, 22f * shrink, SECOND)
    }

  fun cashFlow(context: Context, widthPx: Int, heightPx: Int, data: JSONObject, hidden: Boolean): Bitmap =
    card(context, widthPx, heightPx, 650f, 312f, false) { w, h ->
      val words = data.getJSONObject("words")
      val figures = data.getJSONObject(if (hidden) "hidden" else "shown")
      val left = 34f
      val column = w * 0.595f - left
      val right = left + column

      val note = text(words.getString("flowNote"), w - left, 56f, 22f, SECOND, anchor = 1f, maxWidth = w * 0.4f)
      text(words.getString("flowTitle"), left, 56f, 22f, SECOND, maxWidth = w - 2 * left - note - 16f)

      val shift = h - 312f
      val top = shift * 0.4f
      text(words.getString("income"), left, 104f + top, 22f, SECOND)
      text(figures.getString("income"), left, 142f + top, 31f, POSITIVE, "700bold", maxWidth = column)
      text(words.getString("expense"), left, 184f + top, 22f, SECOND)
      text(figures.getString("expense"), left, 222f + top, 31f, NEGATIVE, "700bold", maxWidth = column)
      canvas.drawLine(left, h - 66f, right, h - 66f, stroke(BORDER, 2f))
      val netWidth = text(words.getString("net"), left, h - 30f, 22f, SECOND)
      text(figures.getString("net"), right, h - 30f, 22f, toneColor(data.getInt("flowTone")), "700bold", anchor = 1f, maxWidth = column - netWidth - 16f)

      val bars = data.getJSONArray("bars")
      if (bars.length() == 0) return@card
      val start = right + 32f
      val bottom = h - 38f
      val tall = bottom - 82f
      val slot = (w - left - start) / bars.length()
      val bar = min(11f, slot * 0.34f)
      for (i in 0 until bars.length()) {
        val pair = bars.getJSONArray(i)
        val x = start + slot * i + (slot - bar * 2f - 4f) / 2f
        for (side in 0..1) {
          val value = pair.getInt(side)
          if (value <= 0) continue
          val bx = x + side * (bar + 4f)
          round(RectF(bx, bottom - max(6f, value / 1000f * tall), bx + bar, bottom), 4f, fill(if (side == 0) SILVER else SILVER_DIM))
        }
      }
    }

  /** Record (solid), Transfer, Scan. Three equal buttons, as the click areas of the layout. */
  fun actions(context: Context, widthPx: Int, heightPx: Int, labels: List<String>): Bitmap =
    card(context, widthPx, heightPx, 650f, 148f, false) { w, h ->
      val pad = 30f
      val gap = 15f
      val each = (w - pad * 2f - gap * 2f) / 3f
      val tall = min(h - 40f, 100f)
      val top = (h - tall) / 2f
      for (i in 0..2) {
        val x = pad + i * (each + gap)
        val box = RectF(x, top, x + each, top + tall)
        val solid = i == 0
        round(box, 28f, fill(if (solid) TEXT else SURFACE))
        if (!solid) round(box, 28f, stroke(BORDER, 2f))
        val ink = if (solid) DARK else TEXT
        val icon = 28f
        val spacing = 14f
        val label = labels[i]
        val width = min(type(24f, ink, "600semibold").measureText(label), each - icon - spacing - 24f)
        val from = box.centerX() - (icon + spacing + width) / 2f
        icon(i, from, box.centerY() - icon / 2f, icon, ink)
        text(label, from + icon + spacing, box.centerY() + 8.5f, 24f, ink, "600semibold", maxWidth = width)
      }
    }

  // pencil, transfer arrows, scan frame: on a 24 grid
  private fun Pen.icon(which: Int, x: Float, y: Float, size: Float, color: Int) {
    canvas.save()
    canvas.translate(x, y)
    canvas.scale(size / 24f, size / 24f)
    val path = Path()
    fun move(a: Float, b: Float) = path.moveTo(a, b)
    fun to(a: Float, b: Float) = path.lineTo(a, b)
    when (which) {
      0 -> {
        move(4f, 20f); to(4.5f, 16f); to(16f, 4.5f); to(19.5f, 8f); to(8f, 19.5f); path.close()
        move(13.5f, 7f); to(17f, 10.5f)
      }
      1 -> {
        move(20f, 8f); to(4f, 8f); move(8f, 4f); to(4f, 8f); to(8f, 12f)
        move(4f, 16f); to(20f, 16f); move(16f, 12f); to(20f, 16f); to(16f, 20f)
      }
      else -> {
        move(3f, 8f); to(3f, 4f); to(8f, 4f); move(16f, 4f); to(21f, 4f); to(21f, 8f)
        move(21f, 16f); to(21f, 20f); to(16f, 20f); move(8f, 20f); to(3f, 20f); to(3f, 16f)
        move(8f, 9f); to(16f, 9f); move(8f, 12f); to(16f, 12f); move(8f, 15f); to(13f, 15f)
      }
    }
    canvas.drawPath(path, stroke(color, 1.9f))
    canvas.restore()
  }
}
