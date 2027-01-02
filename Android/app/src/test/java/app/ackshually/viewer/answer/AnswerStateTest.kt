package app.ackshually.viewer.answer

import app.ackshually.viewer.server.AnswerEvent
import app.ackshually.viewer.server.Confidence
import app.ackshually.viewer.server.answerEvent
import app.ackshually.viewer.server.json
import kotlinx.serialization.json.jsonObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AnswerStateTest {
    private fun LiveAnswer.after(line: String) = after(answerEvent(json.parseToJsonElement(line).jsonObject)!!)

    private val placed = """{"type":"highlight","target":{"step":0,"index":0},"evidence":{"page":3,"quote":"two moves"},"outcome":{"kind":"found","match":{"page":3,"rects":[{"x":0.1,"y":0.2,"w":0.3,"h":0.02}],"layout":"partial"}}}"""
    private val step = """{"type":"step","index":0,"step":{"title":"Trees","text":"Two each.","points":18.0,"evidence":[]}}"""

    @Test fun `a quote comes before its step's words`() {
        val waiting = LiveAnswer("q").after(placed)
        assertFalse(waiting.steps.single().isReady)
        assertEquals(QuoteNote.Partial, waiting.steps.single().quotes.single().note)
        assertEquals("no second placeholder", 1, waiting.cards(null).size)
        val ready = waiting.after(step)
        assertEquals("Trees: 18", ready.steps.single().title)
        assertEquals(1, ready.steps.single().quotes.size)
        assertEquals("the next one loads", 2, ready.cards(null).size)
    }

    @Test fun `asking for more has nothing to wait for`() {
        assertEquals(0, LiveAnswer("q").after(AnswerEvent.HowSure(Confidence.NeedsMore)).cards(null).size)
    }

    @Test fun `stopped keeps whole steps only`() {
        assertNull(LiveAnswer("q").after(placed).stopped())
        val kept = LiveAnswer("q").after(step).copy().let { it.copy(steps = it.steps + Step()) }.stopped()
        assertEquals(1, kept?.steps?.size)
        assertEquals(AnswerPhase.Stopped, kept?.phase)
    }

    @Test fun `a line that wasn't found shows the page`() {
        val missing = LiveAnswer("q").after("""{"type":"highlight","target":{"step":0,"index":0},"evidence":{"page":9,"quote":"gone"},"outcome":{"kind":"not_found"}}""")
        assertEquals(Quote(9, emptyList(), QuoteNote.Missing), missing.steps.single().quotes.single())
    }

    @Test fun `a new kind of line is ignored`() = assertNull(answerEvent(json.parseToJsonElement("""{"type":"later"}""").jsonObject))

    @Test fun `the sheet holds still while an answer arrives, and may only grow`() {
        val was = SheetContent(header = 200f, cards = 300f)
        assertEquals(was, was.next(SheetContent(150f, 250f), busy = true))
        assertEquals(SheetContent(240f, 300f), was.next(SheetContent(240f, 250f), busy = true))
        assertEquals(SheetContent(150f, 250f), was.next(SheetContent(150f, 250f), busy = false))
    }

    @Test fun `some of the rulebook always shows at half height`() {
        val h = SheetHeights.of(header = 200f, cards = 2000f, bar = 100f, room = 1000f)
        assertEquals(300f, h.collapsed)
        assertEquals(700f, h.medium)
        assertTrue(h.expanded > h.medium)
    }

    @Test fun `quotes go round`() {
        val s = Step(quotes = listOf(Quote(1, emptyList()), Quote(2, emptyList())), isReady = true)
        assertEquals(0, CardNavigator().nextQuote(s).nextQuote(s).quote)
        assertEquals(CardNavigator(card = 2), CardNavigator(quote = 1).to(2))
    }
}
