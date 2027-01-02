package app.ackshually.viewer.ask

/** [photos]: their ids (`PhotoFiles`). [aloud]: asked in Talk, so its short answer is said. */
data class Question(val text: String, val photos: List<String> = emptyList(), val aloud: Boolean = false)
