// Checked against: https://www.pagat.com/climbing/president.html, https://bicyclecards.com/rules/presidents (the same rules as pagat, shorter),
// https://catsatcards.com/Games/President.html, https://officialgamerules.org/game-rules/president/, https://en.wikipedia.org/wiki/President_(card_game)
// They differ on: the exchange (two cards and one: catsatcards, officialgamerules, a variant in pagat; one card, president and scum only: pagat's basic
// game, Wikipedia), the first lead (dealer's left: pagat, Bicycle, Wikipedia; the 3 of clubs: the two others), equal cards (don't beat: pagat, Bicycle,
// catsatcards; do: officialgamerules), a single 2 (beats only single cards: pagat, catsatcards; everything: officialgamerules), and who deals (the
// scum: pagat; the president: catsatcards, Wikipedia). Points: 2, 1 and nothing, to 11 (pagat; catsatcards also takes points off). No source settles a
// tie at 11: in the last section. English only.
export default {
  game: 'President',
  cover: ['3c', '9d', 'Ks', 'Ah', '2s'],
  en: {
    title: 'President',
    subtitle: 'For four to seven players. Power goes to whoever runs out of cards first.',
    lead: 'Get rid of your cards and rise to the top. Keep them too long and you’ll spend the next deal at the bottom, handing your best cards to the president.',
    players: '4 to 7, each for themselves',
    cards: '52 cards, no jokers',
    goal: '11 points, over several deals',
    sections: [
      {
        title: 'Setting Up',
        text: [
          'Play and deal go to the left (clockwise).',
          { h: 'The cards' },
          '<b>The 2 is the highest card, and the 3 is the lowest.</b> From highest to lowest: 2, ace, king, queen, jack, 10, 9, 8, 7, 6, 5, 4, 3. Suits don’t matter.',
          { cards: ['2c', 'Ah', 'Ks', '|', '5d', '4c', '3h'], caption: 'The three highest ranks, and the three lowest' },
          { h: 'The first deal' },
          { ol: [
            'Choose the first dealer in any way you like. The dealer shuffles.',
            'The dealer gives out the whole deck, one card at a time, face down, starting on the left. Some players may have one card more than others.',
          ] },
          'In the first deal, everyone is equal and no cards are exchanged. The player on the dealer’s left starts.',
        ],
      },
      {
        title: 'Playing',
        text: [
          'The player who leads puts down, face up, <b>one card or several cards of the same rank</b>: one, two, three or four.',
          'Then, in turn, each player either beats the last cards played, or passes. To beat them, you must play:',
          { ul: [
            '<b>the same number of cards,</b> all of the same rank; and',
            'of a <b>higher rank</b>. An equal rank is not enough.',
          ] },
          { cards: ['6h', '6c', '|', '9d!', '9s!'], caption: 'Two 6s are beaten by two 9s, but not by one king or three 7s' },
          'You may split a set. If you have three 7s, you can play two of them on a pair of 6s and keep the third.',
          { box: 'A 2 is only a card', text: ['A single 2 beats any other single card. It doesn’t beat a pair: for that you need a higher pair. Two 2s beat two aces, and three 2s beat three aces.'] },
          { h: 'Passing' },
          'You may always pass, even if you could play. Passing doesn’t put you out: when your turn comes around again, you can play.',
          { h: 'Starting again' },
          'Play goes around the table, as many times as it takes, until everyone else has passed. Put the cards played aside, face down. They are out of the game. The player whose cards were not beaten leads again, with anything they like.',
          { table: [
            ['Ana', 'Leads two 5s', 'Passes'],
            ['Ben', 'Passes', 'Plays two kings'],
            ['Chloe', 'Plays two 8s', 'Passes'],
            ['Dev', 'Plays two 10s', 'Passes'],
          ], heads: ['Player', 'First time around', 'Second time around'] },
          'After Dev’s second turn, Ana passes again. Nobody has beaten Ben’s kings, so Ben leads.',
          { h: 'When you run out of cards' },
          'You are out of the deal, and the others go on without you. If nobody beats your last cards, the next player on your left who still has cards leads.',
          'The deal ends when only one player has cards left.',
        ],
      },
      {
        title: 'Who Is Who',
        text: [
          'The order in which you run out of cards gives you your rank for the next deal.',
          { table: [
            ['First to run out', 'President', '2'],
            ['Second', 'Vice president', '1'],
            ['In between', 'Citizens', '0'],
            ['Next to last', 'Vice scum', '0'],
            ['Last, with cards left', 'Scum', '0'],
          ], heads: ['You finish', 'You are', 'Points'] },
          'With four players, there are no citizens. Ranks last for one deal: you win them or lose them again each time.',
          { h: 'The next deal' },
          { ol: [
            'Change seats. The president chooses a seat. The vice president sits on the president’s left, and so on, down to the scum, who ends up on the president’s right.',
            'The scum gathers the cards, shuffles and deals. The first card goes to the president.',
            'Exchange cards, as below.',
            'The president leads, with anything they like.',
          ] },
          { h: 'The exchange' },
          { ul: [
            'The scum gives the president their <b>two highest cards</b>. The president gives back any two cards they don’t want.',
            'The vice scum gives the vice president their <b>highest card</b>. The vice president gives back any one card they don’t want.',
            'Citizens exchange nothing.',
          ] },
          'The cards go face down. The scum and the vice scum choose from the hand they were dealt, before they look at what they are given. They must give their highest cards: 2s first, then aces, then kings. The president and the vice president may give any card at all.',
          { cards: ['2h!', 'Ad!', 'Jc', '8s', '8d', '4h'], caption: 'The scum’s highest cards: the 2 and the ace go to the president' },
          { h: 'Winning' },
          'After each deal, the president scores 2 points and the vice president 1. The first to have <b>11 points</b> wins the game.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        newPage: true,
        text: [
          'President changes from one table to the next, name included: many people call it Scum, or something ruder. These ways are common, but they only count if everyone agrees first:',
          { ul: [
            '<b>One card for the president:</b> the scum gives one card and gets one back. Nobody else exchanges anything.',
            '<b>The 3 of clubs starts:</b> in the first deal, whoever has it leads, and must play it.',
            '<b>Passing for good:</b> if you pass, you can’t play again until someone leads anew.',
            '<b>You must play if you can:</b> passing is only allowed when you can’t beat the last cards.',
            '<b>Equal cards count:</b> a pair of 7s can be played on a pair of 7s. Decide whether the next player is then skipped.',
            '<b>A single 2 beats everything,</b> pairs and sets included, and the player who played it leads again.',
            '<b>Four of a kind turns the order around:</b> lower cards beat higher ones until the end of the deal, or until someone else plays four of a kind.',
            '<b>Jokers</b> are added, above the 2s.',
            '<b>Ace high:</b> the 2 is the lowest card and the ace the highest.',
            '<b>Points lost:</b> the scum loses 2 points and the vice scum loses 1.',
            '<b>No points at all:</b> you play for the rank, until you’ve had enough.',
            '<b>Everyone stays put:</b> nobody changes seats, and the president still leads.',
          ] },
          'One more thing to agree on, because the usual rules don’t say: what to do if two players have 11 points or more after the same deal. You could let the higher score win, and play another deal if they are equal.',
        ],
      },
    ],
  },
}
