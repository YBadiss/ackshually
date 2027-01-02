package app.ackshually.viewer.account

import app.ackshually.viewer.R
import app.ackshually.viewer.design.Words
import app.ackshually.viewer.design.words
import app.ackshually.viewer.server.SignIn
import app.ackshually.viewer.support.ScriptedServer
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.JsonPrimitive
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Test

class AccountModelTest {
    private val web = ScriptedServer()
    private val model = AccountModel(web.signIn, web.store.apply { signIn = null }, web.sessions)

    @After fun close() = web.close()

    @Test fun `an email, then its code`() = runBlocking {
        web.on("/v1/auth/email", """{"request":"r1"}""")
        web.on("/v1/auth/email/verify", """{"token":"t","expiresAt":"2999-01-01T00:00:00Z","refreshToken":"year","account":{"email":"sam@example.com"}}""")
        model.sendCode(" sam@example.com ")
        assertEquals(PendingCode("sam@example.com", "r1"), web.store.pending)
        model.enter("123456")
        assertEquals(SignIn("sam@example.com", "year"), model.signIn)
        assertEquals(model.signIn, web.store.signIn)
        assertNull(web.store.pending)
        assertEquals(JsonPrimitive("android"), web.calls("/v1/auth/email/verify").single().body?.get("platform"))
    }

    @Test fun `what goes wrong is said, and the code can be typed again`() = runBlocking {
        web.on("/v1/auth/email", """{"request":"r1"}""")
        web.error("/v1/auth/email/verify", 400, "wrong_code")
        model.sendCode("sam@example.com")
        model.enter("000000")
        assertEquals(words(R.string.wrong_or_expired_code_use_the_latest_email_or_get_a_new_one), model.error)
        assertEquals("sam@example.com", model.pending?.email)
        model.changeEmail()
        assertNull(model.pending)
        assertNull(model.error)
    }

    @Test fun `too many codes says how long`() = runBlocking {
        web.error("/v1/auth/email", 429, "too_many_codes", """{"minutes":12}""")
        model.sendCode("sam@example.com")
        assertEquals(Words.Count(R.plurals.too_many_codes_for_this_email_try_again_in_minutes, 12), model.error)
    }

    @Test fun `signing out forgets even without a connection`() = runBlocking {
        web.store.signIn = SignIn("sam@example.com", "year")
        val model = AccountModel(web.signIn, web.store, web.sessions)
        web.close()
        model.signOut()
        assertNull(model.signIn)
        assertNull(web.store.signIn)
    }

    private fun signedIn() = AccountModel(web.signIn, web.store.apply { signIn = SignIn("sam@example.com", "year") }, web.sessions)

    @Test fun `signing out everywhere needs the server`() = runBlocking {
        val model = signedIn()
        web.error("/v1/auth/signout", 503, "api_error")
        assertFalse(model.endEverywhere())
        assertEquals("still signed in", "sam@example.com", model.signIn?.email)
        assertNotNull(model.error)
        web.again("/v1/auth/signout", "{}")
        assertTrue(model.endEverywhere())
        assertNull(model.error)
        assertEquals(JsonPrimitive(true), web.calls("/v1/auth/signout").last().body?.get("everywhere"))
    }

    @Test fun `an account that couldn't be deleted is still there`() = runBlocking {
        val model = signedIn()
        web.error("/v1/account", 500, "api_error")
        assertFalse(model.delete(web.server))
        assertEquals("sam@example.com", model.signIn?.email)
        web.again("/v1/account", "{}")
        assertTrue(model.delete(web.server))
        assertEquals("DELETE", web.calls("/v1/account").last().method)
    }
}
