// Checked against: https://www.pagat.com/war/war.html, https://bicyclecards.com/how-to-play/war,
//   https://en.wikipedia.org/wiki/War_(card_game)
// They agree on the game, with one card face down in a war. Three face down is a variation (pagat, Wikipedia): last section.
// Running out of cards in a war: most rules say nothing. Pagat gives two ways: that player loses, or their last card serves for the
//   whole war. We took the first, as pagat lists it first. With three or four, a player who runs out is out (pagat, Wikipedia).
// No source says in which order won cards go under the pile (Wikipedia notes that it can matter): last section.
export default {
  game: 'War',
  cover: ['Ah', '9s', 'Kd', '9c', '2h'],
  en: {
    title: 'War',
    subtitle: 'No choices, no strategy, and still somebody gets upset.',
    lead: 'Turn up a card each. The higher card takes both. Two cards of the same rank? That’s war.',
    players: '2, or 3 or 4',
    cards: '52 cards, no jokers',
    goal: 'Win every card in the deck',
    sections: [
      {
        title: 'Setting Up',
        text: [
          'Use a standard deck of 52 cards, without jokers. From highest to lowest, the cards rank: ace, king, queen, jack, 10, 9, 8, 7, 6, 5, 4, 3, 2. The ace is always the highest. Suits don’t matter.',
          { ol: [
            'Either player shuffles and deals out the whole deck face down, one card at a time: 26 cards each.',
            'Each player puts their cards in a pile, face down, without looking at them.',
          ] },
        ],
      },
      {
        title: 'Playing',
        text: [
          { h: 'A battle' },
          'Both players turn up the top card of their pile at the same time. The higher card wins. Its owner takes both cards and puts them face down <b>at the bottom of their own pile</b>.',
          { cards: ['Jh!', '8c'], caption: 'The jack beats the 8 and takes both cards' },
          { h: 'War' },
          'If the two cards have the same rank, it’s war:',
          { ol: [
            'The two tied cards stay on the table.',
            'Each player puts their next card <b>face down</b>, without looking at it.',
            'Each player turns the card after that <b>face up</b>.',
            'The higher of the two new face-up cards wins everything on the table.',
          ] },
          { cards: ['7s', '?', 'Kd!', '|', '7h', '?', '9c'], caption: 'Two 7s: war. The king beats the 9 and wins all six cards' },
          'If the new face-up cards are tied too, the war goes on: one more card face down and one more face up each. Repeat until one card is higher. A war with two ties is worth ten cards.',
          'Only the last face-up cards decide. The face-down cards never count, even if one of them is an ace.',
        ],
      },
      {
        title: 'Winning',
        text: [
          'The player who has all 52 cards wins. It can take a long time.',
          { h: 'Running out of cards in a war' },
          'A player who doesn’t have enough cards to finish a war <b>loses the game</b>. Each step of a war takes two cards: one face down and one face up.',
          'For example, two 7s are tied and you have one card left. You can put it face down, but you have nothing to turn up. You lose, whatever that card was.',
          'If neither player can finish the war, the one who runs out first loses. If both run out at the same moment, the game is a draw.',
          { h: 'With three or four players' },
          { ul: [
            'Deal everyone the same number of cards: 17 each for three players, with one card left out of the game, or 13 each for four.',
            'Everyone turns up a card at the same time. The highest card takes them all.',
            'If two or more players tie for the <b>highest</b> card, there is a war, and <b>everyone</b> is in it, not only the tied players. Each player puts one card face down and one face up, and the highest new card wins everything. A tie between lower cards means nothing.',
            'A player who has no cards left is out. The last player with cards wins.',
          ] },
          { cards: ['Qh!', 'Qc!', '5d'], caption: 'Two queens tie for the highest card: all three players go to war' },
        ],
      },
      {
        title: 'Settle It Before You Deal',
        text: [
          'These are common, but they only count if everyone agrees first:',
          { ul: [
            '<b>Three cards face down:</b> in a war, each player puts three cards face down instead of one, then turns one up. The winner takes ten cards. Agree on what happens to a player with fewer than four left.',
            '<b>Last card stands:</b> a player who runs out during a war doesn’t lose. Their last card is turned face up and counts for the rest of that war.',
            '<b>Jokers:</b> add two jokers, which beat everything, even aces.',
            '<b>A shorter game:</b> stop after an agreed time. The player with the most cards wins.',
          ] },
          'Two things that the usual rules don’t say, so agree on them first: the order in which you put won cards under your pile, and, with three or four players, what happens to someone who runs out in the middle of a war.',
        ],
      },
    ],
  },
}
