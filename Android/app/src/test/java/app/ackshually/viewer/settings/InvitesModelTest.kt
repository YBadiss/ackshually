package app.ackshually.viewer.settings

import app.ackshually.viewer.R
import app.ackshually.viewer.design.words
import app.ackshually.viewer.support.ScriptedServer
import kotlinx.coroutines.runBlocking
import mockwebserver3.MockResponse
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class InvitesModelTest {
    private val web = ScriptedServer()
    private val model = InvitesModel(web.server)

    @After fun close() = web.close()

    private fun link(id: String, more: String = "") = """{"id":"$id","url":"https://ackshually.app/join/$id","created":"2027-01-02T10:00:00Z","expires":"2027-02-01T10:00:00Z","joined":false,"seats":1,"taken":0,"email":null$more}"""

    @Test fun `a new link is there to be shared, once`() = runBlocking {
        web.replace(LINKS) { MockResponse(body = if (it.method == "POST") """{"made":"b","links":[${link("b")},${link("a")}],"left":1}""" else """{"links":[${link("a")}],"left":2}""") }
        model.load()
        assertEquals(2, model.invitations?.left)
        assertNull(model.toShare)
        model.make()
        assertEquals("https://ackshually.app/join/b", model.toShare?.url)
        assertEquals(1, model.invitations?.left)
        model.shared()
        assertNull(model.toShare)
    }

    @Test fun `those who can't invite have nothing to show`() = runBlocking {
        web.error(LINKS, 403, "invites_closed")
        model.load()
        assertNull(model.invitations)
        assertNull(model.problem)
    }

    @Test fun `none left`() = runBlocking {
        web.on(LINKS, """{"links":[],"left":1}""")
        web.error(LINKS, 403, "no_invites_left")
        model.load()
        model.make()
        assertEquals(words(R.string.you_have_no_invitations_left), model.problem)
        web.again(LINKS, """{"links":[],"left":0}""")
        model.load()
        assertFalse(model.canInvite)
        model.make()
        assertEquals("it isn't asked for", 1, web.calls.count { it.method == "POST" && it.path == LINKS })
    }

    @Test fun `an admin has no limit`() = runBlocking {
        web.on(LINKS, """{"links":[],"left":null}""")
        model.load()
        assertNull(model.invitations!!.left)
        assertTrue(model.canInvite)
    }

    @Test fun `cancelling one that was just used shows who joined`() = runBlocking {
        web.on(LINKS, """{"links":[${link("a")}],"left":2}""")
        web.on(LINKS, """{"links":[${link("a").replace("\"joined\":false", "\"joined\":true").replace("\"email\":null", "\"email\":\"kim@example.com\"")}],"left":2}""")
        web.error("$LINKS/a", 404, "invite_gone")
        model.load()
        model.cancel(model.invitations!!.links.single())
        assertEquals("kim@example.com", model.invitations!!.links.single().email)
        assertNull(model.problem)
    }

    private companion object {
        const val LINKS = "/v1/invite-links"
    }
}
