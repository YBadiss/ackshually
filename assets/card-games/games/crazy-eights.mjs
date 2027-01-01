// Checked against: https://www.pagat.com/eights/crazy8s.html, https://bicyclecards.com/how-to-play/crazy-eights, https://en.wikipedia.org/wiki/Crazy_Eights
// They differ on: drawing (until you can play: Bicycle, Wikipedia; one card, then the turn passes: pagat), cards each with two players (7: pagat,
// Wikipedia; 5: Bicycle), an empty stock (shuffle the discards: pagat, Wikipedia; pass: Bicycle), an 8 as the first card (bury it: Bicycle; the dealer
// names a suit: pagat), saying "last card" (only pagat), and special cards (2, queen, ace: usual in pagat, a variant in Wikipedia, none in Bicycle).
// The score (50 points for each player) and the blocked deal: Wikipedia, after Parlett. English only.
export default {
  game: 'Crazy Eights',
  cover: ['8c', '8d', '8s', '8h', 'Qh'],
  en: {
    title: 'Crazy Eights',
    subtitle: 'For two to seven players, and four cards that do as they please.',
    lead: 'Match the suit or the rank, and get rid of your cards before the others do. Stuck? Draw. Holding an 8? You’re never stuck.',
    players: '2 to 7, each for themselves',
    cards: '52 cards, no jokers (two decks for 6 or 7)',
    goal: '50 points for each player in the game',
    sections: [
      {
        title: 'Setting Up',
        text: [
          'Play and deal go to the left (clockwise). With six or seven players, shuffle two decks together.',
          { ol: [
            'Choose the first dealer in any way you like. The dealer shuffles.',
            'The dealer gives out the cards one at a time, face down, starting on the left: <b>7 cards each with two players, 5 cards each with three or more</b>.',
            'The rest goes face down in the middle: that is the <b>stock</b>.',
            'The dealer turns over the top card of the stock and puts it beside it. It starts the <b>discard pile</b>.',
          ] },
          'If that first card is an 8, put it back in the middle of the stock and turn over another one.',
          'After each deal, the player on the dealer’s left becomes the dealer.',
        ],
      },
      {
        title: 'Playing',
        text: [
          'The player on the dealer’s left starts. On your turn, play <b>one card</b>, face up, on the discard pile. It must match the top card in one of two ways:',
          { ul: [
            '<b>the same suit;</b> or',
            '<b>the same rank:</b> a queen on a queen, a 5 on a 5.',
          ] },
          { cards: ['Qh', '|', '4h!', 'Qs!', '8c!', '|', '9d'], caption: 'On the queen of hearts, you can play the 4, the other queen or the 8, but not the 9 of diamonds' },
          { h: 'The 8s' },
          'An 8 can be played on <b>any card</b>, whatever its suit, as long as it’s your turn. When you play it, name a suit: hearts, diamonds, spades or clubs. It can be any of the four. You can’t name a rank.',
          'The next player must play a card of <b>the suit you named</b>, or another 8. The suit printed on your 8 no longer matters.',
          { box: 'An example', text: ['You play the 8 of clubs and say “diamonds”. The next player can play any diamond, or an 8. They can’t play another club.'] },
          { h: 'If you can’t play' },
          'Draw cards from the stock, one at a time, until you can play one. Then play it.',
          'You may also draw when you have a card that fits, if you would rather keep it. Your turn ends when you play a card.',
          { h: 'When the stock runs out' },
          'Leave the top card of the discard pile where it is. Shuffle the others and turn them face down: they are the new stock. If an 8 is on top, the suit that was named still counts.',
          'If there is nothing to shuffle either, a player who can’t play passes.',
        ],
      },
      {
        title: 'The End of a Deal',
        text: [
          'The first player with no cards left wins the deal, and play stops at once. Your last card can be an 8.',
          { h: 'Scoring' },
          'The other players count the cards left in their hands. <b>The winner scores the total.</b>',
          { table: [['8', '50'], ['King, queen, jack', '10'], ['Ace', '1'], ['Any other card', 'Its number']], heads: ['Card left in hand', 'Points'] },
          { cards: ['8s', 'Kd', '5c', '|', 'Ah', '9h', 'Js'], caption: '50 + 10 + 5 = 65, and 1 + 9 + 10 = 20: the winner scores 85' },
          { h: 'If nobody can play' },
          'When the stock is empty, there is nothing to shuffle and everyone has passed, the deal is blocked. Everyone counts their hand. The player with the lowest count scores the <b>difference</b> between their hand and each of the others. With hands of 7, 20 and 31, the player with 7 scores 13 + 24 = 37.',
          { h: 'Winning' },
          'The first player to reach the winning score wins the game. It is 50 points for each player:',
          { table: [['100', '150', '200', '250', '300', '350']], heads: ['2 players', '3', '4', '5', '6', '7'] },
          'In a hurry? Play a single deal. The first player with no cards left wins.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        text: [
          'Few games have more house rules. These are common, but they only count if everyone agrees first.',
          { h: 'Cards with powers' },
          { ul: [
            '<b>A queen skips</b> the next player. With two players, you play again.',
            '<b>An ace turns play around:</b> it goes to the right, until the next ace. With two players, it changes nothing.',
            '<b>A 2 makes the next player draw two cards</b> and miss their turn, unless they play a 2 as well. Then the player after them draws four, and so on. An 8 doesn’t protect you.',
          ] },
          'If someone finishes with one of these cards, its power is ignored.',
          { h: 'Drawing' },
          { ul: [
            '<b>One card only:</b> you draw one card and your turn is over. Or you may play that card at once, if it fits.',
            '<b>Up to three:</b> you draw three cards at most. If you still can’t play, your turn is over.',
            '<b>Only when stuck:</b> you can’t draw if you have a card that fits.',
            '<b>No new stock:</b> when the stock runs out, it isn’t rebuilt. Players who can’t play pass.',
          ] },
          { h: 'And also' },
          { ul: [
            '<b>“Last card!”</b> You must say it when you have one card left. If you forget, and the next player has started their turn, you draw two cards.',
            '<b>An 8 as the first card:</b> the dealer looks at their hand and names a suit.',
            '<b>Several at once:</b> you can play all your cards of the same rank together, if the first one fits.',
            '<b>Counting down:</b> each player scores the cards left in their own hand, as penalties, and the lowest score wins.',
          ] },
          'One more thing to agree on, because the usual rules don’t say: who scores when a deal is blocked and the lowest hands are equal.',
        ],
      },
    ],
  },
}
