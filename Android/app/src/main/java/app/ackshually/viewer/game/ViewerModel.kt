package app.ackshually.viewer.game

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import app.ackshually.viewer.R
import app.ackshually.viewer.answer.CardNavigator
import app.ackshually.viewer.answer.LiveAnswer
import app.ackshually.viewer.answer.Quote
import app.ackshually.viewer.answer.SheetState
import app.ackshually.viewer.ask.AnswerSession
import app.ackshually.viewer.ask.AskModel
import app.ackshually.viewer.design.Words
import app.ackshually.viewer.design.words
import app.ackshually.viewer.library.Game
import app.ackshually.viewer.library.LibraryModel
import app.ackshually.viewer.reading.BookPreparationModel
import app.ackshually.viewer.reading.BookReading
import app.ackshually.viewer.reading.details
import app.ackshually.viewer.reading.says
import app.ackshually.viewer.rulebook.BookFiles
import app.ackshually.viewer.rulebook.PagePictures
import app.ackshually.viewer.rulebook.Shelf
import app.ackshually.viewer.rulebook.open
import app.ackshually.viewer.server.Server
import app.ackshually.viewer.server.ServerError
import java.io.IOException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch

/** An open game in Rules (S4): its rulebooks, the answer over them, and what is asked. Lives as long as the game is open. */
class ViewerModel(
    opened: Game,
    private val library: LibraryModel,
    private val files: BookFiles,
    server: Server,
    /** The app's language. */
    reader: String,
    private val scope: CoroutineScope,
) {
    private val first = opened
    val game: Game get() = library.library.game(first.id) ?: first
    private val language = opened.language(reader)
    private val books = opened.booksInPlay(language)

    private val session = AnswerSession({ game }, books, language, reader, server, library)
    private val preparation = BookPreparationModel(server, books)
    val ask = AskModel(session, scope)

    var pictures by mutableStateOf<PagePictures?>(null)
        private set
    val shelf: Shelf? get() = pictures?.shelf
    var shelfProblem by mutableStateOf<Words?>(null)
        private set

    var navigator by mutableStateOf(CardNavigator())
        private set
    private var isAnswerOpen by mutableStateOf(true)

    /** Nothing can be asked until the books are read. */
    val isReading get() = preparation.reading != null

    init {
        openBooks()
        scope.launch { session.openRecent() }
        scope.launch { preparation.watch() }
    }

    fun openBooks() {
        shelfProblem = null
        scope.launch {
            try {
                val open = coroutineScope { books.map { async { it.open(files.pages(it.id)) } }.awaitAll() }
                pictures = PagePictures(Shelf(open), files, scope)
            } catch (_: IOException) {
                shelfProblem = words(R.string.couldnt_download_the_rulebooks, game.title)
            } catch (_: ServerError) {
                shelfProblem = words(R.string.couldnt_open_the_rulebooks_of, game.title)
            }
        }
    }

    /** What the sheet shows; null: only the page and the bar. */
    val sheet: SheetState?
        get() {
            val failure = ask.failure
            val question = ask.question
            val reading = preparation.reading
            return when {
                question != null -> arriving?.takeIf { it.verdict.isNotEmpty() }?.let(SheetState::Answer) ?: SheetState.Waiting(question, ask.line, arriving)
                failure != null -> SheetState.Failed(failure.why)
                session.shown != null && isAnswerOpen -> SheetState.Answer(session.shown!!.answer)
                reading is BookReading.Reading -> SheetState.Reading(reading.says(preparation.line), reading.details())
                reading is BookReading.Failed -> SheetState.Failed(reading.says(0))
                else -> null
            }
        }

    private val arriving: LiveAnswer? get() = session.shown?.answer?.takeIf { it.isBusy }

    /** An answer was closed: the title's menu can show it again. */
    val hasHiddenAnswer get() = session.shown != null && sheet !is SheetState.Answer && ask.question == null

    /** The passage to highlight. */
    val quote: Quote? get() = (sheet as? SheetState.WithCards)?.answer?.let(navigator::quote)

    fun send() {
        navigator = CardNavigator()
        isAnswerOpen = true
        ask.send()
    }

    fun retry() {
        if (ask.failure != null) ask.retry() else scope.launch { preparation.again() }
    }

    fun close() {
        if (ask.failure != null) ask.dismissFailure()
        isAnswerOpen = false
    }

    fun showAnswer() {
        ask.dismissFailure()
        isAnswerOpen = true
    }

    fun toCard(card: Int) {
        if (card != navigator.card) navigator = navigator.to(card)
    }

    fun toBranch(branch: Int?) {
        navigator = navigator.toBranch(branch)
    }

    fun nextQuote() {
        (sheet as? SheetState.WithCards)?.answer?.let(navigator::step)?.let { navigator = navigator.nextQuote(it) }
    }

    /** The game is closed. */
    fun end() {
        pictures?.close()
    }
}
