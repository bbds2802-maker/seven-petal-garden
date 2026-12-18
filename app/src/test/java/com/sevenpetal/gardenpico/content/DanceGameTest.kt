package com.sevenpetal.gardenpico.content

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class DanceGameTest {
    @Test
    fun coverDwellRequiresContinuousFocusAndEntersInvitation() {
        val gaze = CoverGaze()
        val game = DanceGame()
        assertTrue(!gaze.update(true, 1.25))
        assertTrue(!gaze.update(false, 0.1))
        assertTrue(!gaze.update(true, 1.25))
        assertTrue(gaze.update(true, 0.25))
        game.select("start")
        assertEquals(Page.INVITATION, game.page)
    }

    private fun begin() = DanceGame().apply {
        select("start")
        select("skip")
    }

    private fun playToResult(game: DanceGame) {
        var last = game.secondsLeft
        repeat(3200) {
            if (game.page != Page.PLAY) return
            val target = if (game.cue.move == Gesture.MOON_BOUNCE) Gesture.BOUNCE else game.cue.move
            val input = if (game.dancing && !game.releaseSoon) PlayerSample(setOf(target)) else PlayerSample()
            game.step(.02,input)
            val seconds = game.secondsLeft
            assertTrue("countdown must decrease",seconds <= last)
            last = seconds
        }
        error("Level did not finish")
    }

    @Test fun followsTheInvitationThroughBothLevelsAndRestarts() {
        val game = DanceGame()
        game.select("start")
        assertEquals(Page.INVITATION,game.page)
        game.select("read")
        assertEquals(Page.STORY,game.page)
        game.select("moves")
        assertEquals(Page.RULES,game.page)
        game.select("play")
        playToResult(game)
        assertEquals(Page.SECOND,game.page)
        assertEquals(6,game.completed)
        game.select("continue")
        assertEquals(Page.MOON_RULES,game.page)
        game.select("play")
        assertEquals(2,game.level)
        playToResult(game)
        assertEquals(Page.RESIDENT,game.page)
        assertEquals(6,game.completed)
        game.select("retry")
        assertEquals(1,game.level)
        assertEquals(Page.PLAY,game.page)
    }

    @Test fun aSilentHoldImmediatelyFlagsMotionAndVoice() {
        for (input in listOf(PlayerSample(moving=true),PlayerSample(loud=true))) {
            val game = begin()
            while (!game.frozen) game.step(.02,PlayerSample(setOf(game.cue.move)))
            game.step(.02,input)
            assertTrue(game.foundDelay > 0)
            val timeLeft = game.secondsLeft
            // Keep the result hidden while the return invitation is on screen.
            game.step(.08,PlayerSample())
            assertTrue(game.suspicion > 0 && game.suspicion < 100)
            assertTrue(game.rejectionTime!! < DanceGame.rejectionApproach)
            game.step(.081,PlayerSample())
            assertEquals(100.0,game.suspicion,.001)
            repeat(100) { game.step(.02,PlayerSample()) }
            assertEquals(Page.PLAY,game.page)
            assertTrue(game.rejectionTime!! > 1.9)
            repeat(140) { game.step(.02,PlayerSample()) }
            assertEquals(Page.FOUND,game.page)
            assertEquals(timeLeft,game.secondsLeft)
            assertEquals(100.0,game.suspicion,.001)
            game.select("retry")
            assertEquals(Page.PLAY,game.page)
            assertEquals(0.0,game.suspicion,.001)
        }
    }

    @Test fun lastDanceSampleDoesNotCountAsMotionDuringSilence() {
        val game = begin()
        while (!game.releaseSoon) game.step(.02,PlayerSample(setOf(game.cue.move)))
        while (!game.frozen) game.step(.02,PlayerSample(moving=true))
        assertEquals(0.0, game.foundDelay, .001)
        game.step(.02,PlayerSample())
        assertEquals(0.0, game.foundDelay, .001)
        game.step(.02,PlayerSample(moving=true))
        assertTrue(game.foundDelay > 0)
    }

    @Test fun sustainedWrongMovesFillTheGauge() {
        val game = begin()
        repeat(850) { game.step(.02,PlayerSample(setOf(Gesture.PUSH),moving=true)) }
        assertEquals(Page.FOUND,game.page)
        assertEquals(100.0,game.suspicion,.001)
    }

    @Test fun activeFeedbackDistinguishesAHitAMissAndTheStopCue() {
        val game = begin()
        while (!game.dancing) game.step(.02,PlayerSample())
        repeat(70) { game.step(.02,PlayerSample(setOf(Gesture.PUSH),moving=true)) }
        assertEquals(Feedback.INCORRECT,game.feedback)
        game.step(.02,PlayerSample(setOf(Gesture.UP)))
        assertEquals(Feedback.CORRECT,game.feedback)
        while (!game.releaseSoon) game.step(.02,PlayerSample(setOf(game.cue.move)))
        assertEquals(Feedback.STOP,game.feedback)
    }
}
