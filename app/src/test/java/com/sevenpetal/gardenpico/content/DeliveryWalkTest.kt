package com.sevenpetal.gardenpico.content

import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.sin
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class DeliveryWalkTest {
    private val starts = listOf(5.05,4.46,4.22,5.45,5.46,4.90).mapIndexed { i,r ->
        val yaw = -i*PI/3 - .83
        DeliveryWalk.Start((-sin(yaw)*r).toFloat(), (-cos(yaw)*r).toFloat(), yaw.toFloat())
    }

    @Test fun closeInFromActualPositionsEvenWhenTheGuestLooksBehind() {
        for (yaw in listOf(-3.13f, -1.65f, -.83f, 0f, 1.1f, 2.32f, 3.13f)) {
            val walk = DeliveryWalk(starts, .3f, -.52f, yaw)
            val previous = Array(6) { i -> walk.pose(i, -.24) }
            for ((i,p) in starts.withIndex()) {
                assertEquals(p.x, previous[i].x, .0001f)
                assertEquals(p.z, previous[i].z, .0001f)
            }
            for (frame in 0..(walk.duration*72).toInt()) {
                for (i in previous.indices) {
                    val p = walk.pose(i,frame/72.0)
                    assertTrue(hypot(p.x-previous[i].x,p.z-previous[i].z) < .065f)
                    assertTrue(hypot(p.x-.3f,p.z+.52f) >= 2.55f)
                    assertTrue(p.clipTime in 0f..2.4001f)
                    previous[i] = p
                }
                for (i in previous.indices) for (j in 0 until i) {
                    val p = previous[i]
                    val q = previous[j]
                    assertTrue(hypot(p.x-q.x,p.z-q.z) > 1.6f)
                }
            }
            val cat = walk.pose(0,walk.duration)
            val stamp = walk.pose(0,walk.duration+1.06)
            assertEquals(.3f-2.58f*sin(yaw),cat.x,.0001f)
            assertEquals(-.52f-2.58f*cos(yaw),cat.z,.0001f)
            assertEquals(cat.x, stamp.x, .0001f)
            assertEquals(cat.z, stamp.z, .0001f)
            assertEquals(3.46f,stamp.clipTime,.0001f)
        }
    }

    @Test fun longWalkDelaysStampAndResultWithoutRestartingAlarm() {
        val game = DanceGame()
        game.select("start")
        game.select("skip")
        while (!game.dancing) game.step(.02,PlayerSample())
        while (game.foundDelay == 0.0) game.step(.02,PlayerSample(setOf(Gesture.PUSH)))
        game.step(.85,PlayerSample())
        game.scheduleApproach(4.2)
        assertEquals(.85, game.rejectionTime!!, .0001)
        game.step(4.6,PlayerSample())
        assertTrue(game.rejectionTime!! in game.liftAt..game.stampAt)
        game.step(1.1,PlayerSample())
        assertTrue(game.rejectionTime!! > game.stampAt)
        assertEquals(Page.PLAY,game.page)
        game.step(1.0, PlayerSample())
        assertEquals(Page.FOUND,game.page)
        game.select("retry")
        assertEquals(null,game.rejectionTime)
    }
}
