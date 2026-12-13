package expo.modules.tiltguard

import android.content.Context
import org.json.JSONObject

/** Config written by JS, status written by the service. Plain SharedPreferences keeps both sides decoupled. */
object GuardPrefs {
  private const val FILE = "tiltlock_guard"

  private fun sp(ctx: Context) = ctx.getSharedPreferences(FILE, Context.MODE_PRIVATE)

  fun saveConfig(ctx: Context, json: String) = sp(ctx).edit().putString("config", json).apply()

  fun config(ctx: Context): JSONObject? =
    sp(ctx).getString("config", null)?.let { runCatching { JSONObject(it) }.getOrNull() }

  fun saveStatus(ctx: Context, json: String) = sp(ctx).edit().putString("status", json).apply()

  fun status(ctx: Context): String =
    sp(ctx).getString("status", null)
      ?: """{"running":false,"level":"unknown","lastFetchAt":0,"error":null}"""

  fun lastHeadline(ctx: Context): String? = sp(ctx).getString("lastHeadline", null)

  fun saveLastHeadline(ctx: Context, headline: String) =
    sp(ctx).edit().putString("lastHeadline", headline).apply()
}
