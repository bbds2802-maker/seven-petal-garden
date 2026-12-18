package com.sevenpetal.gardenpico.content

import android.content.Context
import android.graphics.Bitmap
import android.graphics.RectF
import android.util.Log
import android.os.SystemClock
import com.pico.spatial.core.ecs.CollisionComponent
import com.pico.spatial.core.ecs.DrawOrderGroup
import com.pico.spatial.core.ecs.DrawOrderGroupComponent
import com.pico.spatial.core.ecs.InteractableComponent
import com.pico.spatial.core.ecs.resource.PhysicsMaterialResource
import com.pico.spatial.core.ecs.resource.ShapeResource
import com.pico.spatial.core.ecs.Entity
import com.pico.spatial.core.ecs.ModelComponent
import com.pico.spatial.core.ecs.ModelEntity
import com.pico.spatial.core.ecs.ModelFormat
import com.pico.spatial.core.ecs.TransformComponent
import com.pico.spatial.core.ecs.animation.AnimationPlaybackController
import com.pico.spatial.core.ecs.animation.AnimationPlayConfig
import com.pico.spatial.core.ecs.animation.AnimationTransitionMode
import com.pico.spatial.core.ecs.resource.BlendingMode
import com.pico.spatial.core.ecs.resource.MaterialCullingMode
import com.pico.spatial.core.ecs.resource.MeshModel
import com.pico.spatial.core.ecs.resource.MeshResource
import com.pico.spatial.core.ecs.resource.TextureResource
import com.pico.spatial.core.ecs.resource.UnlitMaterial
import com.pico.spatial.core.math.Color4
import com.pico.spatial.core.math.EulerAngles
import com.pico.spatial.core.math.Vector2
import com.pico.spatial.core.math.Vector3
import com.pico.spatial.tracking.hand.HandJoint
import com.pico.spatial.core.math.Quat
import kotlin.math.sqrt
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.sin
import org.json.JSONObject

internal class GardenStage(private val context: Context) {
    private val art = GardenArt(context.assets)
    private val soundtrack = lazy { DanceAudio(context) }
    private val audio by soundtrack
    private var suspended = false
    val game = DanceGame()
    val root = Entity()
    private val world = Entity().also { root.addChild(it); it.enabled = false }
    private val pages = Surface("player-pages",3.05f,1.716f).also { root.addChild(it.entity) }
    private val physics = PhysicsMaterialResource()
    private val buttons = Page.entries.associateWith { page ->
        art.choices(page).map { choice ->
            // The cover has one destination. A system pinch anywhere on the cover confirms it.
            val bounds = if (page == Page.COVER) RectF(0f,0f,1344f,756f) else choice.bounds
            val shape = ShapeResource.createBox(Vector3(
                (bounds.width()+18f)*pages.width/1344f,
                (bounds.height()+20f)*pages.height/756f,
                .035f,
            ))
            val entity = Entity().apply {
                transform.position = Vector3(
                    (bounds.centerX()/1344f-.5f)*pages.width,
                    (.5f-bounds.centerY()/756f)*pages.height,
                    .02f,
                )
                components.set(InteractableComponent())
                components.set(CollisionComponent(collisionShape=listOf(shape),physicsMaterial=physics))
                enabled = false
            }
            pages.entity.addChild(entity)
            MenuButton(entity, shape, choice)
        }
    }
    // The off-centre sprite can sort behind the translucent plate even
    // when its Z is closer. Specify the same ordering for both eyes.
    private val hudOrder = DrawOrderGroup.create()
    private val banner = Surface("lower-hud",2.52f,1.034f).also {
        root.addChild(it.entity)
        it.entity.components.set(DrawOrderGroupComponent(hudOrder,0))
        it.entity.enabled = false
    }
    private val guide = Surface("cue-motion-guide",.574f,.574f).also {
        banner.entity.addChild(it.entity)
        it.entity.components.set(DrawOrderGroupComponent(hudOrder,1))
        it.entity.transform.position = Vector3(-.818f,-.142f,.002f)
    }
    private val returnLetter = Surface("return-invitation",1f,.5625f).also {
        it.entity.enabled = false
    }
    private val cats = Surface("floor-stencil",9.5f,9.5f).also { world.addChild(it.entity) }
    private val left = Entity().also { world.addChild(it); it.enabled = false }
    private val right = Entity().also { world.addChild(it); it.enabled = false }
    private val mittenFits = Array(2) { MittenFit() }

    private var residents = emptyList<Resident>()
    private var entrancePaths = emptyList<List<FloatArray>>()
    private var entranceFps = 24.0
    private var stagingEntrance = false
    private lateinit var backdrop: GardenBackdrop
    private var sceneReady = false
    private var sceneFailed = false
    private var pageKey: CardKey? = null
    private var focusedAction: String? = null
    private var interactivePage: Page? = null
    private var hudKey: List<Any>? = null
    private var guideKey = -1
    private var facing = 0f
    private var worldYaw = 0f
    private var floor = 0f
    private var origin = Vector3(0f,0f,0f)
    private var currentHead = Vector3(0f,1.6f,0f)
    private var previous = Page.COVER
    private var readyMessage = "捏合开始 · 也可注视按钮"
    private var menuStatus = ""
    private var pendingPlay: String? = null
    private val coverGaze = CoverGaze()
    private var gazeProgress = 0
    private var frames = 0
    private var lastAction = 0L
    private var menuPositioned = false
    private var hudYaw: Float? = null
    private var hudCenter: Vector3? = null
    private var menuCenter = Vector3(0f,0f,-2.55f)
    private var menuAge = .24
    private var delivery: DeliveryWalk? = null
    private lateinit var deliverySizes: FloatArray
    private lateinit var grips: Array<FloatArray>
    private var gripFps = 24.0
    private var stampVisible = false

    init {
        pages.entity.place(Vector3(0f,0f,-2.55f),0f)
        renderPage()
    }

    suspend fun load() {
        try {
            val garden = loadModel("garden")
            val grove = loadModel("grove")
            val pods = loadModel("pods")
            for (model in listOf(garden,grove,pods)) world.addChild(model)
            val layout = context.assets.open("scene/rhythm.json").bufferedReader().use { JSONObject(it.readText()) }
            backdrop = GardenBackdrop(garden,grove,pods,layout)
            val radii = listOf(5.05f,4.46f,4.22f,5.45f,5.46f,4.90f)
            residents = radii.mapIndexed { index, radius ->
                val model = loadModel("resident-$index")
                for (part in sequenceOf(model) + model.descendants()) {
                    part.components[ModelComponent::class.java]?.materials
                        ?.filterIsInstance<UnlitMaterial>()?.forEach { it.setApplyToneMapping(false) }
                }
                val anchor = Entity()
                anchor.addChild(model)
                world.addChild(anchor)
                anchor.transform.scaleVector = Vector3(1.53f,1.53f,1.53f)
                Resident(anchor,model,radius)
            }
            val entrance = context.assets.open("scene/entrance.json").bufferedReader().use { JSONObject(it.readText()) }
            entranceFps = entrance.getDouble("fps")
            val paths = entrance.getJSONArray("paths")
            entrancePaths = List(residents.size) { index ->
                val path = paths.getJSONArray(index)
                List(path.length()) { frame ->
                    val sample = path.getJSONArray(frame)
                    FloatArray(4) { component -> sample.getDouble(component).toFloat() }
                }
            }
            cats.entity.transform.position = Vector3(0f,.014f,0f)
            cats.entity.transform.eulerAngles = EulerAngles(-90f,0f,0f)
            cats.replace(art.floorPrint())
            art.guide // Decode the sprite atlas before the first countdown.
            left.addChild(loadModel("mitten"))
            right.addChild(loadModel("mitten"))
            val deliveryData = context.assets.open("scene/delivery.json").bufferedReader().use { JSONObject(it.readText()) }
            gripFps = deliveryData.getDouble("fps")
            val sizes = deliveryData.getJSONArray("sizes")
            deliverySizes = FloatArray(residents.size) { sizes.getDouble(it).toFloat() }
            val grip = deliveryData.getJSONArray("grip")
            grips = Array(grip.length()) { i ->
                val sample = grip.getJSONArray(i)
                FloatArray(4) { sample.getDouble(it).toFloat() }
            }
            residents.first().anchor.addChild(returnLetter.entity)
            returnLetter.replace(art.returnMail(false))
            arrange(0.0)
            // Prepare the local tracks and cues before the first countdown begins.
            audio
            sceneReady = true
            Log.i("SevenPetalGarden","Garden loaded with ${residents.size} residents and ${residents.sumOf { it.animationCount }} dance clips")
        } catch (cancellation: kotlinx.coroutines.CancellationException) {
            throw cancellation
        } catch (error: Exception) {
            Log.e("SevenPetalGarden","Unable to load the native scene",error)
            sceneFailed = true
            pendingPlay = null
            menuStatus = "花园加载失败，请重新打开"
        }
    }

    private suspend fun loadModel(name: String): Entity = context.assets.open("scene/$name.glb").use {
        Entity.loadSuspend(it,ModelFormat.GLTF)
    }

    private fun putBoardAtHead(head: Vector3, yaw: Float) {
        menuCenter = ahead(head,yaw,2.55f,-.03f)
        pages.entity.place(menuCenter,yaw)
    }

    private val frameClock = DanceFrameClock()

    fun frame(elapsed: Double, input: NativeInput, handAllowed: Boolean, micAllowed: Boolean) {
        val dt = frameClock.advance(elapsed, game)
        if (suspended) {
            suspended = false
            if (soundtrack.isInitialized()) audio.resume()
        }
        val head = input.headNow()
        if (head != null) {
            currentHead = root.convertPositionFrom(head.position,null)
            val d = direction(head.rotation)
            facing = atan2(-d.x,-d.z)
        }
        if (head != null && !menuPositioned) {
            putBoardAtHead(currentHead,facing)
            menuPositioned = true
        }
        focusedAction = null
        val pressed = input.pressedHand()
        val queued = pendingPlay
        if (sceneReady && queued != null) {
            pendingPlay = null
            applyChoice(queued)
        }
        if (game.page == Page.PLAY) {
            val sample = input.sample(game.cue.move,game.frozen,micAllowed)
            val wasFrozen = game.frozen
            var remaining = dt
            while (remaining > 1e-7 && game.page == Page.PLAY) {
                val dtStep = minOf(remaining,.025)
                // Substeps share one tracking sample. Don't reuse pre-cut velocity as displacement.
                game.step(dtStep,if (game.frozen && !wasFrozen) PlayerSample() else sample)
                remaining -= dtStep
            }
            audio.update(game, frameClock.recoverAudio)
            if (game.page == Page.PLAY) {
                if (!game.frozen && game.foundDelay == 0.0 && game.finish == 0.0) {
                    val opening = game.entranceTime
                    if (opening != null) lineToCircle(opening)
                    else {
                        if (stagingEntrance) residents.forEach { it.stop() }
                        stagingEntrance = false
                        arrange(game.orbit)
                    }
                }
                animate()
            }
        } else if (game.page == Page.COVER) {
            val start = art.choices(Page.COVER).single()
            val lookingAtStart = head?.let { choice(intersection(it.position,direction(it.rotation)))?.id == start.id } == true
            if (lookingAtStart) focusedAction = start.id
            val held = coverGaze.update(lookingAtStart,dt)
            gazeProgress = ((coverGaze.elapsed/CoverGaze.HOLD_SECONDS)*10).toInt().coerceIn(0,10)
            if (pressed != null || held) choose(start)
        } else {
            val hover = pointAtChoice(input,pressed)
            focusedAction = hover?.id
            if (pressed != null && hover != null) choose(hover)
        }
        if (game.page != previous) {
            Log.i("SevenPetalGarden","Screen ${game.page}")
            menuAge = 0.0
            focusedAction = null
            when (game.page) {
                Page.PLAY -> begin(input)
                Page.INVITATION -> {
                    world.enabled = false
                    putBoardAtHead(currentHead,facing)
                }
                Page.SECOND, Page.FOUND, Page.RESIDENT -> {
                    residents.forEach { it.pause() }
                    world.enabled = false
                    putBoardAtHead(currentHead,facing)
                }
                else -> Unit
            }
        }
        previous = game.page
        // Register the first target after SpatialView has attached the scene root.
        if (interactivePage != game.page) {
            interactivePage?.let { page -> buttons.getValue(page).forEach { it.entity.enabled = false } }
            buttons.getValue(game.page).forEach { it.entity.enabled = true }
            interactivePage = game.page
        }
        val playing = game.page == Page.PLAY
        pages.entity.enabled = !playing
        banner.entity.enabled = playing && delivery == null
        if (playing) updateHud(input) else {
            menuAge = minOf(menuAge+dt,.24)
            val settle = (1-menuAge/.24).toFloat()
            pages.entity.transform.position = Vector3(menuCenter.x,menuCenter.y-.085f*settle*settle,menuCenter.z)
            val scale = 1f-.039f*settle*settle
            pages.entity.transform.scaleVector = Vector3(scale,scale,1f)
            readyMessage = if (handAllowed) "捏合开始 · 也可注视按钮" else "注视按钮进入邀请函"
            renderPage()
        }
        if (!playing) {
            left.enabled = false
            right.enabled = false
        }
    }

    private fun begin(input: NativeInput) {
        input.start()
        delivery = null
        returnLetter.entity.enabled = false
        if (stampVisible) {
            returnLetter.replace(art.returnMail(false))
            stampVisible = false
        }
        for (resident in residents) {
            resident.stop()
            resident.anchor.transform.scaleVector = Vector3(1.53f,1.53f,1.53f)
        }
        // Stage tracking reports floor-relative Y on a calibrated standing boundary. Also handle
        // an eye-level origin, which is used by some PICO simulator and seated configurations.
        floor = if (currentHead.y in 1.05f..2.45f) 0f else currentHead.y-1.58f
        origin = Vector3(currentHead.x,floor,currentHead.z)
        worldYaw = facing
        world.place(origin,worldYaw)
        hudCenter = null
        hudYaw = null
        backdrop.update(game, reset = true)
        world.enabled = true
        lineToCircle(game.entranceTime ?: 0.0)
    }

    private fun lineToCircle(seconds: Double) {
        stagingEntrance = true
        for ((index, resident) in residents.withIndex()) {
            val path = entrancePaths[index]
            val cursor = (seconds * entranceFps).coerceIn(0.0, path.lastIndex.toDouble())
            val base = cursor.toInt()
            val mix = (cursor-base).toFloat()
            val a = path[base]
            val b = path[minOf(base+1,path.lastIndex)]
            fun sample(component: Int) = a[component] + (b[component]-a[component])*mix
            val angle = b[3]-a[3]
            val yaw = a[3] + atan2(sin(angle),cos(angle))*mix
            resident.anchor.place(Vector3(sample(0),sample(1)+.008f,sample(2)),yaw)
            resident.update("entrance",seconds.toFloat(),1f,true,scrub=true)
        }
    }

    private fun animate() {
        backdrop.update(game)
        if (game.countdown > 0 || game.cue.move == Gesture.READY) return
        val time = game.rejectionTime
        if (time != null && time >= DanceGame.rejectionTurn) {
            approach(time)
            return
        }
        val name = "dance_${game.level}_${game.phrase}"
        val t = game.phraseTime.toFloat()
        val tempo = if (game.frozen) 1f else game.speed.toFloat()
        for (resident in residents) resident.update(name,t,tempo,game.foundDelay > 0 || game.finish > 0)
    }

    private fun arrange(orbit: Double) {
        for ((i,resident) in residents.withIndex()) {
            val angle = -i*PI/3-orbit
            resident.anchor.place(Vector3((-sin(angle)*resident.radius).toFloat(),.008f,
                (-cos(angle)*resident.radius).toFloat()),angle.toFloat())
        }
    }

    private fun approach(time: Double) {
        val plan = delivery ?: run {
            val guest = world.convertPositionFrom(currentHead, root)
            val starts = residents.map {
                val p = it.anchor.transform.position
                DeliveryWalk.Start(p.x, p.z, atan2(-p.x, -p.z))
            }
            DeliveryWalk(starts, guest.x, guest.z, facing-worldYaw).also {
                delivery = it
                game.scheduleApproach(it.duration)
                Log.i("SevenPetalGarden","Residents walking to guest for ${it.duration}s")
            }
        }
        for ((index, resident) in residents.withIndex()) {
            val pose = plan.pose(index, time-DanceGame.rejectionApproach)
            val scale = 1.53f + (deliverySizes[index]-1.53f)*pose.progress
            resident.anchor.transform.scaleVector = Vector3(scale,scale,scale)
            resident.anchor.place(Vector3(pose.x,.008f,pose.z),pose.yaw)
            resident.update("deliver",pose.clipTime,1f,true,scrub=true)
        }
        updateReturnLetter(time)
    }

    private fun updateReturnLetter(time: Double) {
        val up = time-game.liftAt
        val hit = time-game.stampAt
        if (up < .20) return
        if (!stampVisible && hit >= 0) {
            stampVisible = true
            returnLetter.replace(art.returnMail(true))
            Log.i("SevenPetalGarden","Cat presenting stamped invitation 007")
        }

        // The paper is a child of the cat, sampled from both palms at the exact
        // playback time of the skinned mesh. Head tracking never moves the letter.
        val cursor = (up * gripFps).coerceIn(0.0, grips.lastIndex.toDouble())
        val i = cursor.toInt()
        val a = grips[i]
        val b = grips[minOf(i+1,grips.lastIndex)]
        fun sample(k: Int) = a[k] + (b[k]-a[k])*(cursor-i).toFloat()
        val opacity = ease(up,.20,.36)*(1-ease(hit,.83,1.02))
        returnLetter.entity.enabled = opacity > 0
        returnLetter.opacity(opacity)
        val width = sample(3)/.95f
        returnLetter.entity.transform.apply {
            position = Vector3(sample(0),sample(1),maxOf(.36f,sample(2)-.018f))
            scaleVector = Vector3(width,width,1f)
            eulerAngles = EulerAngles(-7f-13f*(1-ease(up,.22,.75)),0f,0f)
        }
    }

    private fun ease(time: Double, start: Double, end: Double): Float {
        val t = ((time-start)/(end-start)).coerceIn(0.0,1.0).toFloat()
        return t*t*(3f-2f*t)
    }

    private fun updateHud(input: NativeInput) {
        val prev = hudCenter
        val yaw = hudYaw ?: facing
        val nextYaw = yaw + atan2(sin(facing-yaw),cos(facing-yaw))*.21f
        hudYaw = nextYaw
        val goal = ahead(currentHead,nextYaw,2.76f,-.87f)
        val p = if (prev == null) goal else Vector3(prev.x+(goal.x-prev.x)*.20f,
            prev.y+(goal.y-prev.y)*.20f,prev.z+(goal.z-prev.z)*.20f)
        hudCenter = p
        banner.entity.place(p,nextYaw)
        val key = art.hudKey(game)
        if (key != hudKey && (game.foundDelay > 0 || frames++ % 2 == 0)) {
            hudKey = key
            banner.replace(art.hud(game))
        }
        val motion = art.guide.frame(game)
        if (guideKey != motion) {
            guideKey = motion
            guide.replace(art.guide.tile(motion))
        }
        val hands = input.handsNow()
        for ((index,pair) in listOf(left to hands?.left,right to hands?.right).withIndex()) {
            val (mitten,pose) = pair
            val wrist = pose?.joint(HandJoint.Index.WRIST)
            val knuckle = pose?.joint(HandJoint.Index.INDEX_PROXIMAL)?.position
            val little = pose?.joint(HandJoint.Index.LITTLE_PROXIMAL)?.position
            val fit = mittenFits[index]
            val fitted = if (wrist != null && knuckle != null && little != null) {
                fit.update(pose, wrist.position, knuckle, little)
                handBasis(wrist.position,knuckle,little,index==1,fit.wristOffset)
            } else null
            mitten.enabled = fitted != null
            if (fitted != null) {
                mitten.transform.scaleVector = Vector3(if (index==1) -fit.width else fit.width,
                    fit.length, fit.width)
                mitten.transform.position = world.convertPositionFrom(fitted.first,null)
                mitten.transform.quaternion = world.convertRotationFrom(fitted.second,null)
            }
        }
    }

    private fun renderPage() {
        val status = if (game.page == Page.COVER) readyMessage else menuStatus
        val key = CardKey(game.page,status,if (game.page == Page.COVER) gazeProgress else 0,focusedAction)
        if (key == pageKey) return
        pageKey = key
        pages.replace(art.card(game,status,key.gazeProgress,key.focused))
    }

    private fun choice(point: Vector3?): Choice? {
        if (point == null) return null
        val x = (point.x/pages.width+.5f)*1344
        val y = (.5f-point.y/pages.height)*756
        return art.choices(game.page).firstOrNull {
            val zone = RectF(it.bounds)
            zone.inset(-9f,-10f)
            zone.contains(x,y)
        }
    }

    private fun choose(choice: Choice) {
        val now = SystemClock.uptimeMillis()
        if (now-lastAction < 550) return
        lastAction = now
        if (choice.id in listOf("play","skip","retry") && !sceneReady) {
            if (!sceneFailed) {
                pendingPlay = choice.id
                menuStatus = "正在准备舞池…"
            }
            return
        }
        pendingPlay = null
        applyChoice(choice.id)
    }

    private fun applyChoice(action: String) {
        menuStatus = ""
        game.select(action)
    }

    fun tap(target: Entity?) {
        val selected = buttons.getValue(game.page).firstOrNull { it.entity.getUUID() == target?.getUUID() }
        if (selected != null) choose(selected.choice)
    }

    private fun intersection(source: Vector3, ray: Vector3): Vector3? {
        val panel = pages.entity
        val p = panel.convertPositionFrom(source,null)
        val q = panel.convertPositionFrom(Vector3(source.x+ray.x,source.y+ray.y,source.z+ray.z),null)
        if (q.z-p.z >= -.0001f || p.z <= 0) return null
        val distance = -p.z/(q.z-p.z)
        return Vector3(p.x+distance*(q.x-p.x),p.y+distance*(q.y-p.y),0f)
    }

    private fun pointAtChoice(input: NativeInput, pressed: Int?): Choice? {
        val data = input.handsNow()
        val aiming = (if (pressed == 0) data?.leftAim else data?.rightAim)?.takeIf { it.isReady }?.aimPose
            ?: (if (pressed == null) data?.leftAim?.takeIf { it.isReady }?.aimPose else null)
        val head = input.headNow()
        val from = aiming?.position ?: head?.position ?: return null
        val dir = direction(aiming?.rotation ?: head?.rotation ?: return null)
        val direct = intersection(from,dir)
        val gaze = if (head != null) intersection(head.position,direction(head.rotation)) else null
        val chosen = choice(direct) ?: choice(gaze)
        if (pressed != null && chosen == null && art.choices(game.page).size == 1) {
            // The player can use a centered pinch when a page has one forward action.
            val nearMiddle = (gaze ?: direct)?.let { abs(it.x)<pages.width*.37f && abs(it.y)<pages.height*.44f } == true
            if (nearMiddle) return art.choices(game.page).single()
        }
        return chosen
    }

    fun suspendPlayback() {
        frameClock.reset()
        suspended = true
        if (soundtrack.isInitialized()) audio.pause()
        residents.forEach { it.pause() }
    }

    fun close() {
        for (resident in residents) resident.stop()
        if (soundtrack.isInitialized()) audio.close()
        root.destroy(true)
        buttons.values.flatten().forEach { it.shape.close() }
        physics.close()
        listOf(pages,banner,guide,cats,returnLetter).forEach { it.close() }
    }

    private data class MenuButton(val entity: Entity, val shape: ShapeResource, val choice: Choice)

    private data class CardKey(val page: Page, val status: String, val gazeProgress: Int, val focused: String?)

    private class Resident(val anchor: Entity,val model: Entity,val radius: Float) {
        private var animation: AnimationPlaybackController? = null
        private var selected = ""
        private val skeleton by lazy { model.findSkeletonRootEntity(includeDisabled = true).firstOrNull() }
        private val library by lazy {
            (sequenceOf(model)+model.descendants()).flatMap { entity ->
                entity.getAnimationResources().asSequence().map { clip -> clip.getName() to (entity to clip) }
            }.toMap()
        }

        val animationCount get() = library.size

        fun update(name: String, time: Float, tempo: Float, hold: Boolean, scrub: Boolean = false) {
            if (selected != name) {
                val (owner,clip) = library[name] ?: return
                val target = skeleton ?: owner
                val playback = if (name == "deliver") {
                    val previous = animation
                    target.playAnimation(clip, AnimationPlayConfig(
                        transitionDuration = .22f, transitionMode = AnimationTransitionMode.STOP_AND_CROSSFADE
                    )).also { previous?.close() }
                } else {
                    stop()
                    target.playAnimation(clip)
                }
                selected = name
                animation = null
                if (!playback.valid) {
                    Log.e("SevenPetalGarden","Could not play ${clip.getName()} on ${target.getName()} (skeleton found: ${skeleton != null})")
                    playback.close()
                    return
                }
                animation = playback
                Log.i("SevenPetalGarden","Resident animation ${clip.getName()} on ${target.getName()}, ${playback.getDuration()}s")
            }
            val current = animation ?: return
            val timestamp = time.coerceIn(0f,current.getDuration())
            if (scrub || abs(current.getTime()-timestamp) > .09f) current.setTime(timestamp)
            if (hold) {
                if (!current.isPaused()) current.pause()
            } else if (current.isPaused()) current.resume()
            if (abs(current.getSpeed()-tempo) > .006f) current.setSpeed(tempo)
        }

        fun pause() { animation?.pause() }
        fun stop() {
            animation?.stop()
            animation?.close()
            animation = null
            selected = ""
        }
    }
}

private class Surface(name: String,val width: Float,val height: Float) {
    private val material = UnlitMaterial.create(BlendingMode.TRANSPARENT).apply {
        setBaseColor(Color4(1f,1f,1f,1f))
        setDepthWrite(false)
        setCullingMode(MaterialCullingMode.NONE)
        setApplyToneMapping(false)
    }
    private var texture: TextureResource? = null
    private val mesh = MeshResource.createWithMeshModel(MeshModel(
        positions=listOf(Vector3(-width/2,-height/2,0f),Vector3(width/2,-height/2,0f),
            Vector3(width/2,height/2,0f),Vector3(-width/2,height/2,0f)),
        triangleIndices=listOf(0,1,2,0,2,3),
        uv0=listOf(Vector2(0f,0f),Vector2(1f,0f),Vector2(1f,1f),Vector2(0f,1f))),
        name=name,
    )
    val entity = ModelEntity(mesh,material)

    fun replace(bitmap: Bitmap) {
        val previous = texture
        val next = TextureResource.create(bitmap)
        texture = next
        material.setBaseColorTexture(next)
        previous?.close()
    }

    fun opacity(alpha: Float) {
        material.setBaseColor(Color4(1f,1f,1f,alpha))
    }

    fun close() {
        texture?.close()
        mesh.close()
        material.close()
    }
}

internal val Entity.transform: TransformComponent
    get() = requireNotNull(components[TransformComponent::class.java])

private fun Entity.place(pos: Vector3, yaw: Float) {
    transform.position = pos
    transform.eulerAngles = EulerAngles(0f,yaw*(180/PI).toFloat(),0f)
}

internal fun Entity.descendants(): Sequence<Entity> = sequence {
    for (child in getChildren()) {
        yield(child)
        yieldAll(child.descendants())
    }
}

private fun ahead(p: Vector3,yaw: Float,distance: Float,y: Float) =
    Vector3(p.x-sin(yaw)*distance,p.y+y,p.z-cos(yaw)*distance)

private fun handBasis(wrist: Vector3,index: Vector3,little: Vector3,mirror: Boolean,offset: Float): Pair<Vector3,Quat>? {
    fun minus(a: Vector3,b: Vector3) = Vector3(a.x-b.x,a.y-b.y,a.z-b.z)
    fun scale(a: Vector3,k: Float) = Vector3(a.x*k,a.y*k,a.z*k)
    fun unit(a: Vector3): Vector3? {
        val length = sqrt(a.x*a.x+a.y*a.y+a.z*a.z)
        return if (length.isFinite() && length > .0001f) scale(a,1/length) else null
    }
    fun cross(a: Vector3,b: Vector3) = Vector3(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)
    val fingerMid = Vector3((index.x+little.x)/2,(index.y+little.y)/2,(index.z+little.z)/2)
    val y = unit(minus(fingerMid,wrist)) ?: return null
    val rawX = scale(minus(index,little), if (mirror) -1f else 1f)
    val z = unit(cross(rawX,y)) ?: return null
    val x = cross(y,z)
    val trace = x.x+y.y+z.z
    val q = when {
        trace > 0 -> {
            val s = 2*sqrt(trace+1)
            Quat((y.z-z.y)/s,(z.x-x.z)/s,(x.y-y.x)/s,s*.25f)
        }
        x.x > y.y && x.x > z.z -> {
            val s = 2*sqrt(1+x.x-y.y-z.z)
            Quat(s*.25f,(x.y+y.x)/s,(z.x+x.z)/s,(y.z-z.y)/s)
        }
        y.y > z.z -> {
            val s = 2*sqrt(1+y.y-x.x-z.z)
            Quat((x.y+y.x)/s,s*.25f,(y.z+z.y)/s,(z.x-x.z)/s)
        }
        else -> {
            val s = 2*sqrt(1+z.z-x.x-y.y)
            Quat((z.x+x.z)/s,(y.z+z.y)/s,s*.25f,(x.y-y.x)/s)
        }
    }
    return Vector3(wrist.x+y.x*offset,wrist.y+y.y*offset,wrist.z+y.z*offset) to q
}
