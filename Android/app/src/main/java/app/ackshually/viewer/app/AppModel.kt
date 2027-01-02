package app.ackshually.viewer.app

import android.app.Application
import android.net.Uri
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.viewModelScope
import app.ackshually.viewer.account.AccountModel
import app.ackshually.viewer.add.AddGameModel
import app.ackshually.viewer.add.ReviewModel
import app.ackshually.viewer.design.read
import app.ackshually.viewer.game.ViewerModel
import app.ackshually.viewer.library.Adding
import app.ackshually.viewer.library.Game
import app.ackshually.viewer.library.LibraryEditor
import app.ackshually.viewer.library.LibraryModel
import app.ackshually.viewer.talk.Microphone
import app.ackshually.viewer.talk.PhoneVoice
import app.ackshually.viewer.talk.SoundPlayer
import app.ackshually.viewer.talk.Speaker
import java.util.Locale
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.job
import kotlinx.coroutines.launch

/** Who is signed in, their games, and the one that is open. Kept when the phone turns. */
class AppModel(application: Application, private val saved: SavedStateHandle) : AndroidViewModel(application) {
    private val app = application as AckshuallyApp
    val files = app.files
    val account = AccountModel(app.signInServer, app.store, app.sessions)
    val library = LibraryModel(app.server)
    val editor = LibraryEditor(library, viewModelScope)
    val newBooks = app.newBooks

    /** The app's language. */
    val reader: String get() = if (Locale.getDefault().language == "fr") "fr" else "en"

    /** PDFs being added: over whatever is on screen. */
    val review = ReviewModel(app.server, library, viewModelScope, ::added) { viewModelScope.launch { newBooks.clear() } }

    /** Shared before anyone signed in. */
    private var shared = emptyList<Uri>()

    /** Over My Games or the open game, the last one on top. */
    var pages by mutableStateOf<List<AppPage>>(emptyList())
        private set

    var viewer by mutableStateOf<ViewerModel?>(null)
        private set
    private var viewerScope: CoroutineScope? = null

    init {
        app.sessions.onSignedOut = {
            account.signedOut()
            forget()
        }
    }

    /** Also what another device asked or added. */
    fun refresh() {
        if (account.signIn == null) return
        viewModelScope.launch {
            review.add(shared.map(newBooks::picked))
            shared = emptyList()
            library.refresh()
            // Android closed the app in the background: back to the game that was open.
            saved.get<String>(OPEN)?.let(library.library::game)?.takeIf { viewer == null }?.let(::open)
        }
    }

    fun sendCode(email: String) = viewModelScope.launch { account.sendCode(email) }

    fun signIn(code: String) = viewModelScope.launch {
        account.enter(code)
        refresh()
    }

    fun signOut() {
        forget()
        viewModelScope.launch { account.signOut() }
    }

    fun open(game: Game) {
        val scope = CoroutineScope(viewModelScope.coroutineContext + SupervisorJob(viewModelScope.coroutineContext.job))
        viewerScope = scope
        val voice = Speaker(app.server, reader, scope, SoundPlayer(app), PhoneVoice(app, reader))
        viewer = ViewerModel(
            game, library, files, app.photos, app.server, reader, scope, Microphone(app), voice,
            read = { it.read(app.resources) }, mode = app.mode, onMode = { app.mode = it },
        )
        saved[OPEN] = game.id
    }

    /** A question on its way isn't lost: the server finishes it, and My Games has it next time. */
    fun closeGame() {
        endGame()
        refresh()
    }

    fun show(page: AppPage) {
        pages += page
    }

    fun showAddGame(from: String? = null) = show(
        AppPage.AddGame(AddGameModel(app.server, library, reader, viewModelScope, from) { adding -> added(listOf(adding)) }),
    )

    fun back() {
        (pages.lastOrNull() as? AppPage.AddGame)?.model?.cancel()
        pages = pages.dropLast(1)
    }

    fun openQuestion(id: String) {
        pages = emptyList()
        viewer?.openQuestion(id)
    }

    fun deleteGame(id: String) {
        pages = emptyList()
        if (viewer?.game?.id == id) endGame()
        editor.delete(id)
    }

    fun share(files: List<Uri>) {
        if (account.signIn == null) shared = files else review.add(files.map(newBooks::picked))
    }

    /** PDFs picked in Add a Game: their review takes its place. */
    fun review(files: List<Uri>, from: String?) {
        if (files.isEmpty()) return
        back()
        review.add(files.map(newBooks::picked), from)
    }

    /** One new game opens, ready to be asked about. Books added from a game's settings show there. */
    private fun added(games: List<Adding>) {
        if (pages.lastOrNull() is AppPage.AddGame) back()
        val only = games.singleOrNull()?.takeIf { it.title != null } ?: return
        if (viewer == null) library.library.game(only.game)?.let { pages = emptyList(); open(it) }
    }

    private fun endGame() {
        viewer?.end()
        viewerScope?.cancel()
        viewer = null
        saved.remove<String>(OPEN)
    }

    private fun forget() {
        endGame()
        pages = emptyList()
        review.discard()
        editor.clear()
        library.clear()
        viewModelScope.launch { files.clear(); app.photos.clear() }
    }

    override fun onCleared() {
        viewer?.end()
    }

    private companion object {
        const val OPEN = "open"
    }
}
