package com.sevenpetal.gardenpico.content

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.media.audiofx.AcousticEchoCanceler
import android.media.audiofx.NoiseSuppressor
import android.os.SystemClock
import com.pico.spatial.core.math.Quat
import com.pico.spatial.core.math.Vector3
import com.pico.spatial.tracking.hand.HandJoint
import com.pico.spatial.tracking.hand.HandTrackingData
import com.pico.spatial.tracking.hmd.HMDPose
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.isActive
import kotlinx.coroutines.withContext
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.sqrt

internal const val HAND_PERMISSION = "com.picovr.permission.HAND_TRACKING"

internal class NativeInput {
    var head: HMDPose? = null
    var hands: HandTrackingData? = null
    var latestHands = 0L
    var latestHead = 0L
    @Volatile var lastVoice = 0L
    private var baselineHead: Vector3? = null
    private var baselineLeft: Vector3? = null
    private var baselineRight: Vector3? = null
    private var baselineForward: Vector3? = null
    private var earlierHead: Vector3? = null
    private var earlierLeft: Vector3? = null
    private var earlierRight: Vector3? = null
    private var earlierSampleTime = 0L
    private var actionUntil = 0L
    private var neutralHeight = 0f
    private var pushUntil = 0L
    private var priorStop = false
    private var leftPressed = false
    private var rightPressed = false

    fun headNow(): HMDPose? = head.takeIf { SystemClock.uptimeMillis()-latestHead < 350 }
    fun handsNow(): HandTrackingData? = hands.takeIf { SystemClock.uptimeMillis()-latestHands < 350 }

    fun start() {
        neutralHeight = headNow()?.position?.y ?: 0f
        earlierHead = null
        earlierLeft = null
        earlierRight = null
        earlierSampleTime = 0
        actionUntil = 0
        pushUntil = 0
        priorStop = false
    }

    fun pressedHand(): Int? {
        val sample = handsNow()
        val l = sample?.leftPinch?.takeIf { it.isReady }?.pinchValue ?: 0f
        val r = sample?.rightPinch?.takeIf { it.isReady }?.pinchValue ?: 0f
        val newLeft = l > .76f && !leftPressed
        val newRight = r > .76f && !rightPressed
        leftPressed = l > if (leftPressed) .48f else .76f
        rightPressed = r > if (rightPressed) .48f else .76f
        return if (newRight) 1 else if (newLeft) 0 else null
    }

    fun sample(cue: Gesture, stopping: Boolean, micEnabled: Boolean): PlayerSample {
        val h = headNow() ?: return PlayerSample(tracked=false)
        val now = SystemClock.uptimeMillis()
        val data = handsNow()
        val left = data?.left?.joint(HandJoint.Index.WRIST)?.position?.valid()
        val right = data?.right?.joint(HandJoint.Index.WRIST)?.position?.valid()
        val p = h.position
        val front = direction(h.rotation)
        val yaw = atan2(-front.x,-front.z)
        val gazeX = -kotlin.math.sin(yaw)
        val gazeZ = -kotlin.math.cos(yaw)
        val sideX = -gazeZ
        val sideZ = gazeX
        val dt = (now-earlierSampleTime).coerceIn(1,150) / 1000f
        val last = earlierHead
        val horizontal = if (last != null) {
            abs((p.x-last.x)*sideX+(p.z-last.z)*sideZ) / dt
        } else 0f
        val vertical = if (last != null) abs(p.y-last.y)/dt else 0f
        val wristMotion = maxOf(distance(left,earlierLeft),distance(right,earlierRight))
        val active = vertical > .18f || horizontal > .23f || wristMotion > .25f*dt
        if (neutralHeight == 0f) neutralHeight = p.y

        val moves = mutableSetOf<Gesture>()
        if (left != null && right != null) {
            fun reach(wrist: Vector3) = (wrist.x-p.x)*gazeX+(wrist.z-p.z)*gazeZ
            val lSide = (left.x-p.x)*sideX+(left.z-p.z)*sideZ
            val rSide = (right.x-p.x)*sideX+(right.z-p.z)*sideZ
            if (minOf(left.y,right.y) > p.y-.16f) moves += Gesture.UP
            val chest = minOf(reach(left),reach(right)) > .035f && maxOf(left.y,right.y) < p.y-.13f &&
                minOf(left.y,right.y) > p.y-.68f
            if (stopping || !chest) pushUntil = 0
            else if (minOf(reach(left),reach(right)) >= .28f) pushUntil = now+520
            if (now < pushUntil) moves += Gesture.PUSH
            if (lSide < -.21f && rSide > .21f && maxOf(left.y,right.y) < p.y+.08f &&
                minOf(left.y,right.y) > p.y-.58f) moves += Gesture.SPREAD
        }
        if (vertical > .26f || neutralHeight-p.y > .18f && vertical > .07f) {
            actionUntil = now+430
        }
        if (now < actionUntil) moves += Gesture.BOUNCE
        if (horizontal > .16f) moves += Gesture.SWAY
        if (cue == Gesture.SING || stopping) {
            if (listOf(data?.leftPinch,data?.rightPinch).any { it?.isReady == true && it.pinchValue > .76f }) {
                moves += Gesture.SING
            }
        }

        if (stopping && !priorStop) {
            // Previous pose is the last sample before the actual music cut.
            baselineHead = last ?: p
            baselineLeft = earlierLeft ?: left
            baselineRight = earlierRight ?: right
            baselineForward = front
        }
        val freezeMovement = distance(p,baselineHead) > .030f ||
            distance(left,baselineLeft) > .052f || distance(right,baselineRight) > .052f ||
            distance(front,baselineForward) > .075f
        if (stopping) {
            if (baselineLeft == null) baselineLeft = left
            if (baselineRight == null) baselineRight = right
        }
        priorStop = stopping
        earlierHead = p
        earlierLeft = left
        earlierRight = right
        earlierSampleTime = now
        return PlayerSample(moves,if (stopping) freezeMovement else active,
            micEnabled && now-lastVoice < 85,left != null || right != null)
    }
}

private fun Vector3.valid(): Vector3? = takeIf { x.isFinite() && y.isFinite() && z.isFinite() &&
    abs(x)+abs(y)+abs(z) > .0001f }

internal fun distance(a: Vector3?, b: Vector3?): Float {
    if (a == null || b == null) return 0f
    val x = a.x-b.x
    val y = a.y-b.y
    val z = a.z-b.z
    return sqrt(x*x+y*y+z*z)
}

internal fun direction(q: Quat) = Vector3(
    -2*(q.x*q.z+q.w*q.y),
    -2*(q.y*q.z-q.w*q.x),
    2*(q.x*q.x+q.y*q.y)-1,
)

@SuppressLint("MissingPermission")
internal suspend fun listenForVoice(context: Context, loud: (Long)->Unit) = withContext(Dispatchers.IO) {
    if (context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) return@withContext
    val rate = 16000
    val size = AudioRecord.getMinBufferSize(rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
    if (size <= 0) return@withContext
    val record = AudioRecord(MediaRecorder.AudioSource.VOICE_COMMUNICATION,rate,
        AudioFormat.CHANNEL_IN_MONO,AudioFormat.ENCODING_PCM_16BIT,maxOf(size,3200))
    var echo: AcousticEchoCanceler? = null
    var filter: NoiseSuppressor? = null
    try {
        if (record.state != AudioRecord.STATE_INITIALIZED) return@withContext
        echo = runCatching { AcousticEchoCanceler.create(record.audioSessionId)?.apply { enabled = true } }.getOrNull()
        filter = runCatching { NoiseSuppressor.create(record.audioSessionId)?.apply { enabled = true } }.getOrNull()
        record.startRecording()
        val samples = ShortArray(320)
        var noise = .006
        while (currentCoroutineContext().isActive) {
            val read = record.read(samples,0,samples.size,AudioRecord.READ_BLOCKING)
            if (read <= 0) break
            var power = 0.0
            for (i in 0 until read) {
                val sample = samples[i]/32768.0
                power += sample*sample
            }
            val rms = sqrt(power/read)
            if (rms > maxOf(.019,noise*2.8)) loud(SystemClock.uptimeMillis())
            else noise = (noise*.98+rms*.02).coerceIn(.002,.024)
        }
    } finally {
        if (record.recordingState == AudioRecord.RECORDSTATE_RECORDING) record.stop()
        record.release()
        echo?.release()
        filter?.release()
    }
}
