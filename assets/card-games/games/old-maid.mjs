// Checked against: https://www.pagat.com/passing/oldmaid.html, https://bicyclecards.com/how-to-play/old-maid,
//   https://en.wikipedia.org/wiki/Old_maid_(card_game)
// They differ on who goes first: the dealer offers their hand (pagat, Bicycle), or the player on the dealer's left does (Wikipedia, after
//   Arnold). We took the dealer. All three: the one whose turn it is offers their hand to the left, and the neighbor draws.
// Which queen is removed: any (pagat, Bicycle, Wikipedia). Penalty for a wrong pair: Bicycle only.
// Ducale's French "Pouilleux" removes the jack of clubs, and pairs must be the same color: last section.
export default {
  game: 'Old Maid',
  cover: ['5h', '5c', 'Qs', '9d', '9s'],
  en: {
    title: 'Old Maid',
    subtitle: 'Fifty cards find a partner. One queen does not.',
    lead: 'Make pairs, throw them away, and don’t be the one holding the last queen.',
    players: '2 or more, best with 3 to 6',
    cards: '52 cards, minus one queen',
    goal: 'Don’t be left with the odd queen',
    sections: [
      {
        title: 'Setting Up',
        text: [
          { ol: [
            'Take a standard deck without jokers and remove <b>one queen</b>, any one. That leaves 51 cards. Put the queen back in the box.',
            'Choose a dealer in any way you like. The dealer shuffles and deals out all the cards, one at a time, face down. Some players may get one card more than others. That’s fine.',
            'Everyone looks at their own cards, and keeps them hidden.',
          ] },
          'Three queens are left in the deck. Two of them will make a pair. The third is the <b>old maid</b>, and nobody knows which one it will be.',
          { h: 'The first pairs' },
          'Before play starts, everyone takes all the pairs out of their hand and puts them in the middle of the table. A pair is <b>two cards of the same rank</b>: two 5s, two kings. The colors and suits don’t matter.',
          { cards: ['5h', '5c', '|', 'Kd', 'Ks'], caption: 'Two pairs' },
          { ul: [
            'With three cards of the same rank, put down two and keep one.',
            'With four, put down all four: that’s two pairs.',
          ] },
        ],
      },
      {
        title: 'Playing',
        newPage: true,
        text: [
          'The dealer goes first, and play goes to the left.',
          { ol: [
            'On your turn, spread your cards like a fan and hold them out to the player on your left. They must see only the backs.',
            'That player <b>draws one card</b>, any one they like, without seeing it first.',
            'If it makes a pair with a card in their hand, they put the pair down. If not, they keep the card.',
            'Now it’s their turn: they hold out their cards to the next player on the left.',
          ] },
          { cards: ['?', '?', '?', '|', '8d!', '8s', 'Jh'], caption: 'You draw the 8 of diamonds: it pairs with your 8 of spades' },
          'You may shuffle your hand before you hold it out. Try not to smile when someone reaches for the queen.',
          { h: 'No cards left' },
          'A player with no cards left is <b>safe</b>. It can happen when your last card is drawn, or when you put down your last pair. You are out of the game, and you can’t lose. The next player on the left who still has cards takes your place.',
        ],
      },
      {
        title: 'The End',
        text: [
          'Go on until every pair is on the table. One card is left, a queen with no partner. The player who holds it is the old maid and <b>loses</b>. Everyone else wins.',
          { cards: ['Qs!'], caption: 'The old maid: here, the queen of spades' },
          { h: 'A wrong pair' },
          'If three cards are left at the end instead of one, someone put down two cards that weren’t a pair. If you can find out who it was, that player loses and is the old maid.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        text: [
          'These are common, but they only count if everyone agrees first:',
          { ul: [
            '<b>The player on the dealer’s left starts:</b> they hold out their cards first, instead of the dealer.',
            '<b>Same color:</b> a pair must be two red cards or two black cards.',
            '<b>A jack instead:</b> remove one jack instead of a queen, and the last jack loses. In France it’s the jack of clubs, with pairs of the same color, so the jack of spades is always the one to avoid.',
            '<b>Mystery card:</b> remove one card at random, without looking. Nobody knows which card has no partner.',
            '<b>A joker:</b> keep all four queens and add one joker. The joker is the old maid.',
            '<b>The last one wins:</b> the player with the odd card is the winner.',
          ] },
          'Some decks are made for this game, with pairs of pictures and a single old maid. The rules are the same.',
        ],
      },
    ],
  },
}
