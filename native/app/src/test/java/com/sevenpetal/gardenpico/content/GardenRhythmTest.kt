package com.sevenpetal.gardenpico.content

import kotlin.math.abs
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class GardenRhythmTest {
    private val game = DanceGame().apply {
        select("start")
        select("skip")
    }
    private val rhythm = GardenRhythm()

    private fun advance(seconds: Double, input: PlayerSample = PlayerSample()) {
        game.step(seconds, input)
        rhythm.update(game)
    }

    private fun assertStill() {
        for (rig in listOf(rhythm.breeze, rhythm.bell, rhythm.choir, rhythm.sprout)) {
            assertTrue(rig.all { it == 0f })
        }
        for (value in listOf(rhythm.sway, rhythm.pulse, rhythm.jump(0), rhythm.jump(1))) {
            assertEquals(0.0, value, .0001)
        }
    }

    private fun startMusic() {
        advance(.2)
        assertStill()
        advance(game.countdown)
        advance(.17)
        assertEquals(Gesture.READY, game.cue.move)
        assertStill()
        advance(game.cue.seconds - game.cueTime)
        assertTrue(game.dancing)
    }

    @Test fun shortFrameStallsDoNotAccumulatePhaseError() {
        val clock = DanceFrameClock()
        assertEquals(.12, clock.advance(.55,game), 1e-8)
        startMusic()
        val frames = listOf(.18, .37, .09, .16, .05, .15)
        repeat(3) {
            for (frame in frames) {
                val dt = clock.advance(frame,game)
                assertTrue(dt <= .25)
                advance(dt, PlayerSample(setOf(Gesture.UP)))
            }
        }
        assertEquals(3.0, game.phraseTime, 1e-7)
        assertEquals(1.0, rhythm.sway, 1e-7)
        clock.advance(.45,game)
        clock.reset()
        assertEquals(0.0, clock.advance(0.0,game), 1e-8)
    }

    @Test fun longGapsKeepTheLastPoseAndRecoverTheRightTrack() {
        val clock = DanceFrameClock()
        startMusic()
        advance(.75)
        assertEquals(4.52,game.musicSeconds,.0001)
        val angle = rhythm.bell[4]
        advance(clock.advance(6.8,game), PlayerSample(setOf(Gesture.PUSH)))
        assertTrue(clock.recoverAudio)
        assertEquals(angle, rhythm.bell[4])
        assertEquals(.75,game.phraseTime,.0001)
        advance(clock.advance(.02,game))
        assertTrue(!clock.recoverAudio)
        repeat(2) { advance(game.cue.seconds-game.cueTime,PlayerSample(setOf(game.cue.move))) }
        advance(game.cue.seconds-game.cueTime)
        advance(.8)
        assertEquals(.8,game.musicSeconds,.0001)
    }

    @Test fun flowerAndTasselsFollowDifferentArcs() {
        startMusic()
        advance(.25)
        assertEquals(1.0, rhythm.lag, .0001)
        assertEquals(1.0, rhythm.pulse, .0001)
        val head = Math.PI/2 - 1.26
        val turn = .34*(kotlin.math.cos(head)-.22*kotlin.math.cos(3*head-.38))
        val drop = .28*kotlin.math.cos(head-.84)
        assertEquals(kotlin.math.sin(turn), rhythm.bell[4].toDouble(), .0001)
        assertEquals(kotlin.math.sin(drop), (rhythm.bell[4]+rhythm.bell[5]).toDouble(), .0001)
        assertTrue(rhythm.choir[4] != rhythm.sprout[4])
        advance(.5)
        assertTrue(rhythm.bell[4] < 0)
    }

    @Test fun banksAlternateAtBothTemposAndSettleOnSilence() {
        for (beat in listOf(.5, .4)) {
            startMusic()
            fun atBeat(index: Double) = advance(index * beat - game.phraseTime)
            atBeat(.125)
            val pulse = rhythm.pulse
            val sway = rhythm.sway
            atBeat(.52)
            assertEquals(1.0, rhythm.jump(0), .03)
            assertEquals(0.0, rhythm.jump(1), .001)
            atBeat(.625)
            assertTrue(pulse * rhythm.pulse < 0)
            atBeat(1.125)
            assertTrue(sway * rhythm.sway < 0)
            atBeat(1.52)
            assertEquals(0.0, rhythm.jump(0), .001)
            assertEquals(1.0, rhythm.jump(1), .03)

            repeat(2) { advance(game.cue.seconds - game.cueTime, PlayerSample(setOf(game.cue.move))) }
            assertTrue(game.frozen)
            advance(.1)
            assertTrue(abs(rhythm.sway) + abs(rhythm.pulse) > .001)
            advance(.8)
            assertStill()

            if (game.level == 1) {
                repeat(900) {
                    val follow = game.dancing && !game.releaseSoon
                    advance(.02, if (follow) PlayerSample(setOf(game.cue.move)) else PlayerSample())
                }
                assertEquals(Page.SECOND, game.page)
                game.select("continue")
                game.select("play")
            }
        }
    }

    @Test fun gettingCaughtMidDanceSettlesAndRetryResetsTheGarden() {
        startMusic()
        advance(3.0, PlayerSample(setOf(Gesture.PUSH), moving = true))
        assertTrue(game.foundDelay > 0)
        advance(.9)
        assertStill()
        advance(game.foundDelay)
        assertEquals(Page.FOUND, game.page)
        game.select("retry")
        rhythm.update(game)
        assertTrue(game.countdown > 0)
        assertStill()
    }

    @Test fun hoppersLandWithoutStartingAnotherJumpOrTeleportingBetweenPhrases() {
        startMusic()
        repeat(2) { advance(game.cue.seconds - game.cueTime, PlayerSample(setOf(game.cue.move))) }
        assertTrue(game.frozen)
        assertTrue(rhythm.friends.any { it.height > .25 })
        assertTrue(rhythm.jump(1) > .8)
        repeat(24) {
            advance(.04)
            assertEquals(0.0, rhythm.jump(0), .0001)
        }
        val landed = rhythm.friends.map { it.angle }
        for (friend in rhythm.friends) {
            assertEquals(0.0, friend.height, .0001)
            assertEquals(1.0, friend.tall, .0001)
        }
        advance(game.cue.seconds - game.cueTime)
        assertEquals(1, game.phrase)
        for ((i, friend) in rhythm.friends.withIndex()) {
            assertEquals(landed[i], friend.angle, .0001)
        }
    }
}
