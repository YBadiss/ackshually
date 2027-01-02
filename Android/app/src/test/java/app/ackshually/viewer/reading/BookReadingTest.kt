package app.ackshually.viewer.reading

import app.ackshually.viewer.R
import app.ackshually.viewer.design.words
import app.ackshually.viewer.support.ScriptedServer
import app.ackshually.viewer.support.law
import app.ackshually.viewer.support.river
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class BookReadingTest {
    private val web = ScriptedServer()

    @After fun close() = web.close()

    @Test fun `waits for every book in play, and ignores one the account doesn't have`() = runBlocking {
        web.on("/v1/rulebooks/law", """{"present":true,"reading":{"state":"reading","pages":283,"seconds":70.5},"ocr":{"pages":8,"done":3}}""")
        val reading = web.server.readingOf(listOf(law, river))
        assertEquals(BookReading.Reading(pages = 283, seconds = 70, scans = 8, scansDone = 3), reading)
        assertEquals(words(R.string.pages_let_me_read_it_first, 283), reading!!.says(0))
        assertEquals(words(R.string.scanned_pages_of, 3, 8), reading.details().first())
        assertEquals(words(R.string.about_minutes_left, 2), reading.details()[1])
    }

    @Test fun `ready is nothing to wait for, failed says which book`() = runBlocking {
        web.on("/v1/rulebooks/law", """{"reading":{"state":"ready","pages":20,"seconds":0}}""")
        web.on("/v1/rulebooks/river", """{"reading":{"state":"failed","pages":20,"seconds":0}}""")
        assertNull(web.server.readingOf(listOf(law)))
        assertEquals(BookReading.Failed(river), web.server.readingOf(listOf(law, river)))
    }
}
