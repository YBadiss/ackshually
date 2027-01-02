package app.ackshually.viewer.app

import android.app.Application
import android.net.ConnectivityManager
import android.net.Uri
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.viewModelScope
import app.ackshually.viewer.R
import app.ackshually.viewer.account.AccountModel
import app.ackshually.viewer.account.SignOut
import app.ackshually.viewer.add.AddGameModel
import app.ackshually.viewer.add.ReviewModel
import app.ackshually.viewer.design.dayAndMonth
import app.ackshually.viewer.design.read
import app.ackshually.viewer.game.ViewerModel
import app.ackshually.viewer.library.Adding
import app.ackshually.viewer.library.Game
import app.ackshually.viewer.library.LibraryEditor
import app.ackshually.viewer.library.LibraryModel
import app.ackshually.viewer.server.SignIn
import app.ackshually.viewer.server.connections
import app.ackshually.viewer.settings.Appearance
import app.ackshually.viewer.settings.InviteLink
import app.ackshually.viewer.settings.InvitesModel
import app.ackshually.viewer.talk.Microphone
import app.ackshually.viewer.talk.PhoneVoice
import app.ackshually.viewer.talk.SoundPlayer
import app.ackshually.viewer.talk.Speaker
import java.time.Instant
import java.util.Locale
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.job
import kotlinx.coroutines.launch

/** Who is signed in, their games, and the one that is open. Kept when the phone turns. */
class AppModel(application: Application, private val saved: SavedStateHandle) : AndroidViewModel(application) {
    private val app = application as AckshuallyApp
    val files = app.files
    val account = AccountModel(app.signInServer, app.store, app.sessions)
    val library = LibraryModel(app.server, app.libraries)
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

    val invites = InvitesModel(app.server)

    var appearance by mutableStateOf(app.appearance)
        private set

    /** Signing out this way would lose changes that couldn't be sent: asks first. */
    var wouldLose by mutableStateOf<SignOut?>(null)
        private set

    /** Signing out, or deleting the account. */
    var isLeaving by mutableStateOf(false)
        private set

    init {
        app.sessions.onSignedOut = {
            // Their games stay on the phone: the same person signs in again and goes on.
            account.signedOut()
            leave()
            library.close()
        }
        viewModelScope.launch { library.keep() }
        account.signIn?.let { start(it) }
        viewModelScope.launch {
            app.getSystemService(ConnectivityManager::class.java).connections().collect { if (!library.isUpToDate) refresh() }
        }
    }

    private var starting: Job? = null

    /** What the phone has of their games is shown before the server is asked. */
    private fun start(who: SignIn) {
        starting = viewModelScope.launch {
            library.open(who.email)
            // Android closed the app in the background: back to the game that was open.
            saved.get<String>(OPEN)?.let(library.library::game)?.takeIf { viewer == null }?.let(::open)
            if (library.isLoaded) files.keepOnly(library.library.games.flatMap { g -> g.books.map { it.id } }.toSet())
        }
    }

    /** Also what another device asked or added. */
    fun refresh() {
        if (account.signIn == null) return
        viewModelScope.launch {
            starting?.join()
            review.add(shared.map(newBooks::picked))
            shared = emptyList()
            library.refresh()
        }
    }

    fun sendCode(email: String) = viewModelScope.launch { account.sendCode(email) }

    fun signIn(code: String) = viewModelScope.launch {
        account.enter(code)
        account.signIn?.let { start(it) }
        refresh()
    }

    /** What isn't in the account yet is sent first. [loses]: signs out even if it can't be. */
    fun signOut(how: SignOut, loses: Boolean = false) {
        wouldLose = null
        leaving {
            if (!loses && !library.save()) wouldLose = how
            else if (how == SignOut.Here || account.endEverywhere()) erase()
        }
    }

    fun staySignedIn() {
        wouldLose = null
    }

    fun deleteAccount() = leaving { if (account.delete(app.server)) erase() }

    private fun leaving(steps: suspend () -> Unit) {
        if (isLeaving) return
        isLeaving = true
        account.forgetProblem()
        viewModelScope.launch {
            try {
                steps()
            } finally {
                isLeaving = false
            }
        }
    }

    /** Nothing of theirs stays on the phone. */
    private suspend fun erase() {
        val who = account.signIn?.email
        leave()
        library.forget(who)
        files.clear()
        app.photos.clear()
        account.signOut()
    }

    fun choose(appearance: Appearance) {
        this.appearance = appearance
        app.appearance = appearance
    }

    fun showSettings() {
        show(AppPage.Settings)
        viewModelScope.launch { invites.load() }
    }

    fun showAccount() {
        account.forgetProblem()
        show(AppPage.Account)
    }

    fun invite() = viewModelScope.launch { invites.make() }

    fun cancel(link: InviteLink) = viewModelScope.launch { invites.cancel(link) }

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

    /** The scanner opens, for the game whose settings asked for it. Kept: Android may close the app behind it. */
    fun scans(from: String?) {
        saved[SCANS_FOR] = from
    }

    fun scanned(pages: Uri) {
        if (this.pages.lastOrNull() is AppPage.AddGame) back()
        val title = app.getString(R.string.scan, dayAndMonth(Instant.now(), Locale.getDefault(), isShort = true))
        viewModelScope.launch {
            starting?.join()
            review.add(listOf(newBooks.scanned(pages, title)), saved[SCANS_FOR])
        }
    }

    fun scannerFailed() {
        (pages.lastOrNull() as? AppPage.AddGame)?.model?.scannerFailed()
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

    private fun leave() {
        endGame()
        pages = emptyList()
        invites.clear()
        review.discard()
        editor.clear()
    }

    override fun onCleared() {
        viewer?.end()
    }

    private companion object {
        const val OPEN = "open"
        const val SCANS_FOR = "scansFor"
    }
}
