package com.sevenpetal.gardenpico.content

import android.content.res.AssetManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import java.util.Locale
import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.PI
import kotlin.math.ceil
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.roundToInt
import kotlin.math.sin

internal data class Choice(val id: String, val bounds: RectF, val label: String = "", val ink: Int = 0)

internal class GardenArt(private val assets: AssetManager) {
    private val cream = Color.rgb(255,229,206)
    private val coral = Color.rgb(250,139,126)
    private val mint = Color.rgb(163,227,200)
    private val lavender = Color.rgb(193,174,219)
    private val blue = Color.rgb(57,56,92)
    private val black = Color.rgb(8,5,11)
    private val raspberry = Color.rgb(163,59,64)
    private val face = Typeface.createFromAsset(assets,"cards/garden.ttf")
    private val art = mutableMapOf<String,Bitmap>()
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
    private val width = 1344
    private val height = 756

    fun load(file: String): Bitmap = art.getOrPut(file) {
        assets.open("cards/$file").use { BitmapFactory.decodeStream(it) ?: error("Missing art $file") }
    }

    fun returnMail(stamped: Boolean): Bitmap {
        val original = load("return-007.png")
        if (stamped) return original
        return art.getOrPut("return-paper-before-stamp") {
            val w = original.width
            val h = original.height
            val source = IntArray(w*h)
            original.getPixels(source,0,w,0,0,w,h)
            val before = source.copyOf()
            fun sample(x: Float,y: Float) = source[y.roundToInt().coerceIn(0,h-1)*w+x.roundToInt().coerceIn(0,w-1)]
            fun curve(value: Float,a: Float,b: Float): Float {
                val t = ((value-a)/(b-a)).coerceIn(0f,1f)
                return t*t*(3-2*t)
            }
            fun mix(a: Int,b: Int,t: Float): Int {
                fun channel(x: Int,y: Int) = (x+(y-x)*t).roundToInt()
                return Color.argb(channel(Color.alpha(a),Color.alpha(b)),channel(Color.red(a),Color.red(b)),
                    channel(Color.green(a),Color.green(b)),channel(Color.blue(a),Color.blue(b)))
            }
            // Sample the unprinted panel and continue the envelope fold under the original red seal.
            for (y in 77..483) for (x in 793..1199) {
                val mask = 1f-curve(hypot((x-996).toFloat(),(y-280).toFloat()),198f,203f)
                if (mask <= 0f || x >= w || y >= h) continue
                val at = y*w+x
                val color = source[at]
                val fold = 320f+.424f*minOf(x-38f,1306f-x)
                val cover = curve(y.toFloat(),fold-3f,fold+1f)
                val paper = sample(757f+18f*sin(x*.057f),y.toFloat().coerceIn(86f,468f))
                val ink = 1f-curve(Color.green(color)/255f,.54f,.72f)
                val sleeve = sample(1220f+17f*sin(x*.061f),y-.424f*(1220f-x+17f*sin(x*.061f)))
                before[at] = mix(mix(color,paper,mask*ink),sleeve,mask*cover)
            }
            Bitmap.createBitmap(before,w,h,Bitmap.Config.ARGB_8888)
        }
    }

    private fun rect(x: Number,y: Number,w: Number,h: Number) =
        RectF(x.toFloat(),y.toFloat(),x.toFloat()+w.toFloat(),y.toFloat()+h.toFloat())

    fun choices(page: Page): List<Choice> = when (page) {
        Page.COVER -> listOf(Choice("start",rect(489,613,366,64),"ENTER VR",coral))
        Page.INVITATION -> listOf(
            Choice("read",rect(969,549,240,72),"接受邀请",blue),
            Choice("skip",rect(697,549,247,72),"跳过引导",Color.rgb(119,94,126)),
        )
        Page.STORY -> listOf(
            Choice("moves",rect(759,590,323,72),"查看动作",coral),
        )
        Page.RULES -> listOf(Choice("play",rect(750,610,343,88)))
        Page.SECOND -> listOf(Choice("continue",rect(448,608,448,96)))
        Page.MOON_RULES -> listOf(Choice("play",rect(750,610,343,88),"开始第二关",coral))
        Page.FOUND -> listOf(
            Choice("retry",rect(275,618,389,81)),
            Choice("return",rect(678,618,390,81)),
        )
        Page.RESIDENT -> listOf(Choice("retry",rect(450,608,440,92)))
        Page.PLAY -> emptyList()
    }

    fun card(game: DanceGame, status: String, gazeProgress: Int, focused: String?): Bitmap {
        val page = game.page
        val name = when (page) {
            Page.COVER -> "cover.png"
            Page.INVITATION -> "invite.webp"
            Page.STORY -> "story.webp"
            Page.RULES, Page.MOON_RULES -> "rules.webp"
            Page.FOUND -> "out.webp"
            Page.SECOND -> "second.png"
            Page.RESIDENT -> "win.webp"
            Page.PLAY -> error("HUD is rendered separately")
        }
        val bitmap = Bitmap.createBitmap(width,height,Bitmap.Config.ARGB_8888)
        val c = Canvas(bitmap)
        val image = load(name)
        val dst = rect(0,0,width,height)
        c.drawBitmap(image,null,dst,paint)
        if (page == Page.INVITATION) {
            // Sample the blank paper just above the existing engraved button.
            val kx = image.width / width.toFloat()
            val ky = image.height / height.toFloat()
            c.drawBitmap(image,Rect((697*kx).toInt(),(495*ky).toInt(),(1233*kx).toInt(),(545*ky).toInt()),
                rect(697,547,536,88),paint)
        }
        if (page == Page.STORY) {
            fill(c,rect(630,328,624,314),Color.BLACK)
            val lines = listOf(
                "午夜，六位居民为您留了第七个位置。",
                "他们说，今晚要找出混进来的那个人。",
                "戴上兔子手套，混入其中，跟着他们跳。",
                "嘘，别让他们发现是您。",
            )
            val rows = floatArrayOf(348f,397f,459f,511f)
            lines.forEachIndexed { i, text ->
                line(c,text,920f,rows[i],if (i==3) 30f else 27f,if (i==1||i==3) coral else cream,574f)
            }
        }
        if (page == Page.MOON_RULES) {
            fill(c,rect(721,64,400,130),Color.BLACK)
            line(c,"第二关",922f,133f,52f,cream,300f)
            fill(c,rect(595,375,654,152),Color.BLACK)
            val labels = listOf("张开手","左右摇","别动了","张开手","扭屁股","别动了")
            for (i in labels.indices) {
                val x = 644f+i*111f
                guide.draw(c,guide.lesson[i],RectF(x-53f,377f,x+53f,483f))
                line(c,labels[i],x,504f,21f,cream,104f)
            }
            fill(c,rect(746,606,348,90),Color.BLACK)
        }
        if (page == Page.FOUND) {
            fill(c,rect(375,450,594,72),Color.BLACK)
            line(c,game.reason,672f,469f,27f,coral,580f)
            val stats = String.format(Locale.ROOT,"%.1f 秒   ·   契合度 %d%%   ·   通过 %d / 6 轮",
                game.elapsed,game.accuracy,game.completed)
            line(c,stats,672f,505f,25f,lavender,590f)
            // Illuminate the round tokens according to the same score as the text.
            val tokens = floatArrayOf(446f,523f,594f,668f,746f,817f,891f)
            for (i in 0 until 6) {
                val x = tokens[i]
                val glows = i < game.completed
                if (glows && i >= 2 || !glows && i < 2) {
                    paint.color = if (glows) coral else black
                    paint.alpha = if (glows) 84 else 182
                    c.drawOval(x-32f,538f,x+32f,594f,paint)
                    paint.alpha = 255
                }
            }
        }
        for (action in choices(page)) {
            if (page == Page.COVER) {
                coverButton(c,action)
            } else if (action.label.isNotEmpty()) {
                plaque(c,action.bounds,action.label,action.ink,if(action.ink == coral) black else cream)
            }
            if (action.id == focused) {
                val halo = RectF(action.bounds).apply { inset(-4f,-3f) }
                paint.color = Color.argb(125,255,216,183)
                paint.style = Paint.Style.STROKE
                paint.strokeWidth = 2f
                val corner = if (page == Page.COVER) halo.height()/2 else 12f
                c.drawRoundRect(halo,corner,corner,paint)
                paint.style = Paint.Style.FILL
                paint.alpha = 255
            }
        }

        if (status.isNotEmpty()) line(c,status,672f,734f,21f,cream,680f)
        if (gazeProgress > 0) {
            paint.color = cream
            val button = choices(Page.COVER).single().bounds
            val x = button.left+22f
            val y = button.bottom+9f
            c.drawRoundRect(x,y,x+(button.width()-44f)*gazeProgress/10,y+4f,2f,2f,paint)
        }

        // The extent of the texture dissolves before the geometry ends in the headset.
        paint.xfermode = PorterDuffXfermode(PorterDuff.Mode.DST_IN)
        val mask = intArrayOf(Color.TRANSPARENT,Color.BLACK,Color.BLACK,Color.TRANSPARENT)
        for (horizontal in listOf(true,false)) {
            val ends = if (horizontal) .017f else .025f
            paint.shader = android.graphics.LinearGradient(0f,0f,if(horizontal) width.toFloat() else 0f,
                if(horizontal) 0f else height.toFloat(),mask,floatArrayOf(0f,ends,1f-ends,1f),Shader.TileMode.CLAMP)
            c.drawRect(dst,paint)
        }
        paint.shader = null
        paint.xfermode = null
        return bitmap
    }

    fun floorPrint(): Bitmap {
        val bitmap = Bitmap.createBitmap(1024,1024,Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        val marks = assets.open("cards/floor-cats.json").bufferedReader().use { org.json.JSONArray(it.readText()) }
        val anchors = listOf(Triple(335f,321f,-25f),Triple(590f,392f,37f),Triple(624f,620f,118f),
            Triple(370f,715f,192f),Triple(202f,553f,281f))
        canvas.scale(1024f/600,1024f/600)
        for ((index,anchor) in anchors.withIndex()) {
            val mark = marks.getJSONObject(index)
            val shape = androidx.core.graphics.PathParser.createPathFromPathData(mark.getString("path"))
            for (side in listOf(0f,180f)) {
                canvas.save()
                canvas.translate(300f,300f)
                canvas.rotate(side+index*36f-7.5f)
                canvas.translate(0f,-232f)
                canvas.scale(.48f,-.56f)
                canvas.rotate(-anchor.third)
                canvas.translate(-anchor.first,-anchor.second)
                paint.color = Color.rgb(155,115,145)
                paint.alpha = 191
                canvas.drawPath(shape,paint)
                paint.alpha = 255
                paint.xfermode = PorterDuffXfermode(PorterDuff.Mode.DST_OUT)
                val eyes = mark.getJSONArray("eyes")
                for (i in 0 until eyes.length()) {
                    val eye = eyes.getJSONArray(i)
                    val x = eye.getDouble(0).toFloat()
                    val y = eye.getDouble(1).toFloat()
                    val rx = eye.getDouble(2).toFloat()
                    val ry = eye.getDouble(3).toFloat()
                    canvas.save()
                    canvas.rotate((eye.getDouble(4)*180/PI).toFloat(),x,y)
                    canvas.drawOval(x-rx,y-ry,x+rx,y+ry,paint)
                    canvas.restore()
                }
                paint.xfermode = null
                canvas.restore()
            }
        }
        return bitmap
    }

    private fun text(game: DanceGame): Pair<String,String> = when {
        game.foundDelay > 0 -> "你被发现了" to game.reason
        game.finish > 0 -> "跳完啦" to ""
        game.countdown > 0 -> (if (game.level == 1) "午夜舞会" else "第二关") to
            "站好啦  ${ceil(game.countdown).toInt()}"
        game.releaseSoon -> "要停啦" to "慢慢停下，别出声"
        game.frozen -> "别动了" to "嘘，别出声"
        game.cue.move == Gesture.READY -> "先别跳" to "等鼓声响起来"
        else -> game.cue.move.label to when (game.feedback) {
            Feedback.CORRECT -> "✓ 做对了"
            Feedback.INCORRECT -> "快跟上大家"
            else -> ""
        }
    }

    fun hudKey(game: DanceGame): List<Any> =
        listOf(text(game),game.cue.move,game.secondsLeft,game.suspicion.toInt(),game.feedback)

    fun hud(game: DanceGame): Bitmap {
        val w = 960
        val h = 394
        val bitmap = Bitmap.createBitmap(w,h,Bitmap.Config.ARGB_8888)
        val c = Canvas(bitmap)
        val capsule = rect(51,141,855,220)
        paint.color = 0xd1191529.toInt()
        c.drawRoundRect(capsule,110f,110f,paint)
        c.drawBitmap(load("night-frame.webp"),null,rect(0,0,w,h),paint)
        val accent = when (game.feedback) {
            Feedback.CORRECT -> 0xffaef1e6.toInt()
            Feedback.STOP -> 0xfffee7c3.toInt()
            Feedback.INCORRECT -> 0xfffdb3cc.toInt()
            Feedback.NEUTRAL -> null
        }
        if (accent != null) {
            paint.color = accent
            paint.style = Paint.Style.STROKE
            paint.alpha = 168
            paint.strokeWidth = 10f
            c.drawRoundRect(capsule,110f,110f,paint)
            paint.alpha = 220
            paint.strokeWidth = 3f
            c.drawRoundRect(capsule,110f,110f,paint)
            paint.alpha = 255
            paint.style = Paint.Style.FILL
        }
        val (headline,sub) = text(game)
        line(c,headline,478f,199f,49f,cream,432f)
        if(sub.isNotEmpty()) line(c,sub,477f,244f,22f,accent ?: coral,423f)
        val value = game.suspicion.toInt().coerceIn(0,100)
        line(c,"怀疑度 $value%",332f,299f,23f,coral,180f)
        val bar = rect(441,290,226,18)
        paint.color = Color.rgb(84,76,105)
        c.drawRoundRect(bar,9f,9f,paint)
        if (value > 0) {
            paint.color = if (game.feedback==Feedback.INCORRECT) accent ?: coral else coral
            c.drawRoundRect(bar.left,bar.top,bar.left+bar.width()*value/100f,bar.bottom,9f,9f,paint)
        }
        if (accent != null) {
            paint.color = accent
            paint.style = Paint.Style.STROKE
            paint.strokeWidth = 3f
            c.drawRoundRect(bar,9f,9f,paint)
            paint.style = Paint.Style.FILL
        }
        c.drawBitmap(load("sleepy-bud.webp"),null,rect(420+bar.width()*value/100f,274,42,43),paint)
        val seconds = game.secondsLeft
        val ratio = seconds / game.sequence.sumOf { it.seconds }
        val angle = ratio*2*PI
        paint.strokeCap = Paint.Cap.ROUND
        paint.strokeWidth = 3f
        paint.color = Color.rgb(101,54,45)
        c.drawLine(789f,252f,789f+(28*sin(angle)).toFloat(),252f-(28*cos(angle)).toFloat(),paint)
        c.drawCircle(789f,252f,4.3f,paint)
        line(c,String.format(Locale.ROOT,"%02d:%02d",seconds/60,seconds%60),791f,325f,28f,cream,104f)
        return bitmap
    }

    // Shared by the second tutorial and the live prompt. Use the original
    // web artwork and clip samples, including transitions between poses.
    val guide by lazy {
        val spec = assets.open("cards/guide.json").bufferedReader().use { JSONObject(it.readText()) }
        Guide(load("guide.png"),spec)
    }

    class Guide(private val atlas: Bitmap, private val spec: JSONObject) {
        private val cols = spec.getInt("cols")
        private val size = spec.getInt("size")
        private val fps = spec.getInt("fps")
        private val still = spec.getInt("still")
        private fun JSONArray.ids() = IntArray(length()) { getInt(it) }
        private fun tracks(name: String) = spec.getJSONArray(name).let { tracks ->
            Array(tracks.length()) { tracks.getJSONArray(it).ids() }
        }
        private val first = tracks("first")
        private val second = tracks("second")
        val lesson = spec.getJSONArray("lesson").ids()
        private val paint = Paint(Paint.FILTER_BITMAP_FLAG)
        private val src = Rect()

        fun frame(game: DanceGame): Int {
            if (!game.dancing || game.releaseSoon || game.finish > 0) return still
            val tick = (game.phraseTime * fps).toInt()
            if (game.level == 1) {
                val frames = first[game.round]
                return frames[tick % frames.size]
            }
            val frames = second[game.phrase]
            return frames[tick.coerceAtMost(frames.lastIndex)]
        }

        private fun source(id: Int): Rect {
            val x = (id % cols)*size
            val y = (id / cols)*size
            src.set(x,y,x+size,y+size)
            return src
        }

        fun draw(canvas: Canvas, id: Int, dest: RectF) {
            canvas.drawBitmap(atlas,source(id),dest,paint)
        }

        fun tile(id: Int): Bitmap {
            val bounds = source(id)
            return Bitmap.createBitmap(atlas,bounds.left,bounds.top,size,size)
        }
    }

    private fun fill(c: Canvas, r: RectF, color: Int) {
        paint.color = color
        paint.style = Paint.Style.FILL
        c.drawRect(r,paint)
    }

    private fun coverButton(c: Canvas, choice: Choice) {
        val bounds = choice.bounds
        val radius = bounds.height()/2
        paint.color = Color.WHITE
        paint.shader = LinearGradient(bounds.left,bounds.top,bounds.right,bounds.bottom,
            intArrayOf(0xffffbfaa.toInt(),0xfff18e7d.toInt(),0xffce779c.toInt(),0xffa88bcd.toInt()),
            floatArrayOf(0f,.32f,.7f,1f),Shader.TileMode.CLAMP)
        c.drawRoundRect(bounds,radius,radius,paint)
        paint.shader = LinearGradient(0f,bounds.top,0f,bounds.bottom,
            intArrayOf(0x66fff5e9,0x00ffdfd4,0x46521226),null,Shader.TileMode.CLAMP)
        c.drawRoundRect(bounds,radius,radius,paint)
        paint.shader = null
        paint.style = Paint.Style.STROKE
        paint.strokeWidth = 1.3f
        paint.color = 0x66fff2e9
        c.drawRoundRect(bounds,radius,radius,paint)
        paint.style = Paint.Style.FILL

        paint.color = Color.rgb(40,15,25)
        paint.typeface = Typeface.create("sans-serif-medium",Typeface.NORMAL)
        paint.textSize = 17f
        paint.textAlign = Paint.Align.LEFT
        val tracking = 5f
        val textWidths = choice.label.map { paint.measureText(it.toString()) }
        val span = textWidths.sum()+(textWidths.size-1)*tracking
        val centerY = bounds.centerY()
        val baseline = centerY-(paint.ascent()+paint.descent())/2
        var x = bounds.centerX()-(span+39f)/2
        choice.label.forEachIndexed { index, letter ->
            c.drawText(letter.toString(),x,baseline,paint)
            x += textWidths[index]+tracking
        }
        x += 16f
        paint.strokeWidth = 1.65f
        c.drawLine(x,centerY,x+18f,centerY,paint)
        c.drawLine(x+12f,centerY-5f,x+18f,centerY,paint)
        c.drawLine(x+12f,centerY+5f,x+18f,centerY,paint)
    }

    private fun plaque(c: Canvas, r: RectF, text: String, color: Int, ink: Int) {
        val p = Path().apply {
            moveTo(r.left,r.centerY())
            lineTo(r.left+r.height()*.46f,r.top)
            lineTo(r.right-r.height()*.46f,r.top)
            lineTo(r.right,r.centerY())
            lineTo(r.right-r.height()*.46f,r.bottom)
            lineTo(r.left+r.height()*.46f,r.bottom)
            close()
        }
        paint.color = color
        paint.style = Paint.Style.FILL
        c.drawPath(p,paint)
        paint.color = if (color == coral) raspberry else Color.rgb(211,156,148)
        paint.style = Paint.Style.STROKE
        paint.strokeWidth = 2.8f
        c.drawPath(p,paint)
        paint.style = Paint.Style.FILL
        line(c,text,r.centerX(),r.centerY(),34f,ink,r.width()-60f)
    }

    private fun line(c: Canvas, str: String, x: Float, y: Float, size: Float, color: Int, limit: Float) {
        paint.typeface = face
        paint.textAlign = Paint.Align.CENTER
        paint.textSize = size
        paint.color = color
        val measure = paint.measureText(str)
        if (measure > limit) paint.textSize = size*limit/measure
        c.drawText(str,x,y-(paint.ascent()+paint.descent())/2,paint)
    }

}
