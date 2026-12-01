package expo.modules.mononotificationlistener

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build

/**
 * MONO's own notification saying a transaction is waiting for review. Posted from here, not from JavaScript, because a
 * bank notification usually arrives while MONO is closed. It names the app only: never an amount or the message.
 * Nothing is saved by it; tapping it opens the review list, where the text is read (src/features/import).
 */
object ReviewNotice {
  private const val CHANNEL = "mono_import_review"
  private const val REPEAT_MS = 2 * 60 * 1000L

  // A first look with the same words as the JavaScript reader (parsers/generic.ts), so that what lands in the review list
  // rings and what it throws away does not. reviewNotice.test.ts reads these lines: keep each pattern on one line.
  private val amount = Regex("(?:rp\\.?|idr)\\s*\\d", RegexOption.IGNORE_CASE)
  // a balance, a limit or a fee right before an amount: that amount is not the payment
  private val notThePayment = Regex("(saldo|sisa|balance|limit|minimal|minimum|total tagihan|biaya admin|admin fee|cashback)(?:\\W+(?:anda|kamu|mu|akhir|tersisa|saat|ini))*\\W*$", RegexOption.IGNORE_CASE)
  // ...except right after "isi saldo" or "top up saldo": there the amount is the top-up itself
  private val topUp = Regex("(?:isi|top ?up) saldo\\W*$", RegexOption.IGNORE_CASE)
  private val money = Regex("(?:^|[^a-z])(?:pembayaran|membayar|dibayar|bayar|pembelian|membeli|belanja|debit|penarikan|tarik\\s+tunai|pengeluaran\\s+sebesar|uang\\s+keluar|dana\\s+keluar|transfer\\s+keluar|transfer\\s+ke|transfer\\s+dana\\s+ke|dikirim|mengirim|kirim\\s+uang|qris|kartu\\s+debit|payment|purchase|paid|spent|withdrawal|pemasukan\\s+sebesar|menerima|diterima|dana\\s+masuk|uang\\s+masuk|transfer\\s+masuk|transfer\\s+dari|kredit|gaji|received|refund|pengembalian\\s+dana|deposit|top\\s+up|topup|isi\\s+saldo|transfer\\s+berhasil|transaksi\\s+berhasil|transfer)(?:[^a-z]|$)", RegexOption.IGNORE_CASE)
  // one-time codes, logins and bill reminders
  private val never = Regex("\\b(otp|kode (?:verifikasi|otp|rahasia|keamanan)|verification code|one[- ]time|jangan (?:berikan|bagikan|beritahu)|kata sandi|password|passcode|masuk ke akun|login|jatuh tempo|tagihan (?:anda|kamu|mu)|segera bayar|harap bayar|belum dibayar|batas waktu|mengingatkan|reminder)\\b", RegexOption.IGNORE_CASE)
  private val advert = Regex("\\b(promo|diskon|voucher|hemat|dapatkan|gratis|undian|hadiah|ikuti|klaim|berlaku sampai|syarat dan ketentuan|hingga)\\b|s\\.d\\.", RegexOption.IGNORE_CASE)
  private val done = Regex("pemasukan|pengeluaran|berhasil|telah", RegexOption.IGNORE_CASE)

  private val recent = HashMap<String, Long>()

  fun looksLikeMoney(message: String): Boolean {
    val paid = amount.findAll(message).any {
      val before = message.substring(maxOf(0, it.range.first - 28), it.range.first)
      !notThePayment.containsMatchIn(before) || topUp.containsMatchIn(before)
    }
    return paid && money.containsMatchIn(message) && !never.containsMatchIn(message) &&
      (!advert.containsMatchIn(message) || done.containsMatchIn(message))
  }

  /** `key` identifies one posting, so an app updating its notification does not ring twice. */
  @Synchronized
  fun post(context: Context, store: ImportStore, packageName: String, appName: String, key: String) {
    val words = store.reviewNotice() ?: return // JavaScript has not given the sentences yet
    val now = System.currentTimeMillis()
    recent.entries.removeAll { now - it.value > REPEAT_MS }
    if (recent.put(key, now) != null) return

    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      manager.createNotificationChannel(NotificationChannel(CHANNEL, words.channel, NotificationManager.IMPORTANCE_DEFAULT))
      Notification.Builder(context, CHANNEL)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(context)
    }

    val open = Intent(Intent.ACTION_VIEW, Uri.parse("monofinance://import/review"))
      .setPackage(context.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    val flags = PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= 23) PendingIntent.FLAG_IMMUTABLE else 0)
    val icon = context.resources.getIdentifier("notification_icon", "drawable", context.packageName)
      .takeIf { it != 0 } ?: context.applicationInfo.icon

    builder
      .setSmallIcon(icon)
      .setContentTitle(words.title)
      .setContentText(words.body.replace("{app}", appName))
      .setContentIntent(PendingIntent.getActivity(context, 0, open, flags))
      .setAutoCancel(true)

    // One per bank app: a newer one replaces the older. Without the permission (Android 13+) this does nothing.
    manager.notify(("review:" + packageName).hashCode(), builder.build())
  }
}

data class ReviewWords(val title: String, val body: String, val channel: String)
