// Checked against: https://www.pagat.com/poker/variants/omaha.html, https://www.pagat.com/poker/rules/betting.html,
//   https://www.pagat.com/poker/rules/ranking.html, Robert's Rules of Poker, version 11 (https://www.pagat.com/docs/RobsPkrRules11.pdf,
//   sections 3 to 7 and 14), https://en.wikipedia.org/wiki/Omaha_hold_%27em, Ducale's French sheet
// They agree on nearly everything. Differences:
//   - the biggest first raise before the flop: strict, 3.5 times the big blind (Robert's for tournaments; pagat's formula), or 4 times, the
//     small blind counted as a big one (Robert's for money games). We took the strict one.
//   - who shows first when everyone checked last: the first active player to the left of the dealer (both).
//   - chips pushed in several moves: a call only (pagat; tournaments), allowed after saying "raise" (Robert's, money games). We took pagat's.
// Every pot-sized raise below was worked out both ways: count the pot after the call, and three times the bet plus the rest.
export default {
  game: 'Poker: Omaha',
  cover: ['Ah', 'As', 'Kh', 'Ks'],
  en: {
    title: 'Omaha',
    subtitle: 'Four cards of your own, and a strict rule about using two of them.',
    lead: 'You have four cards, and five more are shared by everyone. Make the best poker hand with two of yours and three of theirs.',
    players: '2 to 10',
    cards: '52 cards, and chips to bet',
    goal: 'Win the chips in the pot',
    sections: [
      {
        title: 'Setting Up',
        text: [
          'These are the rules of <b>pot-limit Omaha</b>, or PLO, the most popular kind: the most you can bet is what is in the pot. You don’t need to know any other poker game.',
          { h: 'The aim' },
          'Players bet chips into a <b>pot</b> in the middle. You win it in one of two ways: everyone else gives up, or you have the best hand at the end.',
          { h: 'Chips and seats' },
          { ul: [
            'Everyone starts with chips. Between deals you may buy more, but never during one: you can only bet what was in front of you when the cards were dealt.',
            'A marker called the <b>button</b> shows who the dealer is. Draw cards for the first one: the highest card gets it. After every deal the button moves one seat to the left.',
          ] },
          { h: 'The blinds' },
          'Before any cards are dealt, two players must bet, so there is always something to win. The player on the dealer’s left puts in the <b>small blind</b>. The next player puts in the <b>big blind</b>, twice as much. The big blind is also the smallest bet allowed. In our examples the blinds are 5 and 10.',
          '<b>With only two players,</b> the dealer puts in the small blind and the other player the big blind.',
        ],
      },
      {
        title: 'Hand Rankings',
        text: [
          'A poker hand is always five cards. Any hand in this table beats all the ones below it.',
          { table: [
            ['Straight flush', 'Five cards in a row, in one suit. From ace to 10 it’s a royal flush, the best of all.', '9 8 7 6 5 of clubs'],
            ['Four of a kind', 'Four cards of the same rank', 'Q Q Q Q 7'],
            ['Full house', 'Three of one rank and two of another', '9 9 9 4 4'],
            ['Flush', 'Five cards of one suit', 'K J 9 3 2 of hearts'],
            ['Straight', 'Five cards in a row, not all in one suit', '10 9 8 7 6'],
            ['Three of a kind', 'Three cards of the same rank', '5 5 5 K 2'],
            ['Two pairs', 'Two of one rank and two of another', 'J J 4 4 A'],
            ['Pair', 'Two cards of the same rank', '8 8 K 10 3'],
            ['High card', 'None of these', 'A J 9 5 3'],
          ], heads: ['Hand', 'What it is', 'Example'] },
          'The ace is the highest card. In a straight it can also be low: 5 4 3 2 A is the lowest straight. It can’t be in the middle, so 2 A K Q J isn’t a straight.',
          { h: 'The same kind of hand' },
          { ul: [
            '<b>Full house:</b> compare the three cards first, then the two. 9 9 9 4 4 beats 8 8 8 A A.',
            '<b>Four, three or two of a kind:</b> compare those cards first, then the others, from highest to lowest.',
            '<b>Two pairs:</b> the higher pair first, then the lower pair, then the fifth card.',
            '<b>Flush, or high card:</b> the highest card first, then the next, and so on.',
            '<b>Straight, or straight flush:</b> the highest card of the row.',
          ] },
          'Suits are all equal. If all five cards have the same ranks, it’s a tie, and the pot is shared. A sixth card never counts.',
        ],
      },
      {
        title: 'Two From Your Hand, Three From the Board',
        text: [
          'You are dealt four cards, which only you can see. Five shared cards, the <b>board</b>, come face up on the table. Your hand must use <b>exactly two of your own cards and exactly three from the board</b>. Not one and four, and not three and two. This is the rule people forget.',
          { h: 'One heart isn’t enough' },
          { cards: ['Ah!', 'Qs!', 'Qd!', '5c!', '|', 'Kh', '10h', '7h', '3h', '2c'], caption: 'Left, your cards. Right, the board' },
          'Four hearts on the board and the ace of hearts in your hand, but <b>no flush</b>: you would need two hearts of your own. Your best hand is a pair of queens, with the king, 10 and 7 from the board.',
          { h: 'Three kings are only two' },
          { cards: ['Kh!', 'Kd!', 'Kc!', '5s!', '|', 'Jd', '9c', '6s', '3h', '2d'], caption: 'A pair of kings, not three of a kind' },
          'You can use only two of your kings, and there is none on the board. Your hand is a pair of kings with the jack, 9 and 6.',
        ],
      },
      {
        title: 'Playing a Hand',
        text: [
          'Deal the cards one at a time, face down, starting on the dealer’s left, until everyone has four. There are then four rounds of betting, with the shared cards coming out in between.',
          { table: [
            ['1. Before the flop', 'Four cards each', 'The player to the left of the big blind'],
            ['2. The flop', 'Three cards face up on the board', 'The first player still in, to the dealer’s left'],
            ['3. The turn', 'A fourth card on the board', 'The first player still in, to the dealer’s left'],
            ['4. The river', 'A fifth and last card', 'The first player still in, to the dealer’s left'],
          ], heads: ['Betting round', 'Cards', 'Who acts first'] },
          'Before the flop, the turn and the river, the dealer puts the top card of the deck aside, face down. This is called <b>burning</b> a card.',
          '<b>With only two players,</b> the dealer acts first before the flop, and last in the other three rounds.',
          { h: 'Your turn' },
          'Turns go to the left. When nobody has bet in this round, you can:',
          { ul: ['<b>Check:</b> stay in without betting.', '<b>Bet:</b> put chips in. The others must now match them.'] },
          'When somebody has bet, you can:',
          { ul: [
            '<b>Fold:</b> put your cards away face down. You are out of this hand, and you lose what you already bet.',
            '<b>Call:</b> put in enough to match the highest bet.',
            '<b>Raise:</b> match the highest bet and add more. The others must now match that.',
          ] },
          'The blinds count as bets. So before the flop nobody can check, except the big blind when nobody has raised. The big blind acts last in that round and <b>may also raise</b>.',
          { h: 'The end of a round' },
          'The round is over when everyone still in has had a turn, and has either put in the same amount or has no chips left. If a player bets or raises and everyone else folds, that player wins the pot at once, without showing any cards.',
        ],
      },
      {
        title: 'How Much Can You Bet?',
        text: [
          { h: 'The smallest' },
          'A bet must be at least the big blind. A raise must add <b>at least as much as the last bet or raise</b> in the same round. After a bet of 40, you must raise to 80 or more. If someone raises from 40 to 100, they added 60, so the next raise must be to 160 or more.',
          { h: 'The largest: the pot' },
          'If nobody has bet in this round, the most you can bet is what is in the pot. For a raise, it takes three steps:',
          { ol: [
            'Put in what you need to <b>call</b>.',
            '<b>Count the whole pot,</b> with all the bets in this round and your call.',
            'You may raise by <b>that much more</b>.',
          ] },
          { box: 'For example', text: [
            'There are 60 chips in the pot. Ann bets 40. Ben wants to raise as much as possible.',
            'Ben calls 40. The pot is now 60 + 40 + 40 = 140. So Ben can raise by 140, and puts in <b>180</b> in all: 40 to call and 140 more.',
            'Now Ann wants to raise by the pot. She has already put in 40, so she needs 140 to call. The pot would be 60 + 180 + 180 = 420. She can raise by 420, which makes her bet <b>600</b> in all.',
          ] },
          '<b>A shortcut:</b> if you haven’t put anything in during this round, your biggest bet is three times the last bet, plus everything else in the pot. For Ben: 3 × 40 + 60 = 180.',
          { h: 'The first raise' },
          'The blinds are 5 and 10, and you are first to act. You need 10 to call, and the pot would then be 5 + 10 + 10 = 25. You can raise by 25, to <b>35</b> in all. By the shortcut: 3 × 10 + 5 = 35.',
          'You may say “pot” to bet the maximum, and ask how much it is. There is no limit to the number of raises.',
          { h: 'Say it clearly' },
          { ul: [
            'Act only when it’s your turn.',
            'Say your raise, or put in all the chips in <b>one movement</b>. If you put in enough to call and then go back for more, it’s only a call.',
            'If you say one amount and put in another, what you said counts.',
            'A bet that is over the limit is reduced to the limit, and you take the rest back.',
          ] },
        ],
      },
      {
        title: 'All In',
        text: [
          'If you don’t have enough chips to call, you can still stay: put in everything you have. You are <b>all in</b>. You make no more decisions, and you keep your cards until the end. But from each opponent you can win only as much as you put in yourself.',
          'You may also bet or raise all in, as long as it isn’t more than the pot limit.',
          { h: 'Side pots' },
          'When an all-in player has put in less than the others, divide the chips. The <b>main pot</b> has the same amount from everyone, and all of them can win it. The rest goes in a <b>side pot</b>, only for the players who paid into it.',
          { box: 'For example', text: [
            'Ann is all in with 50. Ben and Cal each put in 200.',
            'The main pot is 3 × 50 = <b>150</b>: Ann, Ben or Cal can win it. The side pot is 2 × 150 = <b>300</b>: only Ben or Cal can.',
            'If Ann has the best hand, she wins 150, and the better hand of Ben and Cal wins the 300.',
          ] },
          { ul: [
            'If another player is all in for a different amount, make another side pot in the same way.',
            'If nobody can match part of a bet, that part goes back to the player who made it.',
            'Chips from players who folded stay in the pots, but those players can’t win them.',
            'When no more betting is possible, everyone still in turns their cards face up, and the rest of the board is dealt.',
          ] },
          { h: 'An all-in raise that is too small' },
          'You may raise all in by less than the smallest raise. The others must match it or fold. But a player who <b>has already acted</b>, and now faces less than a full raise, can only call or fold. They can’t raise again. Players who haven’t acted yet may raise as usual.',
          'For example, Ann bets 20, Ben calls 20, and Cal is all in for 35. That adds only 15, less than 20. If Dee just calls, Ann and Ben may put in 15 more or fold, but they can’t raise.',
        ],
      },
      {
        title: 'The Showdown',
        newPage: true,
        text: [
          'If two or more players are still in after the last betting round, they show their cards.',
          { ol: [
            'The player who made the last bet or raise <b>in the last round</b> shows first. If everyone checked, it’s the first player still in to the dealer’s left. The others follow, to the left.',
            'To win, you must show <b>all four</b> of your cards. If you can see that you have lost, you may put yours away without showing them.',
            'The best hand wins. <b>The cards decide, not what you say:</b> if you call your hand wrong, it still counts for what it really is. Anyone may point it out.',
            'If there are side pots, settle the last one first and the main pot at the end.',
          ] },
          { cards: ['10h', '9h', '4c', '4s', 'Kd'], caption: 'The board' },
          { cards: ['Ah', 'Jh', 'Kc!', '2s', '|', '9c!', '9d!', 'Qs', 'Js'], caption: 'Left, Ann. Right, Ben' },
          'Ann has two pairs, kings and 4s: her king and ace with the king and both 4s. Ben has a full house: his two 9s with the 9 and both 4s. <b>Ben wins.</b> He also has a straight, with his queen and jack, but the full house is better.',
          { h: 'Ties' },
          'Equal hands share the pot equally. If there is an odd chip left, it goes to the winner nearest to the dealer’s left. Each side pot is shared separately.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        newPage: true,
        text: [
          'These are common, but they only count if everyone agrees first:',
          { ul: [
            '<b>A bigger first raise:</b> before the flop, the small blind counts as if it were a big blind. With blinds of 5 and 10, the first raise can be to 40 instead of 35.',
            '<b>Straddle:</b> the player to the left of the big blind may bet twice the big blind before seeing their cards, and then acts last before the flop.',
            '<b>Five or six cards each:</b> you still use exactly two of them.',
            '<b>Another limit:</b> no limit at all, or fixed bets.',
            '<b>Running it twice:</b> when someone is all in, the players may agree to deal the rest of the board twice, each for half the pot.',
          ] },
          { h: 'High-low, or “eight or better”' },
          'This is the other well-known Omaha. The pot is shared between the <b>highest hand</b> and the <b>lowest hand</b>.',
          { ul: [
            'A low hand needs five cards of different ranks, <b>all 8 or lower</b>. The ace is low, and straights and flushes don’t count against you. The best low hand is 5 4 3 2 A.',
            'Compare low hands from the highest card down: 7 5 4 3 2 beats 7 6 3 2 A, because the 5 is lower than the 6.',
            'Each hand still needs two of your cards and three from the board, but you may use different cards for high and for low. So one player can win both halves.',
            'If nobody has a low hand, the highest hand wins the whole pot. There can’t be one unless the board has three different ranks of 8 or lower.',
            'Equal hands share their half. If the pot doesn’t divide evenly, the odd chip goes to the high hand.',
          ] },
        ],
      },
    ],
  },
}
