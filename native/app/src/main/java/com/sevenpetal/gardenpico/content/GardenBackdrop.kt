package com.sevenpetal.gardenpico.content

import android.util.Log
import com.pico.spatial.core.ecs.Entity
import com.pico.spatial.core.ecs.TransformComponent
import com.pico.spatial.core.math.EulerAngles
import com.pico.spatial.core.math.Vector3
import kotlin.math.PI
import com.pico.spatial.core.ecs.BlendShapeControllerComponent
import com.pico.spatial.core.ecs.ModelComponent
import com.pico.spatial.core.ecs.resource.UnlitMaterial
import com.pico.spatial.core.math.Color4
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.sin
import org.json.JSONObject

internal class GardenBackdrop(garden: Entity, grove: Entity, props: Entity, layout: JSONObject) {
    private val rhythm = GardenRhythm()
    private var resting = false

    private val rigs = mutableListOf<Pair<BlendShapeControllerComponent,List<Float>>>()
    private val ink = mutableSetOf<UnlitMaterial>()
    private var previousLight = Float.NaN
    private val pods: List<Pod>
    private val hoppers: List<Friend>
    private val ring = layout.getJSONArray("ring").let { heights ->
        FloatArray(heights.length()) { heights.getDouble(it).toFloat() }
    }

    init {
        for (node in garden.descendants() + grove.descendants() + props.descendants()) {
            val name = node.getName()
            val model = node.components[ModelComponent::class.java] ?: continue
            val weights = when (name.substringBefore('_')) {
                "bank", "grove" -> rhythm.breeze
                "bell" -> rhythm.bell
                "choir" -> rhythm.choir
                "sprout" -> rhythm.sprout
                else -> null
            }
            for (mat in model.materials.filterIsInstance<UnlitMaterial>()) {
                mat.setApplyToneMapping(false)
                if (weights != null || name.startsWith("pod_")) ink.add(mat)
            }
            if (weights == null) continue
            val controller = node.components[BlendShapeControllerComponent::class.java]
                ?: BlendShapeControllerComponent().also { node.components.set(it) }
            if (controller.setBlendShapeWeights(weights)) rigs.add(controller to weights)
            else Log.w("SevenPetalGarden","No motion channels for $name on this device")
        }
        val nodes = props.descendants().associateBy { it.getName() }
        val caps = layout.getJSONArray("pods")
        pods = (0 until caps.length()).mapNotNull { i ->
            val transform = nodes["pod_$i"]?.transform ?: return@mapNotNull null
            val spec = caps.getJSONObject(i)
            Pod(transform, transform.position, spec.getInt("bank"), spec.getDouble("half"), spec.getDouble("lift"))
        }
        hoppers = rhythm.friends.mapIndexedNotNull { i, pose ->
            val transform = nodes["hopper_$i"]?.transform ?: return@mapIndexedNotNull null
            Friend(transform, nodes["shade_$i"]?.transform, pose)
        }
        Log.i("SevenPetalGarden", "Rhythm scene: ${rigs.size} wind rigs, ${ink.size} pigment materials, ${pods.size} pods, ${hoppers.size} hoppers")
    }

    fun update(game: DanceGame, reset: Boolean = false) {
        rhythm.update(game)
        if (resting && rhythm.still && !reset) return
        if (resting != rhythm.still) {
            Log.i("SevenPetalGarden", if (rhythm.still) "Garden settled" else "Garden beat ${game.beatSeconds}s")
        }
        resting = rhythm.still
        for ((controller, weights) in rigs) controller.setBlendShapeWeights(weights)
        // The preview modulates display RGB by 1 + 0.32 * 0.14 * cos(2*phase).
        // Native material multipliers operate in linear RGB.
        val light = (1.0 - .098 * rhythm.pulse).toFloat()
        if (light != previousLight) {
            val value = Color4(light,light,light,1f)
            for (material in ink) material.setBaseColor(value)
            previousLight = light
        }
        for (pod in pods) pod.bounce(rhythm)
        for (friend in hoppers) friend.hop(groundAt(friend.pose.angle))
    }

    private fun groundAt(angle: Double): Float {
        if (ring.size == 1) return ring[0]
        val turn = angle / (2*PI)
        val index = (turn - floor(turn)) * ring.size
        val i = index.toInt()
        return ring[i] + (ring[(i+1) % ring.size] - ring[i]) * (index-i).toFloat()
    }

    private class Pod(
        val node: TransformComponent, val home: Vector3, val bank: Int, val half: Double, val lift: Double
    ) {
        fun bounce(rhythm: GardenRhythm) {
            val stretch = rhythm.stretch(bank)
            val dy = lift * rhythm.jump(bank) + half * stretch
            node.position = Vector3(home.x, home.y + dy.toFloat(), home.z)
            node.scaleVector = Vector3(1f, (1+stretch).toFloat(), 1f)
        }
    }

    private class Friend(
        val node: TransformComponent, val shadow: TransformComponent?, val pose: GardenRhythm.Hopper
    ) {
        fun hop(ground: Float) {
            val x = (sin(pose.angle) * 7.36).toFloat()
            val z = (-cos(pose.angle) * 7.36).toFloat()
            val wide = pose.wide.toFloat()
            val degrees = 180/PI
            node.position = Vector3(x, ground + pose.height.toFloat(), z)
            node.eulerAngles = EulerAngles((-.103*pose.arc*degrees).toFloat(), (-pose.angle*degrees).toFloat(),
                (pose.tilt*degrees).toFloat())
            node.scaleVector = Vector3(wide, pose.tall.toFloat(), wide)
            val size = (1 - (1.42/3.38)*pose.arc).toFloat()
            shadow?.position = Vector3(x, ground + .009f, z)
            shadow?.scaleVector = Vector3(size, 1f, size)
        }
    }
}
