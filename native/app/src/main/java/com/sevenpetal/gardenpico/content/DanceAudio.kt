package com.sevenpetal.gardenpico.content

import android.content.Context
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.PlaybackParams
import android.media.SoundPool
import kotlin.math.abs

internal class DanceAudio(private val context: Context) {
    private data class Track(val level: Int, val phrase: Int)

    private var track: Track? = null
    private var countCue = false
    private var foundCue = false
    private var stampCue = false
    private val soundPool = SoundPool.Builder().setMaxStreams(2).setAudioAttributes(
        AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build(),
    ).build()
    private fun effect(name: String) = context.assets.openFd("sound/$name.wav").use { soundPool.load(it,1) }
    private val bell = effect("countdown")
    private val alarm = effect("caught")
    private val stamp = effect("stamp")
    private var appliedTempo = 1f
    private val players = listOf(
        listOf("mushroom", "choir"),
        listOf("moon-a", "moon-b"),
    ).map { names ->
        names.map { name ->
            MediaPlayer().apply {
                setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
                context.assets.openFd("sound/$name.mp3").use { fd ->
                    setDataSource(fd.fileDescriptor,fd.startOffset,fd.length)
                }
                prepare()
            }
        }
    }

    fun update(game: DanceGame, recoverAudio: Boolean) {
        val counting = game.page == Page.PLAY && game.countdown > 0
        val time = game.rejectionTime ?: -1.0
        val caught = time >= DanceGame.rejectionFill - 1e-8
        val stamped = time >= game.stampAt - 1e-8
        if (counting && !countCue) soundPool.play(bell,.77f,.77f,1,0,1f)
        countCue = counting
        val next = if (game.page == Page.PLAY && game.countdown == 0.0 && game.finish == 0.0 &&
            game.foundDelay == 0.0 && !game.frozen) Track(game.level,game.phrase) else null
        if (track != next) {
            track?.let { players[it.level-1][it.phrase].pause() }
            track = next
            next?.let {
                val player = players[it.level-1][it.phrase]
                player.seekTo(0L,MediaPlayer.SEEK_CLOSEST)
                appliedTempo = game.speed.toFloat()
                player.playbackParams = PlaybackParams().allowDefaults().setSpeed(appliedTempo).setPitch(1f)
                player.start()
            }
        } else if (next != null) {
            if (recoverAudio) {
                val player = players[next.level-1][next.phrase]
                val position = (game.musicSeconds * 1000).toLong()
                player.pause()
                player.seekTo(position,MediaPlayer.SEEK_CLOSEST)
                player.start()
                android.util.Log.i("SevenPetalGarden","Music realigned at ${position}ms")
            }
            val tempo = game.speed.toFloat()
            if (abs(tempo-appliedTempo) > .008f) {
                appliedTempo = tempo
                players[next.level-1][next.phrase].playbackParams =
                    PlaybackParams().allowDefaults().setSpeed(tempo).setPitch(1f)
            }
        }
        // Stop the music at the start of the fill. Sound the alarm only at 100%.
        if (caught && !foundCue) soundPool.play(alarm,.78f,.78f,1,0,1f)
        if (stamped && !stampCue) soundPool.play(stamp,.78f,.78f,1,0,1f)
        foundCue = caught
        stampCue = stamped
    }

    fun pause() {
        track?.let { players[it.level-1][it.phrase].pause() }
        soundPool.autoPause()
    }

    fun resume() {
        track?.let { players[it.level-1][it.phrase].start() }
        soundPool.autoResume()
    }

    fun close() {
        players.flatten().forEach { it.release() }
        soundPool.release()
    }
}
