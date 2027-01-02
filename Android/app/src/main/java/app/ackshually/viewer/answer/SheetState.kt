package app.ackshually.viewer.answer

import app.ackshually.viewer.design.Words

/** What the sheet over the rulebook shows. */
sealed interface SheetState {
    /** With the steps, or a placeholder for those to come. */
    sealed interface WithCards : SheetState {
        val answer: LiveAnswer?
    }

    /** A question is on its way: no verdict yet. */
    data class Waiting(val question: String, val line: Words, override val answer: LiveAnswer?, val photos: List<String> = emptyList()) : WithCards

    /** From its verdict on. */
    data class Answer(override val answer: LiveAnswer) : WithCards

    /** A book is read before its first question. */
    data class Reading(val says: Words, val details: List<Words>) : SheetState

    /** [canRetry]: there is a question to ask again. */
    data class Failed(val why: Words, val canRetry: Boolean = true) : SheetState
}

val SheetState.isBusy: Boolean get() = this is SheetState.Waiting || (this is SheetState.Answer && answer.isBusy)
