package expo.modules.tiltguard

import java.util.Calendar
import kotlin.math.ceil
import kotlin.math.max

/**
 * Mirrors app/src/core/copy.ts for the native TYPE_APPLICATION_OVERLAY drawn over guarded apps.
 * Local device time phases:
 *   lateNight 00:00-04:59, earlyMorning 05:00-08:59, midday 09:00-16:59,
 *   evening 17:00-21:59, night 22:00-23:59.
 */
object OverlayCopy {
  data class Result(
    val headline: String,
    val subline: String,
    val phase: String,
    val phaseTintHex: String,
    val topBlendHex: String,
  )

  private data class PairCopy(val headline: String, val subline: String)

  fun phaseForHour(hour: Int): String = when {
    hour <= 4 -> "lateNight"
    hour <= 8 -> "earlyMorning"
    hour <= 16 -> "midday"
    hour <= 21 -> "evening"
    else -> "night"
  }

  private fun phaseTint(phase: String): String = when (phase) {
    "earlyMorning" -> "#F4B79A"
    "midday" -> "#8DB8FF"
    "evening" -> "#B79CFF"
    else -> "#7F8CFF"
  }

  // Low-opacity (~18%) phase tint blended over #0D1424 so the gradient stays calm and dark.
  private fun topBlend(phase: String): String = when (phase) {
    "earlyMorning" -> "#352F38"
    "midday" -> "#24314B"
    "evening" -> "#2C2C4B"
    else -> "#22294B"
  }

  private val phaseLines: Map<String, List<PairCopy>> = mapOf(
    "lateNight" to listOf(
      PairCopy("It's {time}. Nothing here is worth your sleep.", "Rest first. Decide with fresh eyes."),
      PairCopy("The market never closes. You should.", "Close the screen and let the night do its job."),
      PairCopy("2 AM decisions rarely age well.", "It's {time}. Put the phone face down."),
      PairCopy("Your limit held while your eyes got heavy.", "Sleep is the best risk manager you have."),
      PairCopy("Still up at {time}? Time to call it.", "The charts will still be moving in the morning."),
      PairCopy("Quiet hours. Step away from the screen.", "You set this boundary while calm for nights like this."),
    ),
    "earlyMorning" to listOf(
      PairCopy("Time out came too early. Coffee first, trades later.", "Give the morning a chance before anything else."),
      PairCopy("Limit hit before breakfast? Step away, buddy.", "Start the day off the charts for a bit."),
      PairCopy("Easy start. The morning is still yours.", "It's {time}. Step back and take a breath."),
      PairCopy("Too early in the day to force it.", "Water, sunlight, then revisit with a clear head."),
      PairCopy("Your morning self deserves a calm start.", "Pause here and let the noise settle."),
      PairCopy("Pause before the day even gets going.", "Stepping away now saves the rest of your day."),
    ),
    "midday" to listOf(
      PairCopy("Hit your limit before lunch. Go touch some grass.", "Ten minutes outside beats ten minutes staring at candles."),
      PairCopy("Take a walk. The charts will keep.", "Give your head some air and come back calmer."),
      PairCopy("Good moment for a real break.", "Stretch, grab water, and leave the phone on the desk."),
      PairCopy("Midday circuit-breaker tripped.", "You asked TiltLock to step in right here."),
      PairCopy("Step away for a bit. Nothing urgent is happening here.", "A clear head is worth more than another click."),
      PairCopy("Pause the screen, keep your afternoon.", "Your calm-self rules just did their job."),
    ),
    "evening" to listOf(
      PairCopy("Day's done. Park the phone.", "Let the evening belong to something off-screen."),
      PairCopy("Dinner time. Step away.", "You already put in enough screen time today."),
      PairCopy("Good place to close the book for today.", "Step back and enjoy the rest of your evening."),
      PairCopy("Sunset rule: no chasing after hours.", "Your limit is doing exactly what you set it for."),
      PairCopy("Leave the charts at the door tonight.", "Take a slow breath and switch gears."),
      PairCopy("Evening pause. You have had enough screen glare.", "Tomorrow starts cleaner when you stop on time."),
    ),
    "night" to listOf(
      PairCopy("Wind down. Tomorrow's charts will still be there.", "It's {time}. Give your brain a quiet landing."),
      PairCopy("Good night to log off early.", "Protect your sleep and your peace of mind."),
      PairCopy("Nighttime is for resting, not reacting.", "Put the phone on the charger and step away."),
      PairCopy("Your limit just saved your sleep.", "Let tonight be quiet."),
      PairCopy("It's {time}. Time to call it a night.", "Everything looks clearer after real rest."),
      PairCopy("Close the app and let the night be calm.", "You set this rule while rested. Trust it."),
    ),
  )

  private val lockoutLines: List<PairCopy> = listOf(
    PairCopy("See you at {unlockTime}. Sleep well.", "You locked yourself out until morning. Enjoy the quiet."),
    PairCopy("Locked out until {unlockTime}. Rest easy.", "Nothing to check here until then."),
    PairCopy("Off the clock until {unlockTime}.", "Your earlier self bought you some peace and quiet."),
    PairCopy("Taking a break until {unlockTime}.", "Step away and let the phone rest too."),
    PairCopy("See you at {unlockTime}. Go unwind.", "No charts needed between now and then."),
    PairCopy("Locked in for a break until {unlockTime}.", "Future you will be glad you stepped away."),
  )

  private fun formatLocalTime(cal: Calendar): String {
    val h = cal.get(Calendar.HOUR_OF_DAY)
    val m = cal.get(Calendar.MINUTE)
    val h12 = if (h % 12 == 0) 12 else h % 12
    val suffix = if (h < 12) "AM" else "PM"
    return "$h12:${m.toString().padStart(2, '0')} $suffix"
  }

  private fun formatShortClock(ms: Long): String {
    val c = Calendar.getInstance().apply { timeInMillis = ms }
    val h = c.get(Calendar.HOUR_OF_DAY)
    val m = c.get(Calendar.MINUTE)
    return "$h:${m.toString().padStart(2, '0')}"
  }

  fun formatCountdown(nowMs: Long, unlockAt: Long): String {
    val diffMin = max(1, ceil((unlockAt - nowMs) / 60_000.0).toInt())
    val hours = diffMin / 60
    val mins = diffMin % 60
    val dur = if (hours > 0) "${hours}h ${mins}m" else "${mins}m"
    return "Back at ${formatShortClock(unlockAt)} · $dur"
  }

  private fun hashSeed(seed: String): Long {
    var h = 2166136261L
    for (ch in seed) {
      h = h xor ch.code.toLong()
      h = (h * 16777619L) and 0xFFFFFFFFL
    }
    return h
  }

  fun pick(nowMs: Long, lockedOut: Boolean, unlockAt: Long, previousHeadline: String?): Result {
    val cal = Calendar.getInstance().apply { timeInMillis = nowMs }
    val phase = phaseForHour(cal.get(Calendar.HOUR_OF_DAY))
    val rule = if (lockedOut) "lockout" else "loss"
    val pool = if (lockedOut) lockoutLines else (phaseLines[phase] ?: phaseLines["night"]!!)

    val y = cal.get(Calendar.YEAR)
    val mo = (cal.get(Calendar.MONTH) + 1).toString().padStart(2, '0')
    val d = cal.get(Calendar.DAY_OF_MONTH).toString().padStart(2, '0')
    val seed = "$y-$mo-$d:$rule:$phase"

    val timeStr = formatLocalTime(cal)
    val unlockStr = if (unlockAt > 0L) formatShortClock(unlockAt) else "8:00"
    fun fill(s: String) = s.replace("{time}", timeStr).replace("{unlockTime}", unlockStr)

    var idx = (hashSeed(seed) % pool.size).toInt()
    var picked = pool[idx]
    var headline = fill(picked.headline)
    if (previousHeadline != null && headline == previousHeadline && pool.size > 1) {
      idx = (idx + 1) % pool.size
      picked = pool[idx]
      headline = fill(picked.headline)
    }
    return Result(
      headline = headline,
      subline = fill(picked.subline),
      phase = phase,
      phaseTintHex = phaseTint(phase),
      topBlendHex = topBlend(phase),
    )
  }
}
