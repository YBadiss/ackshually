package app.ackshually.viewer.reading

import app.ackshually.viewer.R
import app.ackshually.viewer.design.Words
import app.ackshually.viewer.design.words

/** More pages than this is worth a remark. */
private const val LONG = 80

/** Said one after the other: a long book takes a minute or two. */
private val asides = listOf(
    R.string.so_far_so_good,
    R.string.ooh_a_table,
    R.string.who_wrote_this_i_love_it,
    R.string.im_not_skipping_the_fine_print,
    R.string.wait_you_can_do_that,
    R.string.this_will_settle_so_many_arguments,
)

/** What the meeple says while it reads. [line]: how many it has said already. */
fun BookReading.says(line: Int): Words = when (this) {
    is BookReading.Failed -> words(R.string.i_couldnt_read, book.title)
    is BookReading.Reading -> when {
        line > 0 -> words(asides[(line - 1) % asides.size])
        pages > LONG -> words(R.string.pages_let_me_read_it_first, pages)
        else -> words(R.string.let_me_read_the_rules_first)
    }
}

/** Under it: how long is left. */
fun BookReading.details(): List<Words> = when (this) {
    is BookReading.Failed -> listOf(words(R.string.give_me_another_go_at_it))
    is BookReading.Reading -> listOfNotNull(
        if (scansDone < scans && scans > 2) words(R.string.scanned_pages_of, scansDone, scans) else null,
        timeLeft(seconds),
        words(R.string.only_this_once),
    )
}

private fun timeLeft(seconds: Int): Words {
    val minutes = (seconds + 59) / 60
    return when {
        seconds <= 20 -> words(R.string.a_few_seconds_left)
        seconds <= 50 -> words(R.string.less_than_a_minute_left)
        minutes == 1 -> words(R.string.about_a_minute_left)
        else -> words(R.string.about_minutes_left, minutes)
    }
}
