package com.sevenpetal.gardenpico.content

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class MittenFitTest {
    @Test fun coversExtendedFingerWithCuffBehindWrist() {
        for (length in listOf(.155f, .185f, .207f)) {
            val fit = MittenFit()
            fit.measure(length, .06f)
            assertTrue(fit.wristOffset + .1067f * fit.length >= length + .016f)
            assertTrue(fit.wristOffset - .0883f * fit.length < -.017f)
        }
    }

    @Test fun ignoresLostTrackingAndDampsNoise() {
        val fit = MittenFit()
        fit.measure(.19f, .063f)
        val before = fit.length
        fit.measure(Float.NaN, .06f)
        fit.measure(0f, 0f)
        assertEquals(before, fit.length, 0f)
        fit.measure(.16f, .05f)
        assertTrue(fit.length in before-.01f..before)
    }

    @Test fun differentHandsScaleIndependentlyWithinLimits() {
        val left = MittenFit()
        val right = MittenFit()
        left.measure(.125f, .04f)
        right.measure(.25f, .099f)
        assertEquals(1.04f, left.length, .0001f)
        assertEquals(1.06f, left.width, .0001f)
        assertEquals(1.27f, right.length, .0001f)
        assertEquals(1.22f, right.width, .0001f)
    }
}
