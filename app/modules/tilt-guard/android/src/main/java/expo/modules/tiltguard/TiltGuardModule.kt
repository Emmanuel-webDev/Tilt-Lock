package expo.modules.tiltguard

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class TiltGuardModule : Module() {
  private val ctx: Context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("TiltGuard")

    Function("hasUsageAccess") { GuardService.hasUsageAccess(ctx) }
    Function("hasOverlayPermission") { Settings.canDrawOverlays(ctx) }
    Function("isIgnoringBatteryOptimizations") {
      (ctx.getSystemService(Context.POWER_SERVICE) as PowerManager).isIgnoringBatteryOptimizations(ctx.packageName)
    }

    Function("openSettings") { kind: String ->
      val pkgUri = Uri.parse("package:${ctx.packageName}")
      val intent = when (kind) {
        "usage" -> Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)
        "overlay" -> Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, pkgUri)
        "battery" -> Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, pkgUri)
        "notifications" -> Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, ctx.packageName)
        else -> return@Function
      }
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      try {
        ctx.startActivity(intent)
      } catch (_: Throwable) {
        val fallback = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkgUri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        runCatching { ctx.startActivity(fallback) }
      }
    }

    AsyncFunction("getInstalledApps") { promise: Promise ->
      Thread {
        try {
          val pm = ctx.packageManager
          val launcher = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
          val apps = pm.queryIntentActivities(launcher, 0)
            .map { mapOf("label" to it.loadLabel(pm).toString(), "packageName" to it.activityInfo.packageName) }
            .filter { it["packageName"] != ctx.packageName }
            .distinctBy { it["packageName"] }
            .sortedBy { (it["label"] as String).lowercase() }
          promise.resolve(apps)
        } catch (t: Throwable) {
          promise.reject("ERR_APPS", t.message ?: "Could not list apps", t)
        }
      }.start()
    }

    Function("startGuard") { configJson: String ->
      GuardPrefs.saveConfig(ctx, configJson)
      val i = Intent(ctx, GuardService::class.java)
      runCatching {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) ctx.startForegroundService(i) else ctx.startService(i)
      }
    }

    // Config changes are picked up on the service's next tick; no restart needed.
    Function("updateConfig") { configJson: String -> GuardPrefs.saveConfig(ctx, configJson) }

    Function("stopGuard") {
      GuardPrefs.config(ctx)?.put("enabled", false)?.let { GuardPrefs.saveConfig(ctx, it.toString()) }
      ctx.stopService(Intent(ctx, GuardService::class.java))
    }

    Function("getGuardStatus") { GuardPrefs.status(ctx) }

    Function("goHome") {
      runCatching {
        ctx.startActivity(
          Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
        )
      }
    }
  }
}
