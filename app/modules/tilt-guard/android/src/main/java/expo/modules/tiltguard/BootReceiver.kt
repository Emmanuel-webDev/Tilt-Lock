package expo.modules.tiltguard

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Restarts the guard after a reboot, but only if the user had it enabled. */
class BootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent?) {
    if (intent?.action != Intent.ACTION_BOOT_COMPLETED) return
    val cfg = GuardPrefs.config(context) ?: return
    if (!cfg.optBoolean("enabled", false)) return
    runCatching { context.startForegroundService(Intent(context, GuardService::class.java)) }
  }
}
