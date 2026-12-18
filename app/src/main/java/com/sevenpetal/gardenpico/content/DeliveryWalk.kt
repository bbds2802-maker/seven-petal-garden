package com.sevenpetal.gardenpico.content

import kotlin.math.PI
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.roundToInt
import kotlin.math.sin

// Plan once at the alarm. The ring closes around the guest without following head turns.
internal class DeliveryWalk(
    starts: List<Start>, private val guestX: Float, private val guestZ: Float, facing: Float,
) {
    data class Start(val x: Float, val z: Float, val yaw: Float)
    data class Pose(val x: Float, val z: Float, val yaw: Float, val progress: Float, val clipTime: Float)

    private fun direction(p: Start) = atan2((guestX-p.x).toDouble(), (guestZ-p.z).toDouble())
    private val catAngle = direction(starts.first())
    private val turn = wrap(facing - catAngle)
    private val paths = starts.mapIndexed { i, p ->
        // Unwrap every lane on the same side of the seam as the cat. Independent shortest
        // turns would send two neighbours through one another when the player looks back.
        val lane = catAngle - i*PI/3
        val initial = lane + wrap(direction(p) - lane)
        val target = catAngle + turn + offsets[i]
        Path(p.yaw.toDouble(), initial, target - initial,
            hypot((guestX-p.x).toDouble(), (guestZ-p.z).toDouble()), radii[i],
            if (i == 1 || i == 2) 1.07 else 1.49)
    }
    val duration = maxOf(DanceGame.minimumWalk, .24 + paths.maxOf { it.length } / 2.42)

    fun pose(index: Int, elapsed: Double): Pose {
        val path = paths[index]
        // Stagger the first step a little. All six settle before the envelope comes up.
        val delay = (index * 2 % 5) * .034
        val time = elapsed - delay
        val span = duration - delay
        val seconds = time.coerceIn(0.0, span)
        val ramp = .22
        val progress = when {
            seconds < ramp -> seconds*seconds / (2*ramp)
            seconds > span-ramp -> span-ramp - (span-seconds)*(span-seconds)/(2*ramp)
            else -> seconds - ramp/2
        } / (span - ramp)

        val radius = path.radius(progress)
        val angle = path.angle + path.turn * progress
        val toward = atan2(-radius * path.turn, path.from - path.to)
        val align = smooth((time + .24) / .42)
        val arrive = smooth((time - span + .38) / .38)
        val yaw = angle + wrap(path.yaw-path.angle) * (1-align) + toward*align*(1-arrive)
        val clip = if (elapsed >= duration) LIFT + elapsed-duration else path.walkFrame(progress)
        return Pose(guestX - (radius*sin(angle)).toFloat(), guestZ - (radius*cos(angle)).toFloat(),
            yaw.toFloat(), progress.toFloat(), clip.toFloat())
    }

    private class Path(val yaw: Double, val angle: Double, val turn: Double,
                       val from: Double, val to: Double, stride: Double) {
        fun radius(t: Double) = from + (to-from)*t
        // Integrate the spiral's length once. The animation follows metres walked, even
        // when the path curves or the frame rate drops.
        private val distances = DoubleArray(33).apply {
            for (i in 1..lastIndex) {
                this[i] = this[i-1] + hypot(to-from, radius((i-.5)/lastIndex)*turn) / lastIndex
            }
        }
        val length = distances.last()
        private val cycles = (length / stride).roundToInt().coerceAtLeast(1)

        fun walkFrame(progress: Double): Double {
            val cursor = progress * distances.lastIndex
            val i = cursor.toInt().coerceIn(0, distances.lastIndex-1)
            val metres = distances[i] + (distances[i+1]-distances[i])*(cursor-i)
            val phase = cycles * metres / length.coerceAtLeast(.001)
            // The baked clip contains start, two repeatable strides and a planted finish.
            return .6 * when {
                phase < .5 -> phase
                phase >= cycles-.5 -> 4 + phase - cycles
                else -> 1 + phase % 1
            }
        }
    }

    companion object {
        const val LIFT = 2.4
        private val offsets = doubleArrayOf(0.0, -.73, -1.84, -PI, 1.84-2*PI, .73-2*PI)
        private val radii = doubleArrayOf(2.58, 3.02, 3.55, 3.8, 3.55, 3.02)
        private fun wrap(angle: Double) = atan2(sin(angle), cos(angle))
        private fun smooth(x: Double): Double {
            val t = x.coerceIn(0.0,1.0)
            return t*t*(3-2*t)
        }
    }
}
