package app.ackshually.viewer.game

import android.net.Uri
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import app.ackshually.viewer.R
import app.ackshually.viewer.answer.CardNavigator
import app.ackshually.viewer.answer.LiveAnswer
import app.ackshually.viewer.answer.Quote
import app.ackshually.viewer.answer.SheetState
import app.ackshually.viewer.ask.AnswerSession
import app.ackshually.viewer.ask.AskModel
import app.ackshually.viewer.design.Words
import app.ackshually.viewer.design.words
import app.ackshually.viewer.library.Book
import app.ackshually.viewer.library.Game
import app.ackshually.viewer.library.LibraryModel
import app.ackshually.viewer.photo.PhotoFiles
import app.ackshually.viewer.reading.BookPreparationModel
import app.ackshually.viewer.reading.BookReading
import app.ackshually.viewer.reading.details
import app.ackshually.viewer.reading.says
import app.ackshually.viewer.rulebook.BookFiles
import app.ackshually.viewer.rulebook.PagePictures
import app.ackshually.viewer.rulebook.RulebookState
import app.ackshually.viewer.rulebook.Shelf
import app.ackshually.viewer.rulebook.isOf
import app.ackshually.viewer.rulebook.open
import app.ackshually.viewer.rulebook.pictureFrom
import app.ackshually.viewer.server.Server
import app.ackshually.viewer.server.ServerError
import app.ackshually.viewer.talk.Ear
import app.ackshually.viewer.talk.Hearing
import app.ackshually.viewer.talk.TalkModel
import app.ackshually.viewer.talk.TalkTable
import app.ackshually.viewer.talk.Voice
import app.ackshually.viewer.talk.backdropOf
import java.io.IOException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch

/** An open game: its rulebooks, its conversation, and which of its two screens is up. Lives as long as the game is open. */
class ViewerModel(
    opened: Game,
    private val library: LibraryModel,
    private val files: BookFiles,
    private val photos: PhotoFiles,
    private val server: Server,
    /** The app's language. */
    private val reader: String,
    private val scope: CoroutineScope,
    ear: Ear,
    voice: Voice,
    private val read: (Words) -> String,
    mode: GameMode = GameMode.Talk,
    /** The next game opens in it too. */
    private val onMode: (GameMode) -> Unit = {},
) {
    private val first = opened
    val game: Game get() = library.library.game(first.id) ?: first
    private val language get() = game.language(reader)

    /** What the next question is about. */
    val inPlay: List<Book> get() = game.booksInPlay(language)

    private val session = AnswerSession({ game }, { inPlay }, { language }, reader, server, library, photos)
    private var preparation by mutableStateOf(BookPreparationModel(server, inPlay))
    private var watching: Job? = null
    val ask = AskModel(session, scope)
    private val table = object : TalkTable {
        override val answer get() = session.shown?.answer
        override val reading get() = preparation.reading
        override val readingLine get() = preparation.line
        override val title get() = game.title
    }
    val talk = TalkModel(ask, table, Hearing(server, { game.title }, { inPlay }, reader), ear, voice, scope, read)

    var mode by mutableStateOf(mode)
        private set

    /** Talk's background: the cover's. */
    var coverColor by mutableStateOf<Color?>(null)
        private set

    /** What is on the table: the books of the answer on screen, else those in play. */
    val onTable: List<Book> get() = session.shown?.books?.map { book -> game.books.find { it.id == book.id } ?: book } ?: inPlay

    private var open by mutableStateOf<PagePictures?>(null)

    /** Null while the books on the table aren't here. */
    val pictures: PagePictures? get() = open?.takeIf { it.shelf.isOf(onTable) }
    val shelf: Shelf? get() = pictures?.shelf

    /** Where the reader is. */
    val rulebook = RulebookState()
    var shelfProblem by mutableStateOf<Words?>(null)
        private set

    var navigator by mutableStateOf(CardNavigator())
        private set
    private var opening: Job? = null
    private var isAnswerOpen by mutableStateOf(true)

    /** Nothing can be asked until the books are read. */
    val isReading get() = preparation.reading != null

    init {
        scope.launch { session.openRecent() }
        watching = scope.launch { preparation.watch() }
        scope.launch { coverColor = game.coverBook?.let { coverColor(it) } }
    }

    private suspend fun coverColor(book: Book): Color? = try {
        pictureFrom(files.cover(book.id), COVER_SAMPLE)?.let(::backdropOf)
    } catch (_: IOException) {
        null
    } catch (_: ServerError) {
        null
    }

    /** The same conversation on the other screen. Rules has the whole answer, in silence. */
    fun enter(to: GameMode) {
        mode = to
        onMode(to)
        if (to == GameMode.Talk) return
        talk.quiet()
        isAnswerOpen = true
    }

    /** Chess's questions to try: not those already asked. */
    val suggestions: List<String>
        get() = if (!game.isStarter) emptyList() else library.library.questions(game.id).map { it.question }.let { asked -> STARTERS.map { read(words(it)) }.filter { it !in asked } }

    /** Game Settings changed what is in play: the next question is a new conversation. */
    fun booksChanged() {
        if (preparation.books.map { it.id } == inPlay.map { it.id }) return
        session.startAfresh()
        navigator = CardNavigator()
        watching?.cancel()
        preparation = BookPreparationModel(server, inPlay)
        watching = scope.launch { preparation.watch() }
    }

    /** One of Your Questions, in Rules. A question on its way goes there too. */
    fun openQuestion(id: String) {
        val turn = library.library.turn(id) ?: return
        ask.letGo()
        talk.stop()
        navigator = CardNavigator()
        enter(GameMode.Rules)
        scope.launch { session.open(turn) }
    }

    /** The question whose answer is on screen. */
    val questionShown: String? get() = session.shown?.id

    fun openBooks() {
        if (pictures != null) return
        shelfProblem = null
        val books = onTable
        opening?.cancel()
        opening = scope.launch {
            try {
                val shelf = Shelf(coroutineScope { books.map { async { it.open(files.pages(it.id)) } }.awaitAll() })
                open?.close()
                open = PagePictures(shelf, files, scope)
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
                ask.isHearing && question == null -> SheetState.Waiting("", ask.waiting.line, null)
                question != null -> arriving?.takeIf { it.verdict.isNotEmpty() }?.let(SheetState::Answer) ?: SheetState.Waiting(question.text, ask.waiting.line, arriving, question.photos)
                failure != null -> SheetState.Failed(failure.why)
                talk.problem != null -> SheetState.Failed(talk.problem!!.why, canRetry = false)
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

    fun addPhotos(pictures: List<Uri>) = scope.launch { pictures.forEach { picture -> photos.add(picture)?.let(ask::add) } }

    suspend fun photo(id: String, width: Int): ImageBitmap? = try {
        pictureFrom(photos.get(id), width)
    } catch (_: IOException) {
        null
    } catch (_: ServerError) {
        null
    }

    fun retryAloud() {
        if (preparation.reading == null) talk.retry() else retry()
    }

    fun retry() {
        if (ask.failure != null) ask.retry() else scope.launch { preparation.again() }
    }

    fun stop() {
        if (ask.isHearing) talk.stop() else ask.stop()
    }

    fun close() {
        if (talk.problem != null) return talk.stop()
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
        talk.quiet()
        open?.close()
    }

    private companion object {
        /** Wide enough for an average colour. */
        const val COVER_SAMPLE = 16
        val STARTERS = listOf(R.string.can_i_castle_out_of_check, R.string.is_stalemate_a_win, R.string.what_is_en_passant)
    }
}
