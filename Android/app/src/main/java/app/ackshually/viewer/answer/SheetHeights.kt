package app.ackshually.viewer.answer

enum class SheetHeight { Collapsed, Medium, Expanded }

/**
 * The sheet's three heights, in pixels: the verdict; the cards too; nearly the whole screen. [header] and [cards] are what
 * the content measures, [bar] the text bar under it, [room] the height the sheet can take.
 */
data class SheetHeights(val collapsed: Float, val medium: Float, val expanded: Float) {
    operator fun get(h: SheetHeight) = when (h) {
        SheetHeight.Collapsed -> collapsed
        SheetHeight.Medium -> medium
        SheetHeight.Expanded -> expanded
    }

    companion object {
        /** Some of the rulebook always shows above the sheet. */
        private const val MEDIUM_MOST = 0.7f
        private const val COLLAPSED_MOST = 0.45f

        fun of(header: Float, cards: Float, bar: Float, room: Float): SheetHeights {
            val collapsed = minOf(header + bar, room * COLLAPSED_MOST)
            return SheetHeights(collapsed, (header + cards + bar).coerceIn(collapsed, maxOf(collapsed, room * MEDIUM_MOST)), room)
        }
    }
}

/**
 * What the heights are made from. Frozen while an answer arrives, so the sheet holds still; once it's complete the sheet
 * settles, once. A longer question or verdict may still make it grow.
 */
data class SheetContent(val header: Float = 0f, val cards: Float = 0f) {
    fun next(measured: SheetContent, busy: Boolean) =
        if (busy && header > 0 && cards > 0) SheetContent(maxOf(header, measured.header), maxOf(cards, measured.cards)) else measured
}
