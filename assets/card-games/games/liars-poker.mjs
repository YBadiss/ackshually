// The French "poker menteur" played with cards, as in Ducale's 200-game booklet (no. 120): one five-card hand goes round the table.
// Checked against: https://www.pagat.com/passing/pokment.html, https://www.denexa.com/blog/liars-poker, Ducale's booklet
//   (https://bk.jeux-ducale.fr/app/uploads/2022/07/Ducale-200-jeux-RDJ.pdf), https://www.pagat.com/poker/rules/ranking.html;
//   the dice game: https://fr.wikipedia.org/wiki/Poker_menteur; the banknote game: https://en.wikipedia.org/wiki/Liar%27s_poker
// They differ on:
//   - direction: to the left (pagat, Denexa), to the right (Ducale). We took left.
//   - the first player may change cards: no (pagat), up to 4 (Ducale). We took no.
//   - straights and flushes: played (pagat, Denexa), left out (Ducale). We took played.
//   - scoring: penalty points to an agreed number (pagat; Denexa: the fewest wins), or a stock of chips (Ducale). We took points. No
//     source fixes the number for cards: five is our example (the French dice game's number).
// No source says what happens when the stock runs out, or after "five aces" is accepted (nothing is higher, so it has to be doubted).
export default {
  game: "Liar's Poker",
  cover: ['Kh', 'Ks', '?', '*', '4d'],
  en: {
    title: 'Liar’s Poker',
    subtitle: 'One hand of cards, passed around the table, getting better and better. Supposedly.',
    lead: 'Look at the hand, announce something higher than the last player did, and pass it on with a straight face.',
    players: '2 to 8, best with 3 to 5',
    cards: '52 cards and 2 jokers',
    goal: 'Collect the fewest penalty points',
    sections: [
      {
        title: 'Setting Up',
        text: [
          'There is <b>only one hand</b> in this game: five cards that go from player to player. There is no betting.',
          { ol: [
            'Shuffle a standard deck with both jokers: 54 cards.',
            'Choose who starts, in any way you like. Deal five cards face down to <b>that player only</b>. The rest is the stock.',
            'Have paper ready to write down the penalty points. Agree on how many end the game: these rules use <b>five</b>.',
          ] },
          { h: 'The poker hands' },
          'From highest to lowest. Jokers are wild: a joker stands for any card you like.',
          { table: [
            ['Five of a kind', 'Five cards of the same rank, thanks to a joker', '9 9 9 9 and a joker'],
            ['Straight flush', 'Five cards in a row, in one suit', '5 6 7 8 9 of hearts'],
            ['Four of a kind', 'Four cards of the same rank', 'Q Q Q Q 3'],
            ['Full house', 'Three of one rank and two of another', '9 9 9 4 4'],
            ['Flush', 'Five cards of one suit', '2 5 9 J K of clubs'],
            ['Straight', 'Five cards in a row, in any suits', '6 7 8 9 10'],
            ['Three of a kind', 'Three cards of the same rank', '7 7 7 K 2'],
            ['Two pairs', 'Two cards of one rank and two of another', 'J J 6 6 A'],
            ['Pair', 'Two cards of the same rank', '10 10 8 5 2'],
            ['High card', 'None of these', 'A J 8 6 3'],
          ], heads: ['Hand', 'What it is', 'Example'] },
          'Cards rank from ace, the highest, down to 2. In a straight, the ace can also be low: A 2 3 4 5, the lowest straight. Suits are all equal.',
        ],
      },
      {
        title: 'Playing',
        text: [
          { h: 'The first player' },
          'The first player looks at the five cards, without showing them, and announces a poker hand. It can be true or not. They can’t change any cards.',
          { h: 'Believe it or not' },
          'The player on their left must decide, before seeing the cards:',
          { ul: [
            '<b>Accept:</b> say “OK” and take the hand.',
            '<b>Doubt:</b> say “Liar!” The round stops and the cards are checked (see “Liar!”).',
          ] },
          'Only the next player can doubt. Everyone else keeps quiet.',
          { h: 'If you accept' },
          { ol: [
            'Look at the five cards. Don’t say what you find.',
            'You may change <b>up to four</b> of them, or none. Say how many, put them aside face down, and take as many from the stock.',
            'Announce a hand that is <b>higher than the last announcement</b>, true or not. You have no choice: you can’t pass, and you can’t repeat what was said.',
            'The player on your left now accepts or doubts, and so on around the table.',
          ] },
          { box: 'You beat the words, not the cards', text: ['Your announcement must be higher than the last <b>announcement</b>. What is really in the hand doesn’t matter. You may also announce less than you hold. If the cards you name are really there, it isn’t a lie.'] },
        ],
      },
      {
        title: 'What Is Higher?',
        text: [
          'You can announce only the kind of hand, or add the ranks, or add the other cards too. An announcement is higher than the last one if:',
          { ul: [
            'it’s a <b>better kind of hand</b>: two pairs after any pair;',
            'it’s the same kind with <b>higher ranks</b>: a pair of 10s after a pair of 9s; or',
            'it’s the same hand, <b>described more exactly</b>: a pair of 9s after “a pair,” or a pair of 9s and a 6 after “a pair of 9s.”',
          ] },
          'So each of these beats the one before:',
          { ol: [
            '“A pair.”',
            '“A pair of 9s.”',
            '“A pair of 9s and a 4.”',
            '“A pair of 9s and a 6.”',
            '“A pair of 9s, a 6 and a 2.”',
            '“A pair of jacks.”',
            '“Two pairs.”',
            '“Three 5s.”',
          ] },
          'Compare the main cards first, then the others, from highest to lowest. Three 9s with an ace and a 2 beat three 9s with a king and a queen, because the ace beats the king.',
          'Nothing is higher than five aces. After that announcement, the next player can only doubt.',
        ],
      },
      {
        title: '“Liar!”',
        text: [
          'When someone doubts, only one question counts: does the hand <b>contain the cards that were announced</b>?',
          { table: [
            ['Yes', 'The announcer shows enough cards to prove it', 'The player who doubted'],
            ['No', 'The announcer admits it, and doesn’t have to show the hand', 'The player who lied'],
          ], heads: ['Are they there?', 'What happens', 'Who gets 1 penalty point'] },
          'The hand can be better than the announcement, but the cards named must be there:',
          { cards: ['Qh', 'Qs', 'Qd', '6c', '6h'], caption: 'The hand that is checked' },
          { table: [
            ['“A pair of 6s”', 'True: here they are'],
            ['“Two pairs, queens and 6s”', 'True: two of the queens and both 6s'],
            ['“A pair of jacks”', 'A lie, even though the hand is much better: there is no jack'],
          ], heads: ['The announcement', ''] },
          { cards: ['Kh', 'Ks', '*', '5c', '2d'], caption: '“Three kings” is true: the joker is the third one' },
          { h: 'The next round' },
          'Shuffle <b>all 54 cards</b> together. The player who just got the penalty point is dealt five new cards and starts the next round.',
          { h: 'The end of the game' },
          'The game ends as soon as someone has five penalty points. That player loses. The player with the fewest points wins, and players who are tied for the fewest share the win.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        newPage: true,
        text: [
          'These are common, but they only count if everyone agrees first:',
          { ul: [
            '<b>Chips:</b> everyone starts with the same number and loses one instead of taking a penalty point. With no chips left you are out, and the last player in wins.',
            '<b>No straights or flushes:</b> they can’t be announced, as in some French rules. That leaves pairs, two pairs, three, four and five of a kind, and full houses.',
            '<b>The first player may change cards too,</b> up to four, before the first announcement.',
            '<b>To the right:</b> the hand goes around the other way.',
            '<b>Another length:</b> the game ends at three points, or ten.',
          ] },
          'The usual rules don’t say what to do if the stock runs out in a long round. Agree on this first: for example, shuffle the cards put aside into a new stock.',
          { h: 'Other games with the same name' },
          'In America, Liar’s Poker is often a game played with the serial numbers on dollar bills: a different game, with other rules. In France, “poker menteur” is also played with five dice under a cup.',
        ],
      },
    ],
  },
}
