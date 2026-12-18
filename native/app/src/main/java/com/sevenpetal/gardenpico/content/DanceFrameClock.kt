package com.sevenpetal.gardenpico.content

// The audio player advances between frames. Carry short stalls into the next
// frames of the same song, without advancing the menu or a later song.
internal class DanceFrameClock {
    private var pending = 0.0

    var recoverAudio = false
        private set

    fun reset() {
        pending = 0.0
        recoverAudio = false
    }

    fun advance(elapsed: Double, game: DanceGame): Double {
        if (game.page != Page.PLAY || game.countdown > 0 || game.frozen ||
            game.finish > 0 || game.foundDelay > 0) {
            reset()
            return elapsed.coerceAtMost(.12)
        }
        val available = pending + elapsed
        // Missing a whole beat leaves no trustworthy tracking samples. Keep
        // the score here and move the player back to it, even after EOF.
        recoverAudio = available > .50
        if (recoverAudio) {
            pending = 0.0
            return 0.0
        }
        // At most ten 25 ms substeps with one tracking sample.
        val step = available.coerceAtMost(.25)
        pending = available - step
        return step
    }
}
