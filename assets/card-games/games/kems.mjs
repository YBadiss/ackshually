// Checked against: https://www.pagat.com/commerce/kemps.html, https://en.wikipedia.org/wiki/Kemps_(card_game),
//   https://bicyclecards.com/how-to-play/kemps, https://fr.wikipedia.org/wiki/Kem%27s, and Ducale's French sheet
// They differ on:
//   - scoring: letters of K-E-M-P-S against the losing side (pagat, Wikipedia), or points for the winning side (Bicycle to 4, the French
//     sources). We took the letters, the English-language way.
//   - exchanging: put down, then take (Bicycle, Ducale, fr.wikipedia), or take, then put down (pagat). We took the first.
//     Several cards at once: yes (pagat, both Wikipedias); one at a time: Bicycle.
//   - dealt three or four of a kind: Ducale deals again, fr.wikipedia changes those cards, the others say nothing. Last section.
//   - both partners with four of a kind: 2 points (Ducale), 3 (fr.wikipedia), nothing special (pagat). Last section.
// Two calls at the same moment, and more than four players for "Stop Kemps" (naming the team): not in the sources as such.
export default {
  game: 'Kems',
  cover: ['8h', '8s', '8d', '8c'],
  en: {
    title: 'Kems',
    subtitle: 'Also called Kemps or Canes. You have four 8s. Now scratch your ear, naturally.',
    lead: 'Collect four cards of the same rank, tell your partner with a secret signal, and hope that nobody else is watching.',
    players: '4 in teams of two, or 6 or 8',
    cards: '52 cards, no jokers',
    goal: 'Don’t spell K-E-M-P-S first',
    sections: [
      {
        title: 'Setting Up',
        text: [
          { h: 'Teams and signals' },
          'Play in teams of two. Partners sit across from each other, with opponents between them.',
          'Before the first deal, each team goes away and agrees on a <b>secret signal</b> that means “I have four of a kind.”',
          { ul: [
            'The signal must be something that everybody at the table could see: a wink, a hand on the table, a way of holding your cards. No words or sounds, and no kicks under the table.',
            'You may have several signals, but they can all mean only one thing: “I have four of a kind.” A signal for anything else, such as “I need a king,” is cheating, and that team loses the game.',
            'You may make false signals to confuse your opponents.',
            'After any deal, a team may go away again and change its signal.',
          ] },
          { h: 'The deal' },
          { ol: [
            'Choose a dealer in any way you like. The same player deals for the whole game.',
            'The dealer shuffles and gives everyone 4 cards, face down. The rest is the stock.',
            'When everyone has looked at their cards, the dealer turns up 4 cards in a row in the middle of the table.',
          ] },
        ],
      },
      {
        title: 'Playing',
        text: [
          { h: 'Swapping cards' },
          'As soon as the fourth card is face up, everyone plays <b>at the same time</b>. There are no turns.',
          { ul: [
            'To swap, put a card from your hand face up in the middle, then take another one from there. You may swap several cards at once, as long as you put down as many as you take.',
            'Put down first, then take. You may never hold more than 4 cards.',
            'If two players want the same card, the first to touch it gets it.',
            'Swap as often as you like, or not at all.',
          ] },
          { cards: ['8h', '8s', '8d', 'Kc', '|', '8c!'], caption: 'Put down the king, take the 8 of clubs, and give your signal' },
          { h: 'Four new cards' },
          'When nobody wants any of the cards in the middle, the dealer puts all four aside, face down. They are out of this deal. Then the dealer turns up 4 new cards from the stock, and everyone can swap again.',
          'If the stock is empty and nobody wants the last four cards, the deal is over and nobody gets a letter. Shuffle everything and deal again.',
        ],
      },
      {
        title: 'Calling',
        text: [
          'When you have four of a kind, four cards of the same rank, give your signal. You can’t call it yourself: <b>your partner must call</b>.',
          'Anyone may call at any time during the swapping. The first call ends the deal, and the cards are shown:',
          { table: [
            ['“Kemps!”', 'My partner has four of a kind', 'The other team gets a letter', 'The caller’s team gets a letter'],
            ['“Stop Kemps!”', 'An opponent has four of a kind', 'That opponent’s team gets a letter', 'The caller’s team gets a letter'],
          ], heads: ['The call', 'What it means', 'If it’s right', 'If it’s wrong'] },
          { ul: [
            'After “Kemps!” only the caller’s partner shows their cards.',
            'After “Stop Kemps!” the opponents show their cards. One player with four of a kind is enough.',
            'What counts is the cards, not the signal. If you call “Kemps!” by pure luck, and your partner has four of a kind, it’s good.',
          ] },
          'With more than two teams, a correct “Kemps!” gives a letter to every other team. For “Stop Kemps!” point at the team you mean. Only that team shows its cards.',
          { h: 'Losing the game' },
          'Letters are bad. A team’s first letter is K, then E, M, P and S. The first team with all five letters, K-E-M-P-S, <b>loses the game</b>. Between two teams, the other one wins.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        newPage: true,
        text: [
          'These are common, but they only count if everyone agrees first:',
          { ul: [
            '<b>Points instead of letters:</b> a correct call gives your team 1 point, and the first team to an agreed number, often 4, wins. A wrong “Kemps!” costs you a point, or gives one to your opponents.',
            '<b>Double Kemps:</b> if you and your partner both have four of a kind, you may call “Double Kemps!” for 2 points, or two letters. Some count 3.',
            '<b>A lucky deal:</b> if anyone is dealt three or four cards of the same rank, shuffle and deal again.',
            '<b>“Go!”:</b> nobody may touch the cards in the middle until the dealer says so.',
            '<b>One card at a time:</b> you can’t swap two or more cards at once.',
            '<b>Words allowed:</b> a signal can also be something you say.',
            '<b>No false signals.</b>',
            '<b>Two decks:</b> with more than eight players, shuffle two decks together. Any four cards of the same rank will do.',
          ] },
          'If “Kemps!” and “Stop Kemps!” come at the same moment, only the first one counts. The usual rules don’t say what to do if nobody can tell which it was. Agree on this first: the simplest is to deal again, with no letter.',
        ],
      },
    ],
  },
}
