// Checked against: the game maker Dujardin's leaflet (https://assets.jumboplay.com/1130300222_Manual.pdf), https://fr.wikipedia.org/wiki/Nain_jaune,
//   https://en.wikipedia.org/wiki/Nain_Jaune, https://salondesjeux.fr/nain_jaune.htm (the 1760 and 1792 rules),
//   https://www.catsatcards.com/Games/NainJaune.html, http://www.lecomptoirdesjeux.com/regle-nain-jaune.htm,
//   https://www.regles-de-jeux.com/regle-du-nain-jaune/, and the card maker Ducale's 200-game booklet (game 100: the stakes only)
// They differ on:
//   - direction: to the right (Dujardin, Comptoir des jeux, the 1792 deal: taken); to the left (both Wikipedias, catsatcards).
//   - paying the winner: the value of the cards left (1792, English Wikipedia, catsatcards, Comptoir, regles-de-jeux: taken); 1 counter per card
//     (Dujardin); either, to be agreed (French Wikipedia).
//   - holding back a card that fits: allowed (both Wikipedias: taken; French Wikipedia also lists it as a variant); not allowed (catsatcards).
//   - when nobody can go on: the last player to have played starts a new row with any card (most: taken); the same row goes on past the
//     missing card (Comptoir).
//   - a grand opera: the losers don't double the boxes, which are empty (French Wikipedia: taken); they do, and then the winner takes all
//     (catsatcards).
//   - forgetting to announce: the stake stays (most: taken); Dujardin doesn't ask for an announcement.
//   - dealing: one at a time (1792, French Wikipedia, catsatcards: taken); in threes (English Wikipedia).
//   - catsatcards swaps the suits of the king and queen; every other source has the king of hearts and the queen of spades.
//   - the end: when someone can't pay (Wikipedia, catsatcards, one option in Dujardin: taken); the last player left (Dujardin).
export default {
  game: 'Nain Jaune',
  cover: ['10d', 'Jc', '7d', 'Qs', 'Kh'],
  en: {
    title: 'Nain Jaune',
    subtitle: 'The Yellow Dwarf: a small seven of diamonds, a big pile of counters.',
    lead: 'Get rid of your cards by playing them in order, and sweep up the stakes on the way. Nain Jaune is a French family classic from the 18th century, and a cousin of the English game Pope Joan. The Yellow Dwarf is the 7 of diamonds.',
    players: '3 to 8',
    cards: '52 cards, a board and counters',
    goal: 'The most counters when the game ends',
    sections: [
      {
        title: 'Setting Up',
        text: [
          { h: 'The cards' },
          'Use a standard deck without the jokers. From lowest to highest: ace, 2, 3, 4, 5, 6, 7, 8, 9, 10, jack, queen, king. <b>Suits don’t matter</b>, except for the five cards on the board.',
          { h: 'The board' },
          'The board has five boxes, one for each of these cards. They are the <b>prize cards</b>.',
          { cards: ['10d', 'Jc', 'Qs', 'Kh', '7d!'], caption: 'The 10 of diamonds, the jack of clubs, the queen of spades, the king of hearts and, in the middle of the board, the Yellow Dwarf' },
          'No board? Five saucers will do, each with the name of its card. Or use the five cards themselves, from another deck.',
          { h: 'The counters' },
          'Give everyone the same number of counters. A good start is 120 each: five worth 10, ten worth 5, and twenty worth 1.',
          { h: 'The stakes' },
          'Before every deal, <b>each player</b> puts 15 counters on the board:',
          { table: [['1', '2', '3', '4', '5']], heads: ['10 of diamonds', 'Jack of clubs', 'Queen of spades', 'King of hearts', '7 of diamonds'] },
          'Counters left in a box from the last deal stay there, and the new stakes go on top.',
          { h: 'The deal' },
          'Choose the first dealer in any way you like. The dealer shuffles, the player on the left cuts, and the cards are dealt face down, one at a time, to the right.',
          { table: [
            ['3', '15', '7'],
            ['4', '12', '4'],
            ['5', '9', '7'],
            ['6', '8', '4'],
            ['7', '7', '3'],
            ['8', '6', '4'],
          ], heads: ['Players', 'Cards each', 'Cards left over'] },
          'The cards left over stay face down, and nobody looks at them. They are why a row sometimes gets stuck: the card that everyone is waiting for may be asleep in there.',
        ],
      },
      {
        title: 'Playing',
        text: [
          'Play goes <b>to the right</b>, counterclockwise. The player on the dealer’s right starts.',
          { ol: [
            'The first player puts down any card, face up, and says what it is: “five”.',
            'They go on with the next cards up, for as long as they can: “six, seven, eight”. Any suit will do. Only one card of each rank is played.',
            'When they stop, they name the missing card: <b>“no nine”</b>.',
            'The next player goes on from there if they have a 9, and plays as many cards as they can. If not, they say “no nine” too, and so on around the table.',
          ] },
          { cards: ['5c', '6h', '7d!', '8s', '|', '9h', '10c'], caption: 'The first player puts down 5, 6, 7 and 8, and takes the counters of the Yellow Dwarf on the way. Then: “no nine”. The next player continues with 9 and 10: “no jack”.' },
          'You don’t have to play a card that fits. You may stop, or let your turn go by, and keep it for later.',
          { h: 'A new row' },
          'A row ends in one of two ways:',
          { ul: [
            '<b>Someone plays a king.</b> Nothing comes after a king, so the same player starts a new row at once.',
            '<b>Nobody goes on.</b> When the turn comes back to the player who put down the last card, that player starts a new row.',
          ] },
          'A new row can start with any card. It doesn’t have to be an ace, or a high card.',
          { h: 'Taking a prize' },
          'When you play one of the five prize cards, say so: <b>“queen takes!”</b>, for example. Then take all the counters in its box. It must be the exact card. The queen of hearts takes nothing.',
          'If you forget to say it, the counters stay in the box for the next deal.',
          { h: 'The end of the deal' },
          'The deal ends as soon as someone plays their <b>last card</b>. That player wins the deal.',
        ],
      },
      {
        title: 'Paying Up',
        text: [
          { h: 'The winner is paid' },
          'Every other player adds up the cards left in their hand, and gives the winner that many counters.',
          { table: [
            ['Ace', '1'],
            ['2 to 10', 'Their number'],
            ['Jack, queen, king', '10'],
          ], heads: ['Card left in hand', 'Counters'] },
          { cards: ['Ah', '4s', '9c', 'Kd'], caption: '1 + 4 + 9 + 10 = 24 counters for the winner' },
          { h: 'Stuck with a prize card' },
          'If you still have one of the five prize cards in your hand, you must also <b>double what is in its box</b>. These counters go in the box, not to the winner. With two prize cards, you pay for both.',
          { box: 'An example', text: ['Four people play, so there are 12 counters on the queen of spades. At the end of the deal, Ana still has that queen. She gives 10 counters to the winner for the queen, and puts 12 in the box, which now has 24. For the next deal, everyone adds 3 as usual: the queen is worth 36.'] },
          'If a prize card was among the cards left over, its counters just stay in the box.',
          { h: 'The grand opera' },
          'If a player gets rid of <b>all their cards in one go</b>, on the very first turn of the deal, that’s a grand opera. They take everything on the board, and the others pay them for their cards as usual. The boxes are empty, so nobody has to double them.',
          { h: 'The next deal' },
          'The player on the dealer’s right becomes the dealer. Shuffle all 52 cards, and put down new stakes.',
        ],
      },
      {
        title: 'The End of the Game',
        text: [
          'The game ends when a player can’t put down their 15 counters, or can’t pay what they owe. They give what they have left. Then everyone counts, and the player with <b>the most counters</b> wins.',
          'You can also agree at the start on a number of deals, or on a time to stop. With a number that lets everyone deal equally often, nobody has an advantage.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        text: [
          'Most families learned this game from a grandparent, and no two grandparents agree. These are common, but they only count if everyone says yes first:',
          { ul: [
            '<b>One counter per card:</b> the losers pay 1 counter for each card left in hand, whatever its value. This is gentler, and good with children.',
            '<b>No holding back:</b> if you can play the next card, you must.',
            '<b>To the left:</b> deal and play clockwise, starting on the dealer’s left.',
            '<b>Jumping the gap:</b> when nobody has the next card, the last player doesn’t start a new row. The same row goes on with the card after the missing one.',
            '<b>A richer opera:</b> before the winner of a grand opera takes the board, players with a prize card in hand double its box.',
            '<b>To the last player:</b> anyone who can’t pay is out, and the others play on until one is left.',
            '<b>Not enough counters to pay everything:</b> agree on who is paid first, the winner or the box.',
            '<b>A tie at the end:</b> agree whether to share the win or play one more deal.',
          ] },
        ],
      },
    ],
  },
}
