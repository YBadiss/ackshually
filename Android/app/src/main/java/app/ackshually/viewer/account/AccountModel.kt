package app.ackshually.viewer.account

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import app.ackshually.viewer.R
import app.ackshually.viewer.design.Words
import app.ackshually.viewer.design.words
import app.ackshually.viewer.server.Server
import app.ackshually.viewer.server.ServerError
import app.ackshually.viewer.server.Sessions
import app.ackshually.viewer.server.SignIn
import app.ackshually.viewer.server.SignInServer
import app.ackshually.viewer.server.SignInStore
import java.io.IOException
import java.util.Locale
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put

/** A code asked for and not typed yet. Kept: Android may close the app while its owner reads the email. */
data class PendingCode(val email: String, val request: String)

interface AccountStore : SignInStore {
    var pending: PendingCode?
}

/** Which sign-ins end. */
enum class SignOut { Here, Everywhere }

/** Signing in with a code by email, and out (S17). */
class AccountModel(private val server: SignInServer, private val store: AccountStore, private val sessions: Sessions) {
    var signIn by mutableStateOf(store.signIn)
        private set
    var pending by mutableStateOf(store.pending)
        private set
    var isWorking by mutableStateOf(false)
        private set
    var error by mutableStateOf<Words?>(null)
        private set

    suspend fun sendCode(email: String): Boolean = work {
        val body = buildJsonObject {
            put("email", email.trim())
            put("language", if (Locale.getDefault().language == "fr") "fr" else "en")
        }
        keepPending(PendingCode(email.trim(), server.post("/v1/auth/email", body).getValue("request").jsonPrimitive.content))
    }

    suspend fun enter(code: String): Boolean = work {
        val asked = pending ?: return@work
        val body = buildJsonObject {
            put("request", asked.request)
            put("code", code)
            put("platform", "android")
        }
        val reply = server.post("/v1/auth/email/verify", body)
        val email = reply["account"]?.jsonObject?.get("email")?.jsonPrimitive?.content ?: asked.email
        sessions.end()
        keepSignIn(SignIn(email, reply.getValue("refreshToken").jsonPrimitive.content))
        keepPending(null)
    }

    fun changeEmail() {
        keepPending(null)
        error = null
    }

    /** Offline too: this phone forgets, and the server is told when it can be. */
    suspend fun signOut() {
        val old = signIn ?: return
        forget()
        sessions.end()
        runCatching { server.post("/v1/auth/signout", buildJsonObject { put("refreshToken", old.refreshToken) }) }
    }

    /** Every phone and browser. Needs the server: false when it couldn't be told. This one is still to [signOut]. */
    suspend fun endEverywhere(): Boolean = work {
        server.post("/v1/auth/signout", buildJsonObject { put("refreshToken", signIn?.refreshToken); put("everywhere", true) })
    }

    /** All of it is erased on [from]: false when it wasn't. This phone is still to [signOut]. */
    suspend fun delete(from: Server): Boolean = work { from.delete("/v1/account") }

    fun forgetProblem() {
        error = null
    }

    /** The server ended it. */
    fun signedOut() {
        if (signIn == null) return
        forget()
        error = words(R.string.you_left_the_table_sign_in_again)
    }

    private fun forget() {
        keepSignIn(null)
        error = null
    }

    private fun keepSignIn(signIn: SignIn?) {
        store.signIn = signIn
        this.signIn = signIn
    }

    private fun keepPending(pending: PendingCode?) {
        store.pending = pending
        this.pending = pending
    }

    private suspend fun work(step: suspend () -> Unit): Boolean {
        if (isWorking) return false
        isWorking = true
        error = null
        try {
            step()
        } catch (e: ServerError) {
            error = accountProblem(e)
        } catch (_: IOException) {
            error = words(R.string.couldnt_reach_the_server_check_your_connection_and_try_again)
        } finally {
            isWorking = false
        }
        return error == null
    }
}

/** What the account's routes say no with. */
fun accountProblem(e: ServerError): Words = when (e.code) {
    "invalid_email" -> words(R.string.that_doesnt_look_like_an_email_address)
    "too_many_codes" -> Words.Count(R.plurals.too_many_codes_for_this_email_try_again_in_minutes, e.params["minutes"]?.jsonPrimitive?.int ?: 60)
    "wrong_code" -> words(R.string.wrong_or_expired_code_use_the_latest_email_or_get_a_new_one)
    else -> if (e.status == 429) words(R.string.one_at_a_time_try_again_in_a_moment) else words(R.string.something_went_wrong_on_the_server_try_again_in_a_moment)
}
