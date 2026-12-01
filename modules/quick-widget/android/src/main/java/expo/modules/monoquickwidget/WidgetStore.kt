package expo.modules.monoquickwidget

import android.content.Context
import org.json.JSONObject
import java.io.File

/**
 * What the widgets know. The words are in SharedPreferences. The figures (finished texts and chart ratios, from the app) are
 * one file in noBackupFilesDir, so Android never copies them to a cloud backup; it is deleted when the last widget with
 * figures is removed. Nothing here is ever read back by the app.
 */
class WidgetStore(context: Context) {
  private val prefs = context.applicationContext.getSharedPreferences("mono_quick_widget", Context.MODE_PRIVATE)
  private val file = File(context.applicationContext.noBackupFilesDir, "mono_widget_figures.json")

  fun word(key: String, fallback: String): String = prefs.getString("word_$key", null) ?: fallback

  fun setWords(words: Map<String, String>) {
    val edit = prefs.edit()
    for ((key, value) in words) edit.putString("word_$key", value)
    edit.apply()
  }

  fun snapshot(): JSONObject? = try {
    if (file.exists()) JSONObject(file.readText()) else null
  } catch (_: Throwable) {
    null
  }

  /** The app's Hide amounts changing takes over again from the widget's eye. */
  fun setSnapshot(json: String) {
    val appHidden = JSONObject(json).optBoolean("appHidden")
    if (!prefs.contains("app_hidden") || prefs.getBoolean("app_hidden", false) != appHidden) {
      prefs.edit().putBoolean("app_hidden", appHidden).remove("eye_hidden").apply()
    }
    file.writeText(json)
  }

  fun hidden(): Boolean = prefs.getBoolean("eye_hidden", prefs.getBoolean("app_hidden", false))

  fun toggleHidden() {
    prefs.edit().putBoolean("eye_hidden", !hidden()).apply()
  }

  fun clearSnapshot() {
    file.delete()
  }
}
