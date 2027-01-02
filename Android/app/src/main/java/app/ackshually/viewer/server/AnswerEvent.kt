package app.ackshually.viewer.server

import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

/** One line of `/v1/answer`, as soon as that part of the answer is complete. */
sealed interface AnswerEvent {
    data object FirstToken : AnswerEvent
    data class Restated(val text: String) : AnswerEvent
    data class Verdict(val text: String) : AnswerEvent
    data class HowSure(val confidence: Confidence) : AnswerEvent
    data class Spoken(val text: String) : AnswerEvent
    data class StepDone(val index: Int, val step: SavedStep) : AnswerEvent
    data class BranchDone(val branch: SavedBranch) : AnswerEvent

    /** Where a quote is. [branch]: of another case, else of the main answer. */
    data class Placed(val branch: Int?, val step: Int, val index: Int, val evidence: Evidence, val outcome: MatchOutcome?) : AnswerEvent

    /** [answer] as the library keeps it, [rawText] what the model wrote: the next question's history needs both. */
    data class Completed(val answer: JsonObject?, val rawText: String) : AnswerEvent
    data object Failed : AnswerEvent
}

/** Null for what this version doesn't show. */
fun answerEvent(line: JsonObject): AnswerEvent? {
    fun text() = line.getValue("text").jsonPrimitive.content
    return when (line["type"]?.jsonPrimitive?.content) {
        "first_token" -> AnswerEvent.FirstToken
        "restated_question" -> AnswerEvent.Restated(text())
        "verdict" -> AnswerEvent.Verdict(text())
        "confidence" -> AnswerEvent.HowSure(json.decodeFromJsonElement(line.getValue("confidence")))
        "spoken_answer" -> AnswerEvent.Spoken(text())
        "step" -> AnswerEvent.StepDone(line.getValue("index").jsonPrimitive.int, json.decodeFromJsonElement(line.getValue("step")))
        "branch" -> AnswerEvent.BranchDone(json.decodeFromJsonElement(line.getValue("branch")))
        "highlight" -> {
            val target = line.getValue("target").jsonObject
            fun number(key: String) = target[key]?.jsonPrimitive?.int
            AnswerEvent.Placed(
                branch = number("branch"),
                step = number("step") ?: 0,
                index = number("index") ?: 0,
                evidence = json.decodeFromJsonElement(line.getValue("evidence")),
                outcome = (line["outcome"] as? JsonObject)?.let { json.decodeFromJsonElement(it) },
            )
        }
        "completed" -> {
            val result = line["result"] as? JsonObject
            AnswerEvent.Completed(result?.get("answer") as? JsonObject, result?.get("rawText")?.jsonPrimitive?.content.orEmpty())
        }
        "error" -> AnswerEvent.Failed
        else -> null
    }
}
