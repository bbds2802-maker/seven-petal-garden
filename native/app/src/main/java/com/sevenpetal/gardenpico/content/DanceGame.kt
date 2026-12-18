package com.sevenpetal.gardenpico.content

import kotlin.math.ceil
import kotlin.math.roundToInt

internal enum class Gesture(val label: String) {
    READY("先别跳"), UP("举手摇起来"), PUSH("双手往前推"), STOP("别动了"),
    BOUNCE("蹲下再起来"), SING("一起怪叫吧"), SPREAD("张开胳膊"), SWAY("左右摇起来"),
    MOON_BOUNCE("扭屁股，蹲一蹲")
}

internal enum class Page {
    COVER, INVITATION, STORY, RULES, PLAY, SECOND, MOON_RULES, FOUND, RESIDENT
}

internal data class Cue(val move: Gesture, val seconds: Double)
internal enum class Feedback { NEUTRAL, CORRECT, STOP, INCORRECT }
internal data class PlayerSample(
    val gestures: Set<Gesture> = emptySet(),
    val moving: Boolean = false,
    val loud: Boolean = false,
    val tracked: Boolean = true,
)

internal class DanceGame {
    var page = Page.COVER
        private set
    var level = 1
        private set
    var suspicion = 0.0
        private set
    var elapsed = 0.0
        private set
    var cueTime = 0.0
        private set
    var phraseTime = 0.0
        private set
    var orbit = 0.0
        private set
    var synchronized = false
        private set
    var reason = ""
        private set
    var completed = 0
        private set
    var countdown = 0.0
        private set
    var finish = 0.0
        private set
    var foundDelay = 0.0
        private set
    var round = 0
        private set
    private var idle = 0.0
    private var cueWallTime = 0.0
    private var matchedUntil = 0.0
    private var missed = false
    private var totalJudged = 0.0
    private var totalMatched = 0.0
    private var caughtAt = 0.0

    val sequence get() = if (level == 1) first else second
    val beatSeconds get() = if (level == 1) .5 else .4
    val cue get() = sequence[round]
    val entranceTime get() = when {
        countdown > 0 -> countdownLength-countdown
        cue.move == Gesture.READY -> countdownLength+cueTime
        else -> null
    }
    val speed get() = 1.0 - .14 * ((suspicion - 45.0) / 55).coerceIn(0.0, 1.0)
    val frozen get() = cue.move == Gesture.STOP
    val dancing get() = cue.move != Gesture.READY && !frozen && countdown <= 0 && foundDelay <= 0
    val releaseSoon get() = dancing && sequence.getOrNull(round+1)?.move == Gesture.STOP &&
        cueTime >= cue.seconds - (if (level == 1) 1.45 else 1.6)
    val secondsLeft get() = if (finish > 0) 0 else ceil(
        (sequence.drop(round).sumOf { it.seconds } - cueTime - 1e-7).coerceAtLeast(0.0)
    ).toInt()
    val accuracy get() = (100 * totalMatched / totalJudged.coerceAtLeast(.000001)).roundToInt()
    val phrase get() = if (round < 4) 0 else 1
    // Only the first music file contains the entrance lead-in.
    val musicSeconds get() = when {
        cue.move == Gesture.READY -> cueTime
        phrase == 0 -> sequence.first().seconds + phraseTime
        else -> phraseTime
    }
    private var walkDuration = minimumWalk
    val liftAt get() = rejectionApproach + walkDuration
    val stampAt get() = liftAt + 1.06
    private val rejectionLength get() = stampAt + 1.10
    val rejectionTime get() = if (foundDelay > 0) rejectionLength - foundDelay else null
    val feedback get() = when {
        foundDelay > 0 -> Feedback.INCORRECT
        finish > 0 -> Feedback.NEUTRAL
        releaseSoon || frozen -> Feedback.STOP
        dancing && synchronized -> Feedback.CORRECT
        dancing && missed -> Feedback.INCORRECT
        else -> Feedback.NEUTRAL
    }

    fun select(action: String) {
        when (page to action) {
            Page.COVER to "start", Page.FOUND to "return" -> page = Page.INVITATION
            Page.INVITATION to "read", Page.COVER to "rules" -> page = Page.STORY
            Page.STORY to "moves" -> page = Page.RULES
            Page.SECOND to "continue" -> page = Page.MOON_RULES
            Page.INVITATION to "skip", Page.STORY to "skip", Page.RULES to "play", Page.RESIDENT to "retry" -> start(1)
            Page.MOON_RULES to "play" -> start(2)
            Page.FOUND to "retry" -> start(level)
        }
    }

    private fun start(newLevel: Int) {
        level = newLevel
        page = Page.PLAY
        countdown = countdownLength
        elapsed = 0.0
        suspicion = 0.0
        totalJudged = 0.0
        totalMatched = 0.0
        orbit = 0.0
        phraseTime = 0.0
        completed = 0
        finish = 0.0
        foundDelay = 0.0
        reason = ""
        enter(0)
    }

    private fun enter(index: Int) {
        round = index
        cueTime = 0.0
        cueWallTime = 0.0
        idle = 0.0
        matchedUntil = -1.0
        synchronized = false
        missed = false
        if (index == 4) phraseTime = 0.0
    }

    fun scheduleApproach(duration: Double) {
        val time = rejectionTime ?: return
        if (time > rejectionApproach) return
        walkDuration = maxOf(minimumWalk, duration)
        foundDelay = rejectionLength - time
    }

    private fun fail(message: String) {
        walkDuration = minimumWalk
        reason = message
        synchronized = false
        caughtAt = suspicion
        foundDelay = rejectionLength
    }

    private fun checkStop(input: PlayerSample) {
        if (input.loud || Gesture.SING in input.gestures) {
            fail("音乐停了，大家还听得见你的声音。")
        } else if (input.moving) {
            fail("音乐停了，只有你还在动。")
        }
    }

    fun step(dt: Double, input: PlayerSample) {
        if (page != Page.PLAY) return
        if (foundDelay > 0) {
            foundDelay = (foundDelay-dt).coerceAtLeast(0.0)
            val fill = (rejectionLength-foundDelay).div(rejectionFill).coerceIn(0.0,1.0)
            suspicion = 100 - (100-caughtAt) * (1-fill) * (1-fill)
            if (foundDelay == 0.0) page = Page.FOUND
            return
        }
        if (finish > 0) {
            finish = (finish-dt).coerceAtLeast(0.0)
            if (finish == 0.0) page = if (level == 1) Page.SECOND else Page.RESIDENT
            return
        }
        if (countdown > 0) {
            countdown = (countdown-dt).coerceAtLeast(0.0)
            return
        }
        if (frozen) checkStop(input)
        if (foundDelay > 0) return

        var remaining = dt
        while (remaining > 1e-7 && finish == 0.0 && foundDelay == 0.0) {
            val tempo = if (dancing) speed else 1.0
            val release = releaseSoon
            val tail = if (level == 1) 1.45 else 1.6
            val boundary = if (dancing && !release && sequence.getOrNull(round+1)?.move == Gesture.STOP) {
                cue.seconds - tail
            } else cue.seconds
            val slice = minOf(remaining, (boundary-cueTime).coerceAtLeast(0.0)/tempo, .025)
            if (slice < 1e-8 && boundary < cue.seconds) {
                cueTime = boundary + 1e-8
                continue
            }
            elapsed += slice
            cueTime += slice * tempo
            cueWallTime += slice
            remaining -= slice
            if (dancing || frozen) phraseTime += slice * tempo
            if (dancing) orbit += slice * .082
            if (frozen) {
                suspicion = (suspicion - slice*12).coerceAtLeast(0.0)
            } else if (dancing && !release) {
                judge(slice, input)
            } else {
                synchronized = false
            }
            if (cueTime >= cue.seconds - 1e-7 && foundDelay == 0.0) {
                completed = round
                if (round == sequence.lastIndex) {
                    finish = .6
                } else {
                    enter(round+1)
                    // The sample that crossed the cutoff was captured while music was playing.
                    // Check the first actual stillness sample on the next frame.
                }
            }
        }
    }

    private fun judge(dt: Double, input: PlayerSample) {
        val gesture = if (cue.move == Gesture.MOON_BOUNCE) Gesture.BOUNCE else cue.move
        val current = gesture in input.gestures || gesture == Gesture.SING && input.loud
        val conflicting = !current && (input.gestures.isNotEmpty() || input.loud)
        val motion = input.moving || conflicting
        if (current) matchedUntil = cueWallTime + .4
        if (conflicting) matchedUntil = -1.0
        synchronized = cueWallTime <= matchedUntil
        idle = if (current || motion) 0.0 else idle+dt
        val activeTime = (cueWallTime-1.2).coerceIn(0.0,dt)
        totalJudged += activeTime
        if (synchronized) totalMatched += activeTime
        val miss = when {
            synchronized -> -15 * activeTime
            idle > 1.35 -> 28 * minOf(activeTime,idle-1.35)
            motion -> 80 * activeTime
            else -> 0.0
        }
        missed = miss > 0
        suspicion = (suspicion+miss).coerceIn(0.0,100.0)
        if (suspicion >= 100) {
            fail(when {
                cue.move == Gesture.SING -> "大家都在唱，怎么没听见你？"
                idle > 1.35 -> "大家都在跳，你停得太久啦。"
                else -> "轮到「${cue.move.label}」时，你没跟上。"
            })
        }
    }

    companion object {
        private const val countdownLength = 3.25
        const val rejectionFill = .16
        const val rejectionTurn = rejectionFill + .65
        const val rejectionApproach = rejectionTurn + .24
        const val minimumWalk = 1.45
        private val first = listOf(
            Cue(Gesture.READY,3.77), Cue(Gesture.UP,4.0), Cue(Gesture.PUSH,5.715),
            Cue(Gesture.STOP,3.4), Cue(Gesture.BOUNCE,4.0), Cue(Gesture.SING,5.715), Cue(Gesture.STOP,3.4),
        )
        private val second = listOf(
            Cue(Gesture.READY,4.0), Cue(Gesture.SPREAD,3.2), Cue(Gesture.SWAY,6.4),
            Cue(Gesture.STOP,3.4), Cue(Gesture.SPREAD,3.2), Cue(Gesture.MOON_BOUNCE,6.4), Cue(Gesture.STOP,3.4),
        )
    }
}
