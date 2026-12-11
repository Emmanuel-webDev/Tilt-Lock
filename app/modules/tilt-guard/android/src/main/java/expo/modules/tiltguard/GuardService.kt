package expo.modules.tiltguard

import android.app.AppOpsManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.Process
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.ServiceCompat
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledExecutorService
import java.util.concurrent.TimeUnit

/**
 * Foreground service. Every ~1.5s it checks which app is in front. When a watched app comes
 * forward while the user is tripped (or locked out) it opens TiltLock's overlay route on top of it.
 * It fetches tilt metrics itself, so it keeps working when the JS runtime is not running.
 */
class GuardService : Service() {
  private var thread: HandlerThread? = null
  private var handler: Handler? = null
  private var poller: ScheduledExecutorService? = null

  @Volatile private var lastPkg: String? = null
  @Volatile private var level: String = "unknown"
  @Volatile private var lastFetchAt: Long = 0
  @Volatile private var lastError: String? = null
  private var warnedForLevel = "unknown"

  private val tick = object : Runnable {
    override fun run() {
      try { onTick() } catch (_: Throwable) { /* never crash the guard */ }
      handler?.postDelayed(this, TICK_MS)
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    startAsForeground()
    if (thread == null) {
      thread = HandlerThread("tiltguard").also { it.start() }
      handler = Handler(thread!!.looper).also { it.post(tick) }
      poller = Executors.newSingleThreadScheduledExecutor().also {
        it.scheduleWithFixedDelay({ runCatching { refreshMetrics(timeoutMs = 10_000) } }, 0, POLL_SECONDS, TimeUnit.SECONDS)
      }
    }
    publishStatus(running = true)
    return START_STICKY
  }

  override fun onDestroy() {
    handler?.removeCallbacksAndMessages(null)
    thread?.quitSafely()
    poller?.shutdownNow()
    thread = null; handler = null; poller = null
    publishStatus(running = false)
    super.onDestroy()
  }

  // ---- core loop ----

  private fun onTick() {
    val cfg = GuardPrefs.config(this) ?: return
    if (!cfg.optBoolean("enabled", false)) { stopSelf(); return }
    val pkg = foregroundPackage() ?: return
    if (pkg == lastPkg) return
    lastPkg = pkg
    if (pkg == packageName || !isWatched(cfg, pkg)) return

    val now = System.currentTimeMillis()
    if (now < cfg.optLong("overrideUntil", 0)) return

    val forced = cfg.optBoolean("forceTripped", false) || now < cfg.optLong("lockoutUntil", 0)
    if (!forced && now - lastFetchAt > STALE_MS) refreshMetrics(timeoutMs = 4_000)
    if (forced || level == "tripped") launchOverlay(pkg)
  }

  private fun isWatched(cfg: JSONObject, pkg: String): Boolean {
    val arr = cfg.optJSONArray("watched") ?: return false
    for (i in 0 until arr.length()) if (arr.optString(i) == pkg) return true
    return false
  }

  private fun foregroundPackage(): String? {
    val usm = getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
    val end = System.currentTimeMillis()
    val events = usm.queryEvents(end - 10_000, end)
    val e = UsageEvents.Event()
    var last: String? = null
    while (events.hasNextEvent()) {
      events.getNextEvent(e)
      @Suppress("DEPRECATION")
      if (e.eventType == UsageEvents.Event.ACTIVITY_RESUMED || e.eventType == UsageEvents.Event.MOVE_TO_FOREGROUND) {
        last = e.packageName
      }
    }
    return last
  }

  private fun launchOverlay(from: String) {
    // Starting an activity from the background is allowed because the user granted "display over other apps".
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse("tiltlock://overlay?src=$from")).apply {
      setPackage(packageName)
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)
    }
    runCatching { startActivity(intent) }
  }

  // ---- metrics ----

  private fun refreshMetrics(timeoutMs: Int) {
    val cfg = GuardPrefs.config(this) ?: return
    val wallet = cfg.optString("wallet", "")
    val base = cfg.optString("baseUrl", "")
    if (wallet.isEmpty() || base.isEmpty() || cfg.optBoolean("forceTripped", false)) return
    try {
      val conn = URL("$base/api/tilt/status?wallet=$wallet").openConnection() as HttpURLConnection
      conn.connectTimeout = timeoutMs; conn.readTimeout = timeoutMs
      val body = conn.inputStream.bufferedReader().use { it.readText() }
      val data = JSONObject(body).getJSONObject("data")
      val lim = cfg.getJSONObject("limits")
      level = TiltEvaluator.level(
        data.optDouble("loss24hUsd", 0.0), data.optInt("losingStreak", 0), data.optInt("tradesLast60m", 0),
        lim.optDouble("lossUsd", 0.0), lim.optInt("streak", 0), lim.optInt("tradesPerHour", 0),
      )
      lastFetchAt = System.currentTimeMillis(); lastError = null
      if (level == "warn" && warnedForLevel != "warn") notifyWarn(data.optDouble("loss24hUsd", 0.0), lim.optDouble("lossUsd", 0.0))
      warnedForLevel = level
    } catch (t: Throwable) {
      lastError = t.message ?: "fetch failed" // keep the previous level: never trip on missing data
    }
    publishStatus(running = true)
  }

  private fun publishStatus(running: Boolean) {
    val json = JSONObject()
      .put("running", running).put("level", level)
      .put("lastFetchAt", lastFetchAt).put("error", lastError ?: JSONObject.NULL)
    GuardPrefs.saveStatus(this, json.toString())
  }

  // ---- notifications ----

  private fun startAsForeground() {
    val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      nm.createNotificationChannel(NotificationChannel(CH_GUARD, "Guard status", NotificationManager.IMPORTANCE_MIN))
      nm.createNotificationChannel(NotificationChannel(CH_ALERT, "Limit warnings", NotificationManager.IMPORTANCE_DEFAULT))
    }
    val n: Notification = NotificationCompat.Builder(this, CH_GUARD)
      .setContentTitle("TiltLock is guarding")
      .setContentText("Watching your trading apps against your limits")
      .setSmallIcon(android.R.drawable.ic_lock_idle_lock)
      .setOngoing(true).setContentIntent(openAppIntent()).build()
    val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE else 0
    ServiceCompat.startForeground(this, NOTIF_ID, n, type)
  }

  private fun notifyWarn(loss: Double, limit: Double) {
    val nm = NotificationManagerCompat.from(this)
    if (!nm.areNotificationsEnabled()) return
    val n = NotificationCompat.Builder(this, CH_ALERT)
      .setContentTitle("Close to your limit")
      .setContentText("You are down $${"%.0f".format(loss)} of your $${"%.0f".format(limit)} limit.")
      .setSmallIcon(android.R.drawable.ic_dialog_alert)
      .setAutoCancel(true).setContentIntent(openAppIntent()).build()
    @Suppress("MissingPermission")
    nm.notify(WARN_ID, n)
  }

  private fun openAppIntent(): PendingIntent {
    val i = packageManager.getLaunchIntentForPackage(packageName)
      ?: Intent(Intent.ACTION_VIEW, Uri.parse("tiltlock://")).setPackage(packageName)
    return PendingIntent.getActivity(this, 0, i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  }

  companion object {
    private const val TICK_MS = 1500L
    private const val POLL_SECONDS = 60L
    private const val STALE_MS = 20_000L
    private const val NOTIF_ID = 4101
    private const val WARN_ID = 4102
    private const val CH_GUARD = "tiltlock_guard"
    private const val CH_ALERT = "tiltlock_alerts"

    fun hasUsageAccess(ctx: Context): Boolean {
      val ops = ctx.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
      val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q)
        ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.packageName)
      else
        @Suppress("DEPRECATION") ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.packageName)
      return mode == AppOpsManager.MODE_ALLOWED
    }
  }
}
