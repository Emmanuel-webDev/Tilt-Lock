package expo.modules.tiltguard

import android.animation.AnimatorSet
import android.animation.ObjectAnimator
import android.animation.ValueAnimator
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
import android.os.VibrationEffect
import android.os.Vibrator
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.WindowManager
import android.view.animation.AccelerateDecelerateInterpolator
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.Space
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
  private var breathAnim: AnimatorSet? = null
  @Volatile private var lastPkg: String? = null
  @Volatile private var level: String = "unknown"
  @Volatile private var lastLoss24hUsd: Double = 0.0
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
      val lockoutUntil = cfg.optLong("lockoutUntil", 0)
      val lockedOut = System.currentTimeMillis() < lockoutUntil

      val view = buildOverlayView(fromPkg, lossLim, streakLim, swapsLim, lockedOut, lockoutUntil)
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
      breathAnim?.cancel()
      breathAnim = null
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

  private fun circleBg(fillHex: String, strokeHex: String? = null, alpha: Int = 255): GradientDrawable {
    return GradientDrawable().apply {
      shape = GradientDrawable.OVAL
      val base = Color.parseColor(fillHex)
      setColor(Color.argb(alpha, Color.red(base), Color.green(base), Color.blue(base)))
      if (strokeHex != null) setStroke(dp(2), Color.parseColor(strokeHex))
    }
  }

  private fun isReduceMotionEnabled(): Boolean = runCatching {
    Settings.Global.getFloat(contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f
  }.getOrDefault(false)

  private fun hapticConfirm() {
    runCatching {
      @Suppress("DEPRECATION")
      val vib = getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator ?: return
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        vib.vibrate(VibrationEffect.createOneShot(25L, VibrationEffect.DEFAULT_AMPLITUDE))
      } else {
        @Suppress("DEPRECATION")
        vib.vibrate(25L)
      }
    }
  }

  private fun buildOverlayView(
    fromPkg: String,
    lossLim: Int,
    streakLim: Int,
    swapsLim: Int,
    lockedOut: Boolean,
    lockoutUntil: Long,
  ): View {
    val nowMs = System.currentTimeMillis()
    val prevHeadline = GuardPrefs.lastHeadline(this)
    val copy = OverlayCopy.pick(nowMs, lockedOut, lockoutUntil, prevHeadline)
    GuardPrefs.saveLastHeadline(this, copy.headline)

    val bgGradient = GradientDrawable(
      GradientDrawable.Orientation.TOP_BOTTOM,
      intArrayOf(Color.parseColor(copy.topBlendHex), Color.parseColor("#0D1424")),
    )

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
      gravity = Gravity.CENTER_HORIZONTAL
      isFocusableInTouchMode = true
      background = bgGradient
      setPadding(dp(24), dp(52), dp(24), dp(28))
    }

    // Slow breathing circle (4s in, 4s out); static if Reduce Motion is enabled.
    val orbWrap = FrameLayout(this).apply {
      layoutParams = LinearLayout.LayoutParams(dp(116), dp(116)).apply {
        gravity = Gravity.CENTER_HORIZONTAL
        bottomMargin = dp(16)
      }
    }
    val outerOrb = View(this).apply {
      background = circleBg(copy.phaseTintHex, alpha = 64)
      layoutParams = FrameLayout.LayoutParams(dp(96), dp(96), Gravity.CENTER)
    }
    val innerOrb = TextView(this).apply {
      text = "Breathe"
      setTextColor(Color.parseColor("#E8E6F5"))
      textSize = 13f
      typeface = Typeface.DEFAULT_BOLD
      gravity = Gravity.CENTER
      background = circleBg("#151F36", strokeHex = copy.phaseTintHex)
      layoutParams = FrameLayout.LayoutParams(dp(68), dp(68), Gravity.CENTER)
    }
    orbWrap.addView(outerOrb)
    orbWrap.addView(innerOrb)
    root.addView(orbWrap)

    if (!isReduceMotionEnabled()) {
      breathAnim?.cancel()
      val sxOuter = ObjectAnimator.ofFloat(outerOrb, View.SCALE_X, 0.88f, 1.14f).apply {
        duration = 4000L; repeatCount = ValueAnimator.INFINITE; repeatMode = ValueAnimator.REVERSE
      }
      val syOuter = ObjectAnimator.ofFloat(outerOrb, View.SCALE_Y, 0.88f, 1.14f).apply {
        duration = 4000L; repeatCount = ValueAnimator.INFINITE; repeatMode = ValueAnimator.REVERSE
      }
      val sxInner = ObjectAnimator.ofFloat(innerOrb, View.SCALE_X, 0.93f, 1.07f).apply {
        duration = 4000L; repeatCount = ValueAnimator.INFINITE; repeatMode = ValueAnimator.REVERSE
      }
      val syInner = ObjectAnimator.ofFloat(innerOrb, View.SCALE_Y, 0.93f, 1.07f).apply {
        duration = 4000L; repeatCount = ValueAnimator.INFINITE; repeatMode = ValueAnimator.REVERSE
      }
      breathAnim = AnimatorSet().apply {
        interpolator = AccelerateDecelerateInterpolator()
        playTogether(sxOuter, syOuter, sxInner, syInner)
        start()
      }
    }

    val title = TextView(this).apply {
      text = copy.headline
      setTextColor(Color.parseColor("#E8E6F5"))
      textSize = 26f
      typeface = Typeface.create(Typeface.SERIF, Typeface.BOLD)
      gravity = Gravity.CENTER
      layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
        bottomMargin = dp(8)
      }
    }
    root.addView(title)

    val subtitle = TextView(this).apply {
      text = copy.subline
      setTextColor(Color.parseColor("#A6B1CE"))
      textSize = 15f
      gravity = Gravity.CENTER
      layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
        bottomMargin = dp(14)
      }
    }
    root.addView(subtitle)

    if (lockedOut && lockoutUntil > nowMs) {
      val pill = TextView(this).apply {
        text = OverlayCopy.formatCountdown(nowMs, lockoutUntil)
        setTextColor(Color.parseColor("#E8E6F5"))
        textSize = 14f
        typeface = Typeface.DEFAULT_BOLD
        gravity = Gravity.CENTER
        background = roundedBg("#1E2B47", "#2A3A5C", radiusDp = 14)
        setPadding(dp(14), dp(8), dp(14), dp(8))
        layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
          gravity = Gravity.CENTER_HORIZONTAL
          bottomMargin = dp(16)
        }
      }
      root.addView(pill)
    }

    val limitsCard = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER_HORIZONTAL
      background = roundedBg("#151F36", "#2A3A5C", radiusDp = 20)
      setPadding(dp(18), dp(16), dp(18), dp(16))
      layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
        bottomMargin = dp(14)
      }
    }
    if (lastLoss24hUsd > 0.0) {
      limitsCard.addView(TextView(this).apply {
        text = "-$${"%.0f".format(lastLoss24hUsd)}"
        setTextColor(Color.parseColor("#D63B3B"))
        textSize = 42f
        typeface = Typeface.DEFAULT_BOLD
        gravity = Gravity.CENTER
      })
      limitsCard.addView(TextView(this).apply {
        text = "realized in the last 24 hours"
        setTextColor(Color.parseColor("#A6B1CE"))
        textSize = 13f
        gravity = Gravity.CENTER
        setPadding(0, 0, 0, dp(10))
      })
    }
    limitsCard.addView(TextView(this).apply {
      text = "Limits you set while calm"
      setTextColor(Color.parseColor("#A6B1CE"))
      textSize = 13f
      gravity = Gravity.CENTER
    })
    limitsCard.addView(TextView(this).apply {
      text = "$$lossLim loss   ·   $streakLim streak   ·   $swapsLim swaps/hr"
      setTextColor(Color.parseColor("#E8E6F5"))
      textSize = 15f
      typeface = Typeface.DEFAULT_BOLD
      gravity = Gravity.CENTER
      setPadding(0, dp(6), 0, 0)
    })
    root.addView(limitsCard)

    val honestNote = TextView(this).apply {
      text = "This is a speed bump you chose, not a hard block."
      setTextColor(Color.parseColor("#A6B1CE"))
      textSize = 13f
      gravity = Gravity.CENTER
    }
    root.addView(honestNote)

    // Push action buttons into the bottom thumb zone.
    root.addView(Space(this).apply {
      layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f)
    })

    fun addButton(label: String, fillHex: String, textHex: String, strokeHex: String? = null, bottomMarginDp: Int = 10, onClick: () -> Unit) {
      val btn = TextView(this).apply {
        text = label
        setTextColor(Color.parseColor(textHex))
        textSize = 16f
        typeface = Typeface.DEFAULT_BOLD
        gravity = Gravity.CENTER
        minHeight = dp(50)
        background = roundedBg(fillHex, strokeHex, radiusDp = 16)
        setPadding(dp(16), dp(14), dp(16), dp(14))
        layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
          bottomMargin = dp(bottomMarginDp)
        }
        setOnClickListener { onClick() }
      }
      root.addView(btn)
    }

    addButton("Park my funds", "#1E2B47", "#E8E6F5", "#2A3A5C") {
      dismissOverlay()
      launchDeepLink("tiltlock://park")
    }

    addButton("Lock me out until morning", "#1E2B47", "#E8E6F5", "#2A3A5C") {
      val cal = Calendar.getInstance().apply {
        if (get(Calendar.HOUR_OF_DAY) >= 8) add(Calendar.DAY_OF_YEAR, 1)
        set(Calendar.HOUR_OF_DAY, 8); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
      }
      GuardPrefs.config(this)?.put("lockoutUntil", cal.timeInMillis)?.let { GuardPrefs.saveConfig(this, it.toString()) }
      hapticConfirm()
      dismissOverlay()
      goHome()
    }

    addButton("Take me home", "#E8E6F5", "#0D1424") {
      dismissOverlay()
      goHome()
    }

    addButton("Continue anyway", "#0D1424", "#A6B1CE", bottomMarginDp = 0) {
      dismissOverlay()
      launchOverlayActivity(fromPkg)
    }

    return root
  }

  private fun launchDeepLink(uri: String) {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(uri)).apply {
      setPackage(packageName)
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)
    }
    runCatching { startActivity(intent) }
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
      val lossNow = data.optDouble("loss24hUsd", 0.0)
      lastLoss24hUsd = lossNow
      level = TiltEvaluator.level(
        lossNow, data.optInt("losingStreak", 0), data.optInt("tradesLast60m", 0),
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
