package com.sevenpetal.gardenpico.content

import kotlin.math.PI
import kotlin.math.ceil
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.sin
import kotlin.math.sqrt

// All motion is sampled from the same score time as the dancers, including tempo changes.
internal class GardenRhythm {
    var sway = 0.0
        private set
    var lag = 0.0
        private set
    var pulse = 0.0
        private set
    var still = true
        private set
    private val heights = DoubleArray(2)
    private val stretch = DoubleArray(2)
    fun jump(bank: Int) = heights[bank]
    fun stretch(bank: Int) = stretch[bank]
    // Shared by every sector. Order is the morph order in night-paint.mjs.
    val breeze = MutableList(3) { 0f }
    val bell = MutableList(7) { 0f }
    val choir = MutableList(5) { 0f }
    val sprout = MutableList(5) { 0f }

    private fun nod(out: MutableList<Float>, angle: Double, pendulum: Double = angle) {
        for (i in breeze.indices) out[i] = breeze[i]
        out[3] = (cos(angle)-1).toFloat()
        out[4] = sin(angle).toFloat()
        if (out.size == 7) {
            out[5] = (sin(pendulum)-sin(angle)).toFloat()
            out[6] = (cos(angle)-cos(pendulum)).toFloat()
        }
    }

    val friends = Array(7) { Hopper(it) }

    fun update(game: DanceGame) {
        val step = game.beatSeconds
        val intro = game.cue.move == Gesture.READY
        val hold = if (game.frozen) game.cueTime else 0.0
        // The animation clock keeps ticking through the hold, but not during rejection.
        val cutoff = hold + (game.rejectionTime ?: 0.0)
        val stopping = game.frozen || game.foundDelay > 0
        val time = if (intro) game.cueTime - game.cue.seconds else game.phraseTime - hold
        val beats = time / step
        still = game.countdown > 0 || intro || cutoff >= .86 || game.page != Page.PLAY
        val gain = if (still) 0.0 else 1 - smooth(cutoff / .86)
        // Integrate a decelerating sway for the last fraction of a beat.
        val u = (cutoff / .48).coerceAtMost(1.0)
        val phase = PI * (beats + .48 * (u - u*u + u*u*u/3) / step)
        sway = gain * cos(phase)
        lag = gain * sin(phase)
        pulse = -gain * cos(2 * phase)

        breeze[0] = sway.toFloat()
        breeze[1] = lag.toFloat()
        breeze[2] = pulse.toFloat()
        val head = phase - 1.26
        val strength = gain * smooth(time / .14)
        nod(bell, .34*strength*(cos(head)-.22*cos(3*head-.38)), .28*strength*cos(head-.84))
        nod(choir, .105*strength*cos(phase-.78))
        nod(sprout, .17*strength*cos(phase-1.12))

        val coast = cutoff / step
        for (bank in heights.indices) {
            val start = (beats - bank) % 2
            // Once the music cuts, only finish an existing jump. Never launch the next bank.
            val t = if (intro || still || (stopping && start < .12)) 0.0 else start + coast
            val arc = parabola((t - .12) / .8)
            heights[bank] = arc
            stretch[bank] = .045 * arc - .12 * bump(t / .16) - .14 * bump((t - .88) / .30)
        }
        val previous = if (game.phrase == 0) 0.0 else (game.sequence[1].seconds + game.sequence[2].seconds) / step
        for (friend in friends) friend.update(beats, previous, stopping, coast)
    }

    class Hopper(private val index: Int) {
        var angle = 0.0
        var height = 0.0
        var tall = 1.0
        var wide = 1.0
        var arc = 0.0
        var tilt = 0.0

        fun update(beats: Double, previous: Double, stopping: Boolean, coast: Double) {
            val delay = (index * 3 % 7) / 7.0
            // Start the second phrase at the exact spot where the previous flight landed.
            val offset = ceil(previous - delay - .09)
            val local = maxOf(0.0, beats - delay)
            val landing = maxOf(local, ceil(local - .09))
            val beat = if (stopping) minOf(local + coast, landing) else local
            val n = offset + floor(beat)
            val t = beat - floor(beat)
            val flight = ((t - .09) / .82).coerceIn(0.0, 1.0)
            arc = parabola(flight)
            angle = (index - 3.5) * 2*PI/7 + PI/18 * (n + flight - .075*sin(2*PI*flight))
            height = arc * (.436 + .079*cos(index*2.3) + .048*cos(n*PI))
            val contact = 1 - smooth(minOf(t, 1-t) / .145)
            val release = if (stopping) 1 - smooth((coast - (landing - local)) / .24) else 1.0
            tall = 1 + .081 * arc - .15 * contact * release * minOf(1.0, beat*10)
            wide = 1 / sqrt(tall)
            tilt = .125 * arc * (2*flight - 1)
        }
    }
}

private fun smooth(x: Double): Double {
    val t = x.coerceIn(0.0, 1.0)
    return t*t*(3 - 2*t)
}

private fun parabola(t: Double) = if (t in 0.0..1.0) 4*t*(1-t) else 0.0
private fun bump(t: Double) = if (t in 0.0..1.0) sin(PI*t) else 0.0
