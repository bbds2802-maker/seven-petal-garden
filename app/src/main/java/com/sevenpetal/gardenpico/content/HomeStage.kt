package com.sevenpetal.gardenpico.content

import android.Manifest
import android.content.pm.PackageManager
import android.os.SystemClock
import android.util.Log
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.compose.foundation.layout.fillMaxSize
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import com.pico.spatial.tracking.hand.HandTrackingProvider
import com.pico.spatial.tracking.hmd.HMDTrackingProvider
import com.pico.spatial.ui.foundation.content.SpatialView
import com.pico.spatial.ui.foundation.gesture.TargetEntity
import com.pico.spatial.ui.foundation.gesture.detectSpatialTapGesture
import com.pico.spatial.ui.platform.LocalStageUpperLimbRenderModelManager
import com.pico.spatial.ui.platform.ability.StageParamsUpdater
import com.pico.spatial.ui.platform.ability.UpperLimbRenderMode
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.conflate
import kotlinx.coroutines.launch

@Composable
fun HomeStage() {
    val context = LocalContext.current
    val lifecycle = LocalLifecycleOwner.current.lifecycle
    val limbs = LocalStageUpperLimbRenderModelManager.current
    val input = remember { NativeInput() }
    var stage by remember { mutableStateOf<GardenStage?>(null) }
    var hand by remember { mutableStateOf(context.checkSelfPermission(HAND_PERMISSION) == PackageManager.PERMISSION_GRANTED) }
    var mic by remember { mutableStateOf(context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) }
    val permissions = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) {
        hand = context.checkSelfPermission(HAND_PERMISSION) == PackageManager.PERMISSION_GRANTED
        mic = context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
    }

    SpatialView(
        modifier = Modifier.fillMaxSize().pointerInput(context) {
            detectSpatialTapGesture(context, targetedToEntity = TargetEntity.any()) { tap ->
                stage?.tap(tap.targetEntity)
            }
        },
        initial = { content,_ ->
            stage = GardenStage(context.applicationContext).also { content.addEntity(it.root) }
        },
    )

    LaunchedEffect(stage) {
        val garden = stage ?: return@LaunchedEffect
        garden.load()
    }
    LaunchedEffect(lifecycle,stage) {
        if (stage == null) return@LaunchedEffect
        if (!hand || !mic) permissions.launch(listOfNotNull(
            HAND_PERMISSION.takeUnless { hand },
            Manifest.permission.RECORD_AUDIO.takeUnless { mic },
        ).toTypedArray())
    }
    LaunchedEffect(lifecycle,stage,hand,mic,limbs) {
        val garden = stage ?: return@LaunchedEffect
        lifecycle.repeatOnLifecycle(Lifecycle.State.RESUMED) {
            coroutineScope {
                launch {
                    val hmd = HMDTrackingProvider()
                    try {
                        Log.i("SevenPetalGarden","Head tracking start: ${hmd.start()}")
                        hmd.dataFlow.conflate().collect {
                            input.head = it.hmdPose
                            input.latestHead = SystemClock.uptimeMillis()
                        }
                    } finally {
                        hmd.stop()
                    }
                }
                if (hand) launch {
                    val provider = HandTrackingProvider()
                    try {
                        Log.i("SevenPetalGarden","Hand tracking start: ${provider.start()}")
                        provider.dataFlow.conflate().collect {
                            input.hands = it
                            input.latestHands = SystemClock.uptimeMillis()
                        }
                    } finally {
                        provider.stop()
                    }
                }
                if (mic) launch {
                    try {
                        listenForVoice(context.applicationContext) { input.lastVoice = it }
                    } catch (error: CancellationException) {
                        throw error
                    } catch (error: Exception) {
                        Log.w("SevenPetalGarden","Microphone unavailable",error)
                    }
                }
                // The compositor can draw live fingers over an opaque mesh.
                // Only change its visual layer. HandTrackingProvider stays active.
                var hidden = false
                fun showMittens(onlyMittens: Boolean) {
                    if (hidden == onlyMittens) return
                    val mode = if (onlyMittens) UpperLimbRenderMode.Hidden else UpperLimbRenderMode.Default
                    val result = limbs.setUpperLimbRenderMode(mode)
                    if (result is StageParamsUpdater.UpdateResult.Failure) {
                        Log.w("SevenPetalGarden","System hands $mode unavailable: ${result.reason}")
                    } else {
                        Log.i("SevenPetalGarden","System hands $mode")
                    }
                    hidden = onlyMittens
                }
                try {
                    var last = 0L
                    while (true) {
                        val now = withFrameNanos { it }
                        val elapsed = if (last == 0L) 0.0 else ((now-last)*1e-9).coerceAtLeast(0.0)
                        last = now
                        garden.frame(elapsed,input,hand,mic)
                        showMittens(hand && garden.game.page == Page.PLAY)
                    }
                } finally {
                    showMittens(false)
                    garden.suspendPlayback()
                }
            }
        }
    }
    DisposableEffect(stage) {
        val garden = stage
        onDispose { garden?.close() }
    }
}
