package app.ackshually.viewer.ask

import app.ackshually.viewer.R

/** What the meeple says while the answer comes: true whatever it is, and short. Each comes once before any is back. */
class WaitingLines(private val shuffled: (List<Int>) -> List<Int> = { it.shuffled() }) {
    private var coming = shuffled(all)

    val upcoming: Int get() = coming.first()

    fun next(): Int {
        val line = coming.first()
        coming = coming.drop(1).ifEmpty { shuffled(all).let { if (it.first() == line) it.drop(1) + line else it } }
        return line
    }

    private companion object {
        val all = listOf(
            R.string.let_me_check,
            R.string.hold_on_i_know_this_one,
            R.string.give_me_a_second,
            R.string.ooh_good_question,
            R.string.flipping_through_the_rulebook,
            R.string.nobody_touch_anything,
            R.string.hands_off_the_board_im_checking,
            R.string.lets_see_what_the_rules_say,
            R.string.i_read_the_rulebook_so_you_dont_have_to,
            R.string.one_moment_this_is_serious,
            R.string.let_me_settle_this,
            R.string.okay_everybody_breathe,
            R.string.someones_about_to_be_right,
            R.string.ah_a_classic,
            R.string.dont_flip_the_table_just_yet,
            R.string.i_was_hoping_someone_would_ask,
            R.string.no_cheating_while_i_look,
            R.string.let_me_find_the_right_page,
            R.string.stay_friends_im_on_it,
            R.string.drumroll_please,
            R.string.hmm_let_me_think,
            R.string.checking_the_fine_print,
            R.string.place_your_bets,
            R.string.i_live_for_this,
        )
    }
}
