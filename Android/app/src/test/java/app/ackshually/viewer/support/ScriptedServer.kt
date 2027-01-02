package app.ackshually.viewer.support

import app.ackshually.viewer.server.Server
import app.ackshually.viewer.server.Sessions
import app.ackshually.viewer.server.SignIn
import app.ackshually.viewer.account.AccountStore
import app.ackshually.viewer.account.PendingCode
import app.ackshually.viewer.server.SignInServer
import app.ackshually.viewer.server.json
import java.util.concurrent.CopyOnWriteArrayList
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject
import mockwebserver3.Dispatcher
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import mockwebserver3.RecordedRequest

/** The server's contract, with the replies a test gives. Each route answers what [on] says, in the order given; the last one stays. */
class ScriptedServer(refresh: String? = HOUR) : AutoCloseable {
    class Call(val method: String, val path: String, val token: String?, val body: JsonObject?)

    private val web = MockWebServer()
    private val replies = mutableMapOf<String, ArrayDeque<(Call) -> MockResponse>>()
    val calls = CopyOnWriteArrayList<Call>()

    init {
        refresh?.let { on("/v1/auth/refresh", it) }
        web.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest): MockResponse {
                val path = request.url.encodedPath
                val call = Call(request.method, path + request.url.query?.let { "?$it" }.orEmpty(), request.headers["Authorization"], request.body?.utf8()?.takeIf { it.startsWith("{") }?.let { json.parseToJsonElement(it).jsonObject })
                calls += call
                val reply = synchronized(replies) { replies[path]?.let { if (it.size > 1) it.removeFirst() else it.first() } }
                return reply?.invoke(call) ?: MockResponse(code = 404, body = """{"error":{"code":"not_found"}}""")
            }
        }
        web.start()
    }

    val store = MemoryStore(SignIn("sam@example.com", "year"))
    val signIn = SignInServer(web.url("/").toString().trimEnd('/'))
    val sessions = Sessions(signIn, store)
    val server = Server(web.url("/").toString().trimEnd('/'), sessions)

    fun on(path: String, body: String, status: Int = 200) = reply(path) { MockResponse(code = status, body = body) }

    fun error(path: String, status: Int, code: String, params: String = "{}") = on(path, """{"error":{"code":"$code","params":$params}}""", status)

    fun reply(path: String, make: (Call) -> MockResponse) = synchronized(replies) { replies.getOrPut(path) { ArrayDeque() }.add(make); Unit }

    /** From now on, whatever was planned. */
    fun again(path: String, body: String) = replace(path) { MockResponse(body = body) }

    fun replace(path: String, make: (Call) -> MockResponse) = synchronized(replies) {
        replies.remove(path)
        reply(path, make)
    }

    fun calls(path: String) = calls.filter { it.path.substringBefore('?') == path }

    override fun close() = web.close()

    private companion object {
        const val HOUR = """{"token":"hour","expiresAt":"2999-01-01T00:00:00Z"}"""
    }
}

class MemoryStore(override var signIn: SignIn? = null, override var pending: PendingCode? = null) : AccountStore
