package app.ackshually.viewer.server

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

// The answer as the model gives it and the library keeps it (`Engine/src/answer/contract.ts`).

@Serializable
enum class Confidence {
    @SerialName("stated") Stated,
    @SerialName("inferred") Inferred,
    @SerialName("not_covered") NotCovered,
    @SerialName("needs_more") NeedsMore,
}

/** In shares of the page, from its top left. */
@Serializable
data class PageRect(val x: Float, val y: Float, val w: Float, val h: Float) {
    val right get() = x + w
    val bottom get() = y + h
}

@Serializable
data class Evidence(val page: Int, val quote: String? = null, val box: PageRect? = null)

@Serializable
data class SavedStep(val title: String? = null, val text: String, val evidence: List<Evidence> = emptyList(), val points: Double? = null)

@Serializable
data class SavedBranch(val condition: String, val verdict: String, val steps: List<SavedStep> = emptyList())

@Serializable
data class SavedAnswer(
    @SerialName("restated_question") val restated: String = "",
    val verdict: String,
    val confidence: Confidence,
    @SerialName("spoken_answer") val spoken: String? = null,
    val steps: List<SavedStep> = emptyList(),
    val branches: List<SavedBranch> = emptyList(),
    val assumptions: List<String> = emptyList(),
)

/** Where a quote was found (`Engine/src/match/quoteMatcher.ts`). */
@Serializable
data class MatchOutcome(val kind: String, val match: QuoteMatch? = null)

@Serializable
data class QuoteMatch(val page: Int, val rects: List<PageRect> = emptyList(), val layout: String = "")
