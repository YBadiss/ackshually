// Checked against: https://www.pagat.com/patience/spit.html (its "Speed" part), https://officialgamerules.org/game-rules/speed/,
// https://thetabletopfamily.com/how-to-play-speed/, https://catsatcards.com/Games/Speed.htm, https://en.wikipedia.org/wiki/Speed_(card_game)
// They differ on: the layout (20 cards each and two side piles of 5: officialgamerules, thetabletopfamily, a variant in pagat; 15 each and side piles of
// 10: pagat; 21 each and no starting cards: catsatcards; side piles of 6: Wikipedia), cards of the same rank (not allowed: all but Wikipedia), empty side
// piles (shuffle the center cards: all; pagat leaves the top ones in place), and what you win (one round: most; points: pagat; two rounds of three:
// catsatcards). Forgetting to say "Speed!" costs something only in Wikipedia. English only.
export default {
  game: 'Speed',
  cover: ['5h', '6s', '7d', '8c', '9h'],
  en: {
    title: 'Speed',
    subtitle: 'For two players, four fast hands, and nobody’s turn. You may only use two of the hands.',
    lead: 'There are no turns. Both of you play at once, one card up or one card down, as fast as you can. The first with no cards left wins.',
    players: '2',
    cards: '52 cards, no jokers',
    goal: 'Get rid of your 20 cards first',
    sections: [
      {
        title: 'Setting Up',
        text: [
          'Sit facing each other, with plenty of room in the middle. Either of you can shuffle and deal. All the cards are dealt face down.',
          { ol: [
            'Put <b>two single cards</b> side by side in the middle. These are the <b>starting cards</b>.',
            'Put a pile of <b>5 cards</b> on each side of them. These are the <b>side piles</b>.',
            'Give <b>20 cards</b> to each player. That’s the whole deck.',
          ] },
          { cards: ['?', '|', '?', '?', '|', '?'], caption: 'The middle of the table: a side pile of 5, the two starting cards, and a side pile of 5' },
          'Each player takes the top 5 of their 20 cards as their <b>hand</b>, and hides it from the other player. The other 15 stay face down in front of them: that is their <b>draw pile</b>.',
          { table: [['Two hands of 5', '10'], ['Two draw piles of 15', '30'], ['Two side piles of 5', '10'], ['Two starting cards', '2']], heads: ['All 52 cards', ''] },
        ],
      },
      {
        title: 'Playing',
        text: [
          'When you are both ready, each player turns over one of the two starting cards, at the same moment. They start the two <b>center piles</b>. Go!',
          { h: 'What you can play' },
          'Play a card from your hand on either center pile if it is <b>one rank higher or one rank lower</b> than the top card. Suits and colors don’t matter.',
          { cards: ['7d', '|', '6s!', '8h!'], caption: 'On a 7, you can play a 6 or an 8' },
          'The ranks go around in a circle: ace, 2, 3, 4, 5, 6, 7, 8, 9, 10, jack, queen, king, and back to the ace. So an ace goes on a king or on a 2, and a king or a 2 goes on an ace.',
          { cards: ['Kc', '|', 'Qd!', 'Ac!'], caption: 'On a king, you can play a queen or an ace' },
          'A card of the same rank doesn’t fit: you can’t play a 7 on a 7.',
          { h: 'How you play' },
          { ul: [
            '<b>There are no turns.</b> Play whenever you can, as often as you can.',
            'Play <b>one card at a time</b>. With an 8 and a 9 for a 7, play the 8, then the 9.',
            'Use <b>one hand</b> to play. The other one holds your cards.',
            'Both center piles are for both players.',
          ] },
          { box: 'Who was first?', text: ['If you both go for the same pile, the card that gets there first stays. The other player takes their card back, unless it fits on the new top card.'] },
          { h: 'Drawing' },
          'When you have fewer than 5 cards in your hand, take cards from your draw pile to have 5 again. You may play a few cards before you draw, but you can never hold more than 5. When your draw pile is empty, play with the cards you have left.',
        ],
      },
      {
        title: 'When You’re Both Stuck',
        text: [
          'If one of you can still play, the game goes on and the other one has to wait. If <b>neither of you can play</b>:',
          { ol: [
            'Both players fill their hands to 5 cards, if they have cards left to draw. If one of these new cards fits, play on.',
            'If not, each player takes the top card of the side pile on their right. Turn both cards over together, one on each center pile.',
            'Play on. If you are still stuck, do it again.',
          ] },
          { h: 'When the side piles are empty' },
          'If you are stuck and there are no side piles left, gather all the cards of the two center piles. Shuffle them and make two new side piles, face down and as equal as you can. Each player turns over a top card to start a new center pile, and you play on. Cards in your hands and draw piles stay where they are.',
        ],
      },
      {
        title: 'Winning',
        text: [
          'You win when you have played <b>all 20 of your cards</b>: nothing in your hand, and nothing in your draw pile. Say “<b>Speed!</b>” as you play the last one.',
          'Having an empty draw pile isn’t enough. You still have to play the cards in your hand.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        newPage: true,
        text: [
          'Speed is learned in schoolyards, and every schoolyard has its own rules. These are common, but they only count if you both agree first:',
          { ul: [
            '<b>Bigger side piles:</b> side piles of 10 cards, and 15 cards for each player: 5 in hand and 10 to draw.',
            '<b>Doubles:</b> you can also play a card of the same rank, a 7 on a 7.',
            '<b>Jokers:</b> add the two jokers. A joker can be played as any card.',
            '<b>Say it or pay:</b> if you forget to say “Speed!”, you take one of the center piles as a new draw pile and the game goes on.',
            '<b>Best of three:</b> the first to win two rounds wins the match.',
            '<b>For points:</b> the winner of a round scores 1 point for each card the other player still has, in hand and in the draw pile. The first to 25 wins.',
          ] },
          'One more thing to agree on, because the usual rules don’t say: what to do if you both play your last card at the same moment. Another round seems fair.',
          '<b>Spit</b> is a close cousin: you play from five piles on the table instead of a hand. It has its own rules.',
        ],
      },
    ],
  },
}
