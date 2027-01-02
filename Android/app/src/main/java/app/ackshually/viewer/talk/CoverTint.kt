package app.ackshually.viewer.talk

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.toPixelMap

/** Talk's background: the cover's average colour, for white words on it. Null for a cover without colours. */
fun backdropOf(cover: ImageBitmap): Color? {
    val pixels = cover.toPixelMap()
    var red = 0f
    var green = 0f
    var blue = 0f
    for (y in 0 until pixels.height) for (x in 0 until pixels.width) {
        val p = pixels[x, y]
        red += p.red
        green += p.green
        blue += p.blue
    }
    val count = pixels.width * pixels.height
    return backdropOf(Color(red / count, green / count, blue / count))
}

/** At least this saturated, and at most this bright (the iPhone's numbers: `CoverTint.swift`). */
fun backdropOf(average: Color): Color? {
    val brightness = maxOf(average.red, average.green, average.blue)
    val range = brightness - minOf(average.red, average.green, average.blue)
    if (brightness <= 0.08f || range / brightness < 0.12f) return null
    val sixth = when (brightness) {
        average.red -> ((average.green - average.blue) / range).mod(6f)
        average.green -> (average.blue - average.red) / range + 2
        else -> (average.red - average.green) / range + 4
    }
    return Color.hsv(sixth * 60, maxOf(range / brightness, 0.45f), minOf(brightness, 0.55f))
}
