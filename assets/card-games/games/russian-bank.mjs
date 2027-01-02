// Russian bank, called crapette in French: two packs, one each, with the "stop" rule.
// Checked against: https://www.pagat.com/patience/crapette.html, https://en.wikipedia.org/wiki/Russian_bank_(card_game),
// https://www.denexa.com/?p=8354, https://catsatcards.com/Games/RussianBank.html, and, in French, Ducale's crapette sheet and booklet, page 28.
// They differ on: the size of the reserve (13: pagat, en, denexa, Ducale's sheet; 12: cats; 11: Ducale's booklet; here: 13),
// who starts (lower reserve card: pagat, denexa; higher: Ducale; higher cut: en, cats; here: lower), the top of your own waste pile (out of
// play: pagat, denexa; playable: cats; here: out of play), moving several cards at once (no: pagat, en, denexa; yes: cats), loading (same suit:
// pagat, en, denexa, Ducale's booklet; any suit: cats), and the compulsory moves: reserve to foundation, other cards to foundation, spaces filled from the
// reserve before turning a card (pagat, denexa, cats; here). Wikipedia makes the reserve card go to the houses whenever it can; Ducale also makes
// loading and freeing cards compulsory. Turning the waste pile over: unshuffled (pagat, denexa, cats); shuffled in Wikipedia.
// When it is too late to call "stop", and what a wrong call costs: no source settles it, so the last section says to agree first.
export default {
  game: 'Russian Bank',
  cover: ['5h', '6h', '7h', '8h', '9h'],
  en: {
    title: 'Russian Bank',
    subtitle: 'Solitaire for two, with somebody watching for your every mistake.',
    lead: 'Also called crapette. Get rid of all your cards, give a few to your opponent, and never forget a compulsory move: “Stop!” is the cruelest word in the game.',
    players: '2',
    cards: 'Two packs of 52 cards, one each',
    goal: 'Play all your cards before your opponent does',
    sections: [
      {
        title: 'Setting Up',
        text: [
          'Each player needs a full deck without jokers. Two different backs make it easier to sort the cards afterward. During the game, the backs mean nothing. Cards rank from the ace, the lowest, to the king, the highest.',
          { ol: [
            'Shuffle your opponent’s deck, and give it back.',
            'Deal yourself a pile of 12 cards face down, on your right, and a 13th card face up on top. This is your <b>reserve</b>.',
            'Deal 4 cards face up in a column, from your reserve toward your opponent. Your opponent does the same on the other side. These 8 cards start the eight <b>houses</b>.',
            'Leave a space at least two cards wide between the two columns, for the eight <b>foundations</b>. They are empty at the start.',
            'Put your other 35 cards face down on your left. This is your <b>hand</b>, and you don’t look at it. Keep room between your hand and your reserve for your <b>waste pile</b>.',
          ] },
          { table: [
            ['Opponent’s reserve', 'Opponent’s waste pile', '', 'Opponent’s hand'],
            ['House', 'Foundation', 'Foundation', 'House'],
            ['House', 'Foundation', 'Foundation', 'House'],
            ['House', 'Foundation', 'Foundation', 'House'],
            ['House', 'Foundation', 'Foundation', 'House'],
            ['Your hand', '', 'Your waste pile', 'Your reserve'],
          ] },
          'The houses and the foundations belong to <b>both</b> players. The reserve, the hand and the waste pile are each player’s own.',
          { h: 'Who starts' },
          'The player whose face-up reserve card is <b>lower</b>. If they are equal, compare the houses nearest to each reserve, then the next ones, until two cards differ.',
        ],
      },
      {
        title: 'Where a Card Can Go',
        text: [
          'You move one card at a time, and always to one of these places:',
          { h: 'The foundations' },
          'An ace starts a foundation. Then come the 2, the 3 and so on <b>in the same suit</b>, up to the king. There are eight, two for each suit. A card on a foundation never leaves it.',
          { cards: ['4c', '5c!'], caption: 'On the 4 of clubs, only a 5 of clubs' },
          { h: 'The houses' },
          'Build down, <b>alternating red and black</b>. Spread the cards outward so that all of them can be seen. Only the last card of a house can be moved or built on.',
          { cards: ['9h', '8s!', '7d!', '6c!'], caption: 'A house that started with the 9 of hearts. It can now take a red 5.' },
          'An empty house can take any card.',
          { h: 'Your opponent’s reserve and waste pile' },
          'You can <b>load</b> them with your unwanted cards. The card must be of the <b>same suit</b> as the face-up card there, and one higher or one lower. Nothing follows a king except a queen, and nothing follows an ace except a 2.',
          { cards: ['9d', '|', '8d!', '10d!'], caption: 'If your opponent’s top card is the 9 of diamonds, you can load the 8 or the 10 of diamonds. After the 8, you could go on with the 7, or with the other 9.' },
          'You can’t load a pile that is empty. You never put cards on your own reserve, and nothing goes on a hand.',
        ],
      },
      {
        title: 'Your Turn',
        text: [
          'You may make as many moves as you can. These are the cards you can move:',
          { ul: [
            '<b>The top card of your reserve.</b> As soon as it has gone, turn up the next one.',
            '<b>The last card of any house.</b>',
            '<b>The card you have just turned up from your hand.</b>',
          ] },
          'You can’t move a card from your own waste pile, from a foundation, or from any of your opponent’s piles.',
          'There is no moving a whole row of cards at once. To move two cards from one house to another, you need an empty house where the first can wait.',
          { h: 'Turning up a card from your hand' },
          'When no compulsory move is left (see below), you may turn up the top card of your hand. You don’t have to make every optional move first. But if you have no moves left at all, you must turn one up.',
          { ul: [
            '<b>If you play it,</b> go on with your turn. You may turn up another card when no compulsory move is left.',
            '<b>If you can’t play it, or don’t want to,</b> put it face up on your waste pile. <b>Your turn is over.</b> If it fits on a foundation, you have no choice: it must go there.',
          ] },
          { h: 'When your hand is empty' },
          'The next time you need to turn up a card, turn your whole waste pile face down, without shuffling. It is your new hand. If you put the last card of your hand on the waste pile, your turn ends there: wait for your next turn to turn the pile over. Your opponent may well load it in the meantime.',
          'When your reserve is empty, it stays empty. You can then fill an empty house with any card you can move, or leave it empty.',
        ],
      },
      {
        title: 'Compulsory Moves and “Stop!”',
        text: [
          'Most moves are up to you. These three are not, and they come in this order:',
          { ol: [
            '<b>Reserve to foundation.</b> If the top card of your reserve fits on a foundation, play it there before anything else.',
            '<b>Any other card to a foundation.</b> If the last card of a house, or the card turned up from your hand, fits on a foundation, play it there. With several such cards, you choose which goes first.',
            '<b>Fill the empty houses from your reserve.</b> You must do it before you turn up a card from your hand, as long as you have a reserve.',
          ] },
          'Check again after every move: a new card may have become free. Once nothing in the first two lines is left, you may play to the houses or load your opponent in any order you like.',
          'Only a card that is free <b>now</b> counts. You don’t have to dig out a card that lies under others.',
          { h: 'Calling “stop”' },
          'If you see your opponent make a mistake, say “Stop!” and say what is wrong. It is a mistake to:',
          { ul: [
            'move another card, or turn one up, when the top of the reserve fits on a foundation;',
            'move a card somewhere else, or turn one up, when a free card fits on a foundation;',
            'turn up a card from the hand when a house is empty and there is still a reserve;',
            'put a card where it doesn’t fit;',
            'move a card that can’t be moved.',
          ] },
          'The wrong move is taken back. If a compulsory move was forgotten, the player makes it now. Then <b>their turn is over</b>, and yours begins.',
          { cards: ['4c', '|', '5c!', '|', '10s', '9h'], caption: 'A foundation shows the 4 of clubs, and the top of your reserve is the 5 of clubs. You move the 9 of hearts onto the 10 of spades first. “Stop!” The 9 goes back, the 5 of clubs goes to its foundation, and your turn is over.' },
          'The same goes for a card put on the waste pile when it fitted on a foundation: before starting their own turn, your opponent can make you play it there.',
        ],
      },
      {
        title: 'Winning and Scoring',
        text: [
          'You win as soon as you have <b>no cards left</b> in your reserve, your hand and your waste pile. You score:',
          { table: [
            ['For winning', '30'],
            ['For each card in your opponent’s hand and waste pile', '1'],
            ['For each card in your opponent’s reserve', '2'],
          ], heads: ['', 'Points'] },
          'For example, your opponent still has 14 cards in hand and waste pile, and 5 in the reserve: 30 + 14 + 10 = 54 points.',
          { h: 'When nobody can go on' },
          'If neither player can play anything more from their reserve or their hand, the game ends there. Each player counts their own cards in the same way, 1 or 2 points each. The one with the <b>lower</b> count scores the difference, without the 30. With 10 against 18, that’s 8 points.',
          { h: 'The match' },
          'Sort the two decks and play again. The first to reach <b>300 points</b> wins the match. If you play a single game, the first to run out of cards has simply won.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        text: [
          'Every family has its own crapette. These are common, but they only count if you both agree first:',
          { ul: [
            '<b>Too late for “stop”:</b> agree until when a mistake can be called. A simple rule is until the next card is moved, or turned up.',
            '<b>A wrong “stop”:</b> agree whether calling it without reason costs anything.',
            '<b>Touching counts:</b> just touching a card you can’t move is a mistake.',
            '<b>A smaller reserve:</b> 11 or 12 cards instead of 13.',
            '<b>Who starts:</b> the higher reserve card, or the higher card in a cut. In a match, you may also take turns.',
            '<b>A playable waste pile:</b> the top card of your own waste pile can be moved like the others, and must go to a foundation if it fits.',
            '<b>Stricter moves:</b> you must also free a buried card when it could then go to a foundation, or load your opponent whenever you can, or play the top of your reserve to a house before any optional move.',
            '<b>Moving rows:</b> several cards in order can move from house to house together.',
            '<b>Hidden houses:</b> each house starts with a face-down card under the face-up one.',
          ] },
        ],
      },
    ],
  },
}
