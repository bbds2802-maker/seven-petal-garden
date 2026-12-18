package com.sevenpetal.gardenpico.content

import com.pico.spatial.core.math.Vector3
import com.pico.spatial.tracking.hand.HandJoint
import com.pico.spatial.tracking.hand.HandPose
import kotlin.math.sqrt

/** Dimensions in metres. Scale around the wrist, leaving the cuff behind it. */
internal class MittenFit {
    var length = 1.11f
        private set
    var width = 1.08f
        private set
    val wristOffset get() = .071f * length
    private var measured = false

    fun update(pose: HandPose, wrist: Vector3, index: Vector3, little: Vector3) {
        // Bone lengths stay constant through a pinch or a closed fist.
        var last = wrist
        var distance = 0f
        for (joint in middleFinger) {
            val next = pose.joint(joint)?.position ?: return
            val segment = separation(last, next)
            if (segment !in 0.006f..0.135f) return
            distance += segment
            last = next
        }
        measure(distance, separation(index, little))
    }

    internal fun measure(fingerChain: Float, palmSpan: Float) {
        if (fingerChain !in 0.115f..0.255f || palmSpan !in 0.035f..0.10f) return
        // The unscaled lining ends 178 mm beyond the wrist, tapering at the tip.
        val targetLength = ((fingerChain + .018f) / .178f).coerceIn(1.04f, 1.27f)
        val targetWidth = ((palmSpan + .051f) / .102f).coerceIn(1.06f, 1.22f)
        // A single noisy sample should move the tip by less than 2 mm.
        if (measured) {
            length += ((targetLength - length) * .08f).coerceIn(-.009f,.009f)
            width += ((targetWidth - width) * .08f).coerceIn(-.009f,.009f)
        } else {
            length = targetLength
            width = targetWidth
        }
        measured = true
    }

    private fun separation(a: Vector3, b: Vector3): Float {
        val x = a.x - b.x
        val y = a.y - b.y
        val z = a.z - b.z
        return sqrt(x*x + y*y + z*z)
    }

    private companion object {
        val middleFinger = arrayOf(HandJoint.Index.MIDDLE_PROXIMAL, HandJoint.Index.MIDDLE_INTERMEDIATE,
            HandJoint.Index.MIDDLE_DISTAL, HandJoint.Index.MIDDLE_TIP)
    }
}
