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
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.Looper
import android.os.Process
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.ServiceCompat
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.Calendar
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledExecutorService
import java.util.concurrent.TimeUnit

/**
 * Foreground service. Every ~1.5s it checks which app is in front. When a watched app comes
 * forward while the user is tripped (or locked out), it renders a native SYSTEM_ALERT_WINDOW
 * overlay directly on top of the guarded app (working even when Android 14/15 or OEM ROMs
 * restrict background startActivity), with direct actions to open TiltLock, lock out, or go home.
 */
class GuardService : Service() {
  private var thread: HandlerThread? = null
  private var handler: Handler? = null
  private var poller: ScheduledExecutorService? = null
  private val mainHandler = Handler(Looper.getMainLooper())

  @Volatile private var overlayView: View? = null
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
    dismissOverlay()
    publishStatus(running = false)
    super.onDestroy()
  }

  // ---- core loop ----

  private fun onTick() {
    val cfg = GuardPrefs.config(this) ?: return
    if (!cfg.optBoolean("enabled", false)) { stopSelf(); return }
    val pkg = foregroundPackage() ?: return

    // If user left a watched app, clear lastPkg so re-entering it triggers again.
    if (pkg == packageName || !isWatched(cfg, pkg)) {
      lastPkg = pkg
      return
    }
    if (pkg == lastPkg && overlayView != null) return
    lastPkg = pkg

    val now = System.currentTimeMillis()
    if (now < cfg.optLong("overrideUntil", 0)) return

    val forced = cfg.optBoolean("forceTripped", false) || now < cfg.optLong("lockoutUntil", 0)
    if (!forced && now - lastFetchAt > STALE_MS) refreshMetrics(timeoutMs = 4_000)
    if (forced || level == "tripped") showOverlay(pkg, cfg)
  }

  private fun isWatched(cfg: JSONObject, pkg: String): Boolean {
    val arr = cfg.optJSONArray("watched") ?: return false
    for (i in 0 until arr.length()) if (arr.optString(i) == pkg) return true
    return false
  }

  private fun foregroundPackage(): String? {
    val usm = getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
    val end = System.currentTimeMillis()
    val events = usm.queryEvents(end - 60_000, end)
    val e = UsageEvents.Event()
    var last: String? = null
    while (events.hasNextEvent()) {
      events.getNextEvent(e)
      @Suppress("DEPRECATION")
      if (e.eventType == UsageEvents.Event.ACTIVITY_RESUMED || e.eventType == UsageEvents.Event.MOVE_TO_FOREGROUND) {
        last = e.packageName
      }
    }
    if (last != null) return last
    val stats = usm.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, end - 60_000, end)
    return stats?.maxByOrNull { it.lastTimeUsed }?.packageName
  }

  // ---- native system overlay ----

  private fun showOverlay(fromPkg: String, cfg: JSONObject) {
    if (!Settings.canDrawOverlays(this)) {
      launchOverlayActivity(fromPkg)
      return
    }
    mainHandler.post {
      if (overlayView != null) return@post
      val wm = getSystemService(Context.WINDOW_SERVICE) as WindowManager
      val lim = cfg.optJSONObject("limits")
      val lossLim = lim?.optDouble("lossUsd", 50.0)?.toInt() ?: 50
      val streakLim = lim?.optInt("streak", 4) ?: 4
      val swapsLim = lim?.optInt("tradesPerHour", 10) ?: 10
      val lockedOut = System.currentTimeMillis() < cfg.optLong("lockoutUntil", 0)

      val view = buildOverlayView(fromPkg, lossLim, streakLim, swapsLim, lockedOut)
      val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
      } else {
        @Suppress("DEPRECATION")
        WindowManager.LayoutParams.TYPE_PHONE
      }
      val params = WindowManager.LayoutParams(
        WindowManager.LayoutParams.MATCH_PARENT,
        WindowManager.LayoutParams.MATCH_PARENT,
        type,
        WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON,
        PixelFormat.TRANSLUCENT,
      ).apply {
        gravity = Gravity.CENTER
      }
      runCatching {
        wm.addView(view, params)
        overlayView = view
      }.onFailure {
        lastError = it.message ?: "overlay failed"
        publishStatus(running = true)
        launchOverlayActivity(fromPkg)
      }
    }
  }

  private fun dismissOverlay() {
    mainHandler.post {
      val v = overlayView ?: return@post
      overlayView = null
      val wm = getSystemService(Context.WINDOW_SERVICE) as WindowManager
      runCatching { wm.removeView(v) }
    }
  }

  private fun dp(value: Int): Int =
    TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, value.toFloat(), resources.displayMetrics).toInt()

  private fun roundedBg(fillHex: String, strokeHex: String? = null, radiusDp: Int = 14): GradientDrawable {
    return GradientDrawable().apply {
      setColor(Color.parseColor(fillHex))
      cornerRadius = dp(radiusDp).toFloat()
      if (strokeHex != null) setStroke(dp(1), Color.parseColor(strokeHex))
    }
  }

  private fun buildOverlayView(
    fromPkg: String,
    lossLim: Int,
    streakLim: Int,
    swapsLim: Int,
    lockedOut: Boolean,
  ): View {
    val root = object : LinearLayout(this) {
      override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (event.keyCode == KeyEvent.KEYCODE_BACK && event.action == KeyEvent.ACTION_UP) {
          dismissOverlay()
          goHome()
          return true
        }
        return super.dispatchKeyEvent(event)
      }
    }.apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER_VERTICAL
      isFocusableInTouchMode = true
      setBackgroundColor(Color.parseColor("#F50D1424"))
      setPadding(dp(24), dp(48), dp(24), dp(36))
    }

    val bar = View(this).apply {
      background = roundedBg("#D63B3B", radiusDp = 4)
      layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(4)).apply {
        bottomMargin = dp(24)
      }
    }
    root.addView(bar)

    val badge = TextView(this).apply {
      text = if (lockedOut) "TiltLock  ·  Locked out" else "TiltLock  ·  Limit crossed"
      setTextColor(Color.parseColor("#F47E7E"))
      textSize = 14f
      typeface = Typeface.DEFAULT_BOLD
      layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
        bottomMargin = dp(12)
      }
    }
    root.addView(badge)

    val title = TextView(this).apply {
      text = "Pause before you trade."
      setTextColor(Color.parseColor("#F5F4F0"))
      textSize = 30f
      typeface = Typeface.DEFAULT_BOLD
      layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
        bottomMargin = dp(10)
      }
    }
    root.addView(title)

    val subtitle = TextView(this).apply {
      text = "You crossed the limits you set while calm. Step back or park your funds before reopening this app."
      setTextColor(Color.parseColor("#9B9A94"))
      textSize = 15f
      layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
        bottomMargin = dp(20)
      }
    }
    root.addView(subtitle)

    val limitsCard = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      background = roundedBg("#1A1C20", "#2F333B", radiusDp = 16)
      setPadding(dp(16), dp(14), dp(16), dp(14))
      layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
        bottomMargin = dp(24)
      }
    }
    limitsCard.addView(TextView(this).apply {
      text = "Limits set while calm"
      setTextColor(Color.parseColor("#9B9A94"))
      textSize = 13f
    })
    limitsCard.addView(TextView(this).apply {
      text = "$$lossLim daily loss   |   $streakLim losing streak   |   $swapsLim swaps/hr"
      setTextColor(Color.parseColor("#F5F4F0"))
      textSize = 15f
      typeface = Typeface.DEFAULT_BOLD
      setPadding(0, dp(6), 0, 0)
    })
    root.addView(limitsCard)

    fun addButton(label: String, fillHex: String, textHex: String, strokeHex: String? = null, onClick: () -> Unit) {
      val btn = TextView(this).apply {
        text = label
        setTextColor(Color.parseColor(textHex))
        textSize = 16f
        typeface = Typeface.DEFAULT_BOLD
        gravity = Gravity.CENTER
        background = roundedBg(fillHex, strokeHex, radiusDp = 14)
        setPadding(dp(16), dp(16), dp(16), dp(16))
        layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
          bottomMargin = dp(12)
        }
        setOnClickListener { onClick() }
      }
      root.addView(btn)
    }

    addButton("Park funds or override in TiltLock", "#0F9D75", "#FFFFFF") {
      dismissOverlay()
      launchOverlayActivity(fromPkg)
    }

    addButton("Lock me out until 08:00", "#24272D", "#F5F4F0", "#2F333B") {
      val cal = Calendar.getInstance().apply {
        if (get(Calendar.HOUR_OF_DAY) >= 8) add(Calendar.DAY_OF_YEAR, 1)
        set(Calendar.HOUR_OF_DAY, 8); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
      }
      GuardPrefs.config(this)?.put("lockoutUntil", cal.timeInMillis)?.let { GuardPrefs.saveConfig(this, it.toString()) }
      dismissOverlay()
      goHome()
    }

    addButton("Take me home", "#E8E6F5", "#0D1424") {
      dismissOverlay()
      goHome()
    }

    return root
  }

  private fun launchOverlayActivity(from: String) {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse("tiltlock://overlay?src=$from")).apply {
      setPackage(packageName)
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)
    }
    runCatching { startActivity(intent) }
  }

  private fun goHome() {
    runCatching {
      startActivity(
        Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
      )
    }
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
      nm.createNotificationChannel(NotificationChannel(CH_GUARD, "Guard status", NotificationManager.IMPORTANCE_LOW))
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
      .setAutoCancel(true)
      .setContentIntent(deepLinkIntent("tiltlock://home", REQ_HOME))
      .addAction(0, "Park funds", deepLinkIntent("tiltlock://park", REQ_PARK))
      .build()
    @Suppress("MissingPermission")
    nm.notify(WARN_ID, n)
  }

  private fun deepLinkIntent(uri: String, requestCode: Int): PendingIntent {
    val i = Intent(Intent.ACTION_VIEW, Uri.parse(uri)).apply {
      setPackage(packageName)
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)
    }
    return PendingIntent.getActivity(this, requestCode, i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  }

  private fun openAppIntent(): PendingIntent {
    val i = packageManager.getLaunchIntentForPackage(packageName)
      ?: Intent(Intent.ACTION_VIEW, Uri.parse("tiltlock://home")).setPackage(packageName)
    return PendingIntent.getActivity(this, 0, i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  }

  companion object {
    private const val TICK_MS = 1500L
    private const val POLL_SECONDS = 60L
    private const val STALE_MS = 20_000L
    private const val NOTIF_ID = 4101
    private const val WARN_ID = 4102
    private const val REQ_HOME = 4201
    private const val REQ_PARK = 4202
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
