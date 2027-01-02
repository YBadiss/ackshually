package app.ackshually.viewer.rulebook

import app.ackshually.viewer.library.Book

/** A page's size in points. */
data class PageSize(val width: Float, val height: Float) {
    val ratio get() = height / width
}

data class OpenBook(val id: String, val title: String, val pages: List<PageSize>)

/** The rulebooks on screen, one after another: pages count through all of them, from 1, as answers cite them. */
data class Shelf(val books: List<OpenBook>) {
    val pages: List<PageSize> = books.flatMap { it.pages }

    data class Place(val book: OpenBook, val page: Int)

    fun locate(page: Int): Place? {
        var left = page
        for (b in books) {
            if (left <= b.pages.size) return Place(b, left)
            left -= b.pages.size
        }
        return null
    }

    fun firstPage(book: OpenBook): Int = books.takeWhile { it.id != book.id }.sumOf { it.pages.size } + 1
}

fun Book.open(pages: List<PageSize>) = OpenBook(id, title, pages)

/** With the names they have now. */
fun Shelf.isOf(books: List<Book>) = this.books.map { it.id to it.title } == books.map { it.id to it.title }
