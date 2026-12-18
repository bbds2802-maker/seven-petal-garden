package com.sevenpetal.gardenpico.content

/** A deliberate hold on Start is also usable when a pinch is unavailable. */
internal class CoverGaze {
    var elapsed = 0.0
        private set

    fun update(onStart: Boolean, seconds: Double): Boolean {
        if (!onStart) {
            elapsed = 0.0
        } else {
            elapsed += seconds
        }
        return elapsed >= HOLD_SECONDS
    }

    companion object {
        const val HOLD_SECONDS = 1.5
    }
}
