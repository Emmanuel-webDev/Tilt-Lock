package expo.modules.tiltguard

/** Mirror of src/core/tilt.ts. Keep thresholds identical (WARN at 70%, TRIPPED at 100%). */
object TiltEvaluator {
  private const val WARN_RATIO = 0.7

  fun level(
    loss: Double, streak: Int, trades: Int,
    lossLimit: Double, streakLimit: Int, tradesLimit: Int,
  ): String {
    val ratios = listOf(
      if (lossLimit > 0) loss / lossLimit else 0.0,
      if (streakLimit > 0) streak.toDouble() / streakLimit else 0.0,
      if (tradesLimit > 0) trades.toDouble() / tradesLimit else 0.0,
    )
    val pressure = ratios.max()
    return when {
      pressure >= 1.0 -> "tripped"
      pressure >= WARN_RATIO -> "warn"
      else -> "ok"
    }
  }
}
