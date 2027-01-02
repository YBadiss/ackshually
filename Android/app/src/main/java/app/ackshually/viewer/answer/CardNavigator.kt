package app.ackshually.viewer.answer

/** Which step, quote and case are shown. */
data class CardNavigator(val branch: Int? = null, val card: Int = 0, val quote: Int = 0) {
    fun to(card: Int) = copy(card = card, quote = 0)

    fun toBranch(branch: Int?) = CardNavigator(branch)

    /** The next quote of the same step, round and round. */
    fun nextQuote(step: Step) = copy(quote = (quote + 1) % step.quotes.size.coerceAtLeast(1))

    fun steps(answer: LiveAnswer): List<Step> = answer.cards(branch)

    fun step(answer: LiveAnswer): Step? = steps(answer).getOrNull(card)

    fun quote(answer: LiveAnswer): Quote? = step(answer)?.quotes?.getOrNull(quote)
}
