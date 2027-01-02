package app.ackshually.viewer.talk

import app.ackshually.viewer.ask.Question
import app.ackshually.viewer.design.MeepleMood
import app.ackshually.viewer.design.Words

/** What the meeple has to say right now (S18). */
sealed interface TalkContent {
    /** A book is read before its first question; [hasFailed]: it couldn't be. */
    data class Reading(val says: Words, val details: List<Words>, val hasFailed: Boolean = false) : TalkContent

    /** [note]: instead of how to ask. */
    data class Ready(val note: Words? = null) : TalkContent

    /** [isTapped]: another tap asks; else, letting go does. */
    data class Listening(val isTapped: Boolean) : TalkContent

    /** [question]: null while what was said is being written down. */
    data class Checking(val question: Question?, val line: Words) : TalkContent
    data class Answered(val question: Question, val answer: String, val isTalking: Boolean, val note: Words? = null) : TalkContent

    /** [question]: what "Try Again" asks. [isAboutMicrophone]: fixed in the phone's settings. */
    data class Failed(val why: Words, val question: Question? = null, val isAboutMicrophone: Boolean = false) : TalkContent
}

/** What the round button does now. */
enum class TalkFace { Microphone, Listening, Stop }

val TalkContent.face: TalkFace
    get() = when {
        this is TalkContent.Listening -> TalkFace.Listening
        this is TalkContent.Checking || (this is TalkContent.Answered && isTalking) -> TalkFace.Stop
        else -> TalkFace.Microphone
    }

val TalkContent.mood: MeepleMood
    get() = when (this) {
        is TalkContent.Listening -> MeepleMood.Listening
        is TalkContent.Checking -> MeepleMood.Reading
        is TalkContent.Reading -> if (hasFailed) MeepleMood.Calm else MeepleMood.Reading
        is TalkContent.Answered -> if (isTalking) MeepleMood.Talking else MeepleMood.Calm
        is TalkContent.Ready, is TalkContent.Failed -> MeepleMood.Calm
    }
