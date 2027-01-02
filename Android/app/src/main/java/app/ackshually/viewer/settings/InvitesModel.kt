package app.ackshually.viewer.settings

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import app.ackshually.viewer.R
import app.ackshually.viewer.account.accountProblem
import app.ackshually.viewer.design.Words
import app.ackshually.viewer.design.words
import app.ackshually.viewer.server.Server
import app.ackshually.viewer.server.ServerError
import app.ackshually.viewer.server.json
import java.io.IOException
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.decodeFromJsonElement

/** Settings › Invite People: links to send to friends. */
class InvitesModel(private val server: Server) {
    /** Null: not known yet, or they can't invite. */
    var invitations by mutableStateOf<Invitations?>(null)
        private set
    var isWorking by mutableStateOf(false)
        private set
    var problem by mutableStateOf<Words?>(null)
        private set

    /** Just made, to be sent to someone at once. */
    var toShare by mutableStateOf<InviteLink?>(null)
        private set

    val canInvite get() = !isWorking && invitations?.left != 0

    /** Who joined since. A failure changes nothing: Settings has no row for it until it's known. */
    suspend fun load() {
        try {
            keep(server.get(LINKS))
        } catch (_: IOException) {
        } catch (_: ServerError) {
        }
    }

    suspend fun make() {
        if (canInvite) work {
            keep(server.post(LINKS, JsonObject(emptyMap())))
            toShare = invitations?.let { now -> now.links.find { it.id == now.made } }
        }
    }

    suspend fun cancel(link: InviteLink) = work {
        try {
            keep(server.delete("$LINKS/${link.id}"))
        } catch (e: ServerError) {
            if (e.code != "invite_gone") throw e
            // Someone joined with it meanwhile: the list says who.
            keep(server.get(LINKS))
        }
    }

    fun shared() {
        toShare = null
    }

    /** They signed out. */
    fun clear() {
        invitations = null
        problem = null
        toShare = null
    }

    private fun keep(reply: JsonObject) {
        invitations = json.decodeFromJsonElement<Invitations>(reply)
    }

    private suspend fun work(step: suspend () -> Unit) {
        if (isWorking) return
        isWorking = true
        problem = null
        try {
            step()
        } catch (e: ServerError) {
            problem = if (e.code == "no_invites_left") words(R.string.you_have_no_invitations_left) else accountProblem(e)
        } catch (_: IOException) {
            problem = words(R.string.couldnt_reach_the_server_check_your_connection_and_try_again)
        } finally {
            isWorking = false
        }
    }

    private companion object {
        const val LINKS = "/v1/invite-links"
    }
}
