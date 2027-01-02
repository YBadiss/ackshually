package app.ackshually.viewer.library

// What Game Settings (S13) can do to a game's books.

/** What Remove does to a book. */
enum class Removal {
    /** It can't be: the others would have no core book. */
    None,
    Undoable,

    /** The only one: without it there is no game. */
    DeletesGame,
}

/** The only core book: it can't become an add-on. */
fun Game.isLastCore(book: Book): Boolean = book.role == BookRole.Core && books.count { it.role == BookRole.Core } == 1

fun Game.removal(book: Book): Removal = when {
    books.size == 1 -> Removal.DeletesGame
    isLastCore(book) -> Removal.None
    else -> Removal.Undoable
}

/** Core books first. */
val Game.booksByRole: List<Book> get() = books.sortedBy { it.role }

fun Game.changing(id: String, change: (Book) -> Book) = copy(books = books.map { if (it.id == id) change(it) else it })

fun Game.without(id: String) = copy(books = books.filter { it.id != id })

/** Where it was, unless it's back already. */
fun Game.with(book: Book, at: Int) = if (books.any { it.id == book.id }) this else copy(books = books.toMutableList().apply { add(at.coerceIn(0, size), book) })
