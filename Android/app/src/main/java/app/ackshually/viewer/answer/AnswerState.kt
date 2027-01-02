package app.ackshually.viewer.answer

import app.ackshually.viewer.server.AnswerEvent
import app.ackshually.viewer.server.Confidence
import app.ackshually.viewer.server.Evidence
import app.ackshually.viewer.server.MatchOutcome
import app.ackshually.viewer.server.PageRect
import app.ackshually.viewer.server.SavedAnswer
import app.ackshually.viewer.server.SavedStep
import app.ackshually.viewer.server.json
import java.math.BigDecimal
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.Serializable

// The answer as the screen shows it, built one event at a time, or from one saved before.

enum class QuoteNote { Partial, Missing, Figure }

/** Where a quote is. No [rects]: it wasn't found, and the whole page is shown. */
@Serializable
data class Quote(val page: Int, val rects: List<PageRect>, val note: QuoteNote? = null)

/** [isReady]: its words are here; its quotes come before them. */
data class Step(val title: String = "", val text: String = "", val quotes: List<Quote> = emptyList(), val isReady: Boolean = false)

data class Branch(val condition: String, val verdict: String, val steps: List<Step>)

enum class AnswerPhase { Streaming, Done, Stopped }

data class LiveAnswer(
    val question: String,
    val phase: AnswerPhase = AnswerPhase.Streaming,
    val restated: String = "",
    val verdict: String = "",
    val confidence: Confidence? = null,
    val steps: List<Step> = emptyList(),
    val branches: List<Branch> = emptyList(),
    val assumptions: List<String> = emptyList(),
    val spoken: String = "",
    /** The question's, by id. */
    val photos: List<String> = emptyList(),
) {
    val isBusy get() = phase == AnswerPhase.Streaming

    /** What Talk shows and says: the words written for it; an answer without them has its verdict. Empty until it's here. */
    val short: String get() = spoken.ifEmpty { if (isBusy) "" else verdict }

    fun after(event: AnswerEvent): LiveAnswer = when (event) {
        AnswerEvent.FirstToken, AnswerEvent.Failed -> this
        is AnswerEvent.Spoken -> copy(spoken = event.text)
        is AnswerEvent.Restated -> copy(restated = event.text)
        is AnswerEvent.Verdict -> copy(verdict = event.text)
        is AnswerEvent.HowSure -> copy(confidence = event.confidence)
        is AnswerEvent.StepDone -> copy(steps = steps.changing(event.index) { it.copy(title = event.step.caption, text = event.step.text, isReady = true) })
        is AnswerEvent.BranchDone -> copy(
            branches = branches + Branch(event.branch.condition, event.branch.verdict, event.branch.steps.map { Step(it.caption, it.text, isReady = true) }),
        )
        is AnswerEvent.Placed -> {
            val place = { step: Step -> step.copy(quotes = step.quotes.take(event.index) + quote(event.evidence, event.outcome)) }
            if (event.branch == null) copy(steps = steps.changing(event.step, place))
            else copy(branches = branches.mapIndexed { i, b -> if (i == event.branch) b.copy(steps = b.steps.changing(event.step, place)) else b })
        }
        is AnswerEvent.Completed -> copy(
            phase = AnswerPhase.Done,
            assumptions = event.answer?.let { json.decodeFromJsonElement<SavedAnswer>(it).assumptions }.orEmpty(),
        )
    }

    /** What has arrived stays, without the step that was half-way. With no step yet, there is nothing to keep. */
    fun stopped(): LiveAnswer? = steps.filter { it.isReady }.takeIf { it.isNotEmpty() }?.let { copy(phase = AnswerPhase.Stopped, steps = it) }

    /** The cards. While more may come the last one is the next step loading, so a step fills in where its placeholder was. */
    fun cards(branch: Int?): List<Step> = when {
        branch != null -> branches.getOrNull(branch)?.steps.orEmpty()
        // "I need more" has no steps to wait for.
        !isBusy || confidence == Confidence.NeedsMore -> steps
        steps.any { !it.isReady } -> steps
        else -> steps + Step()
    }

    companion object {
        /** [places]: of every quote, in the order of [evidenceOf]. */
        fun of(question: String, saved: SavedAnswer, places: List<Quote>, photos: List<String> = emptyList()): LiveAnswer {
            val next = places.iterator()
            fun steps(all: List<SavedStep>) = all.map { s -> Step(s.caption, s.text, s.evidence.map { next.next() }, isReady = true) }
            return LiveAnswer(
                question = question,
                phase = AnswerPhase.Done,
                restated = saved.restated,
                verdict = saved.verdict,
                confidence = saved.confidence,
                steps = steps(saved.steps),
                branches = saved.branches.map { Branch(it.condition, it.verdict, steps(it.steps)) },
                assumptions = saved.assumptions,
                spoken = saved.spoken.orEmpty(),
                photos = photos,
            )
        }
    }
}

/** In the order of [evidenceOf]. */
val LiveAnswer.quotes: List<Quote> get() = (steps + branches.flatMap { it.steps }).flatMap { it.quotes }

fun evidenceOf(a: SavedAnswer): List<Evidence> = (a.steps + a.branches.flatMap { it.steps }).flatMap { it.evidence }

fun quote(evidence: Evidence, outcome: MatchOutcome?): Quote {
    val match = outcome?.match
    return when {
        match != null && match.rects.isNotEmpty() -> Quote(match.page, match.rects, if (match.layout == "partial") QuoteNote.Partial else null)
        evidence.box != null -> Quote(evidence.page, listOf(evidence.box))
        else -> Quote(evidence.page, emptyList(), if (evidence.quote.isNullOrEmpty()) QuoteNote.Figure else QuoteNote.Missing)
    }
}

/** What scores has its points: "Trees: 18". */
private val SavedStep.caption: String
    get() = listOfNotNull(title, points?.let { BigDecimal.valueOf(it).stripTrailingZeros().toPlainString() }).joinToString(": ")

private fun List<Step>.changing(index: Int, change: (Step) -> Step): List<Step> =
    List(maxOf(size, index + 1)) { getOrElse(it) { Step() } }.mapIndexed { i, s -> if (i == index) change(s) else s }
