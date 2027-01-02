// Checked against: https://www.pagat.com/beating/cheat.html, https://bicyclecards.com/how-to-play/i-doubt-it,
//   https://en.wikipedia.org/wiki/Cheat_(game); the same-rank game: https://www.pagat.com/beating/doubt.html
// They differ on: who starts (dealer's left: Bicycle; at random: pagat), and lying about the number of cards (a false announcement "in any
//   respect" loses: Bicycle; allowed by some: pagat, Wikipedia). We took Bicycle's for both. Two decks from five players up: Wikipedia;
//   one deck for 2 to 10: pagat. We took one deck.
// Until when you may call: until the next player has put down cards (Wikipedia). Two calls at once: no source for this game.
// Ducale's French "Menteur" is another game: everyone announces the same suit. It has its line in the last section.
export default {
  game: 'Cheat',
  cover: ['7h', '?', 'Js', '?', '2d'],
  en: {
    title: 'Cheat',
    subtitle: 'Also called BS, or I Doubt It. The one game where lying is in the rules.',
    lead: 'Put your cards down and say what they are. It doesn’t have to be true, until somebody asks to see.',
    players: '2 to 10, best with 3 or more',
    cards: '52 cards, no jokers',
    goal: 'Get rid of all your cards first',
    sections: [
      {
        title: 'Setting Up',
        text: [
          { ol: [
            'Choose a dealer in any way you like. The dealer shuffles a standard deck of 52 cards, without jokers.',
            'Deal out <b>all</b> the cards, face down. Some players may have one card more than others. That’s fine.',
            'Everyone looks at their own cards and keeps them hidden.',
          ] },
          'Only the rank of a card matters, not its suit. The player on the dealer’s left starts, and play goes to the left.',
        ],
      },
      {
        title: 'Playing',
        text: [
          { h: 'Your turn' },
          'On your turn you must put <b>one to four cards face down</b> on the pile in the middle, and say how many there are and what rank they are: “two 5s.”',
          'You don’t choose the rank. The first player must announce aces, the next player 2s, the next 3s, and so on up to 10s, jacks, queens and kings. Then it starts again with aces.',
          { h: 'What you may lie about' },
          { ul: [
            '<b>The rank:</b> the cards can be anything at all. If you don’t have the rank that you must announce, you have to lie: you can’t pass.',
            '<b>Not the number:</b> say how many cards you really put down. Anyone may ask you to count them, face down.',
          ] },
          { h: 'Calling a cheat' },
          'Any player who doesn’t believe you can call “Cheat!” It doesn’t have to be the next player. They can call until the next player has put cards down. After that it’s too late.',
          'Turn over <b>only the cards that were just played</b>, and look at them:',
          { table: [
            ['All of them are what you said', 'It was true: the player who called takes the whole pile'],
            ['One or more of them is something else', 'It was a lie: you take the whole pile, with the cards you just played'],
          ], heads: ['', ''] },
          { cards: ['7h', '7c', 'Js!'], caption: 'Announced as “three 7s”: the jack makes it a lie' },
          'Cards from earlier turns stay face down when they are picked up. Nobody else sees them.',
          'A false number is a lie too: if you said “two 7s” and there are three cards, you take the pile, even if all three are 7s.',
          { h: 'After a call' },
          'Play goes on as if nothing had happened. The player on the left of the one who was <b>accused</b> goes next, with the next rank. If Ann is caught announcing 7s, the player on Ann’s left must announce 8s.',
          'If nobody calls, the cards stay face down on the pile and the next player goes.',
        ],
      },
      {
        title: 'Winning',
        text: [
          'The first player to get rid of all their cards wins, but only once their last announcement is safe:',
          { ul: [
            'If nobody calls before the next player puts cards down, you win.',
            'If someone calls and you told the truth, you win.',
            'If someone calls and you lied, you take the pile and the game goes on.',
          ] },
          'So when someone plays their last card, call it. If nobody does, they have won anyway.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        text: [
          'Cheat changes from one family to the next. These are common, but they only count if everyone agrees first:',
          { ul: [
            '<b>Two decks:</b> with five players or more, shuffle two decks together. You may then put down up to eight cards.',
            '<b>Up or down:</b> you may announce the rank just above or just below the last one. Some also allow the same rank again.',
            '<b>Downward:</b> the order goes ace, king, queen, and so on.',
            '<b>Hiding cards:</b> you may also lie about the number of cards, and put down four while saying three. If someone calls, it’s a lie.',
            '<b>Passing:</b> you may pass instead of lying.',
            '<b>One card only:</b> each player puts down a single card each turn.',
            '<b>One rank for everybody:</b> the first player chooses a rank, and everyone must announce the same one, or pass, until someone calls.',
            '<b>Suits:</b> the first card is played face up. Everyone after that plays one card face down and claims it’s the same suit.',
          ] },
          'If two players call at the same moment, the usual rules don’t say who counts. It matters, because one of them may have to take the pile. Agree on this first: for example, the one sitting nearest to the accused player’s left.',
        ],
      },
    ],
  },
}
