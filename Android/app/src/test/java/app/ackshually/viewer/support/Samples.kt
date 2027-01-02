package app.ackshually.viewer.support

import app.ackshually.viewer.library.Book
import app.ackshually.viewer.library.BookRole
import app.ackshually.viewer.library.Changes
import app.ackshually.viewer.library.Conversation
import app.ackshually.viewer.library.Game
import app.ackshually.viewer.library.Library
import app.ackshually.viewer.library.Turn
import app.ackshually.viewer.server.json
import kotlinx.serialization.json.jsonObject

val law = Book("law", "Law of Root", language = "en")
val river = Book("river", "Riverfolk", BookRole.AddOn, language = "en")
val root = Game("root", "Root", added = "2026-12-01T10:00:00Z", lastOpened = "2027-01-02T10:00:00Z", books = listOf(law, river))

const val ANSWER = """{"restated_question":"You want to move twice.","verdict":"Yes, twice.","confidence":"stated","steps":[{"title":"Moves","text":"Take two moves.","evidence":[{"page":3,"quote":"up to two moves"}]}]}"""

fun turn(id: String, asked: String, session: String = "s1", books: List<String> = listOf("law", "river"), deleted: Boolean = false) =
    Turn(id, session, asked, "Question $id", json.parseToJsonElement(ANSWER).jsonObject, "raw $id", books = books, deleted = deleted)

fun library(vararg turns: Turn) = Library() + Changes(listOf(root), listOf(Conversation("s1", "root", root.books), Conversation("s2", "root", root.books)), turns.toList(), revision = 7)
