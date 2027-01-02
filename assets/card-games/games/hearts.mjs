// Checked against: https://www.pagat.com/reverse/hearts.html, https://bicyclecards.com/how-to-play/hearts, https://en.wikipedia.org/wiki/Hearts_(card_game)
// They differ on: points on the first trick (forbidden: Bicycle; a variant: pagat, Wikipedia), what breaks hearts (a heart: pagat, Wikipedia; also the
// queen of spades: Bicycle), shooting the moon (the shooter chooses: pagat, Wikipedia; always 26 to the others: Bicycle), and the card left out with
// three players (2 of diamonds: pagat, Bicycle; 2 of clubs: Wikipedia). With five, Bicycle leaves out one card, which can't be dealt evenly: two, as in
// pagat and Wikipedia. A tie for the lowest score: more deals (an option in pagat, nothing in the others). English only.
export default {
  game: 'Hearts',
  cover: ['Jh', 'Kh', 'Qs', 'Ah', 'Qh'],
  en: {
    title: 'Hearts',
    subtitle: 'For four players, and a queen nobody wants to take home.',
    lead: 'Every heart you take costs a point, and the queen of spades costs thirteen. So lose as many tricks as you can. Or, if you dare, take it all.',
    players: '4 (or 3 or 5), each for themselves',
    cards: '52 cards, no jokers',
    goal: 'The lowest score when someone reaches 100',
    sections: [
      {
        title: 'Setting Up',
        text: [
          'Everyone plays alone. Play and deal go to the left (clockwise).',
          { h: 'The cards' },
          'In every suit, from highest to lowest: ace, king, queen, jack, 10, 9, 8, 7, 6, 5, 4, 3, 2. There are <b>no trumps</b>.',
          'Some cards cost points to whoever takes them:',
          { table: [['Each heart', '1'], ['The queen of spades', '13'], ['Any other card', '0']], heads: ['Card', 'Points'] },
          'That makes 26 points in each deal. Points are bad: you want as few as possible.',
          { h: 'The deal' },
          { ol: [
            'Each player draws a card. The lowest deals first. If the lowest are equal, those players draw again.',
            'The dealer shuffles and the player on the right cuts.',
            'The dealer gives out the whole deck, one card at a time, face down. Each player has 13 cards.',
          ] },
          'After each deal, the player on the dealer’s left becomes the dealer.',
        ],
      },
      {
        title: 'Passing Three Cards',
        text: [
          'Look at your hand, choose <b>three cards</b> and give them to another player, face down. You may give any cards you like. Who gets them changes with each deal:',
          { table: [['1st', 'The player on your left'], ['2nd', 'The player on your right'], ['3rd', 'The player opposite you'], ['4th', 'Nobody: keep your cards']], heads: ['Deal', 'You pass to'] },
          'Then it starts again: the fifth deal is like the first.',
          { box: 'Give before you look', text: ['Put your three cards on the table before you pick up the three that are for you. You can’t pass on a card you have just been given.'] },
        ],
      },
      {
        title: 'Playing',
        text: [
          'After the pass, whoever has the <b>2 of clubs</b> must lead it to the first trick. Then, in turn:',
          { ul: [
            'You must <b>follow suit</b> if you can. If you can’t, play any card (except on the first trick: see below).',
            'The highest card <b>of the suit led</b> wins the trick. A card of another suit never wins, however high it is.',
            'The winner takes the cards, puts them face down in front of them, and leads the next trick.',
          ] },
          { cards: ['7d', 'Kd!', '3h', 'Qs'], caption: 'Diamonds were led: the king wins the trick, and takes 1 + 13 = 14 points' },
          { h: 'The first trick' },
          'No points on the first trick: even if you have no clubs, you can’t play a heart or the queen of spades. The only exception is a hand with nothing else in it.',
          { h: 'Breaking hearts' },
          'You can’t <b>lead</b> a heart until someone has played one on an earlier trick, because they couldn’t follow suit. That is called breaking hearts. One exception: if you have only hearts left, you may lead one.',
          'You can always play a heart when you can’t follow suit, from the second trick on.',
          { h: 'The queen of spades' },
          { ul: [
            'She doesn’t break hearts. Only a heart does.',
            'From the second trick on, you can lead her, or any other spade, whenever it’s your turn to lead.',
            'You never have to get rid of her at the first chance. Keep her as long as you can follow suit with another card, or prefer to play something else.',
            'If hearts aren’t broken and you have only hearts and the queen of spades, you must lead the queen.',
          ] },
        ],
      },
      {
        title: 'Scoring',
        text: [
          'When all 13 tricks are played, each player counts the points in the cards they took and adds them to their score. The four results must add up to 26.',
          { table: [['Ana', '5 hearts', '5'], ['Ben', 'Nothing', '0'], ['Chloe', '5 hearts and the queen of spades', '18'], ['Dev', '3 hearts', '3']], heads: ['Player', 'Took', 'Points'] },
          { h: 'Shooting the moon' },
          'If one player takes <b>all 13 hearts and the queen of spades</b>, they don’t score 26 points. They choose one of these instead:',
          { ul: [
            'every other player’s score goes up by 26; or',
            'their own score goes down by 26.',
          ] },
          'They don’t need to win every trick, only all the cards that cost points. If even one heart goes to someone else, it has failed, and everyone counts their points as usual.',
          { h: 'Winning' },
          'The game ends when, at the end of a deal, someone has <b>100 points or more</b>. The player with the <b>lowest</b> score wins. With 102, 65, 61 and 58 points, the player with 58 wins.',
          'If two players are equal for the lowest score, play another deal, until one player alone is the lowest.',
        ],
      },
      {
        title: 'With Three or Five Players',
        text: [
          'Take out a card or two so that everyone has the same number. The rest doesn’t change, and there are still 26 points in each deal.',
          { table: [
            ['3', 'The 2 of diamonds', '17', 'The 2 of clubs'],
            ['5', 'The 2 of diamonds and the 2 of clubs', '10', 'The 3 of clubs'],
          ], heads: ['Players', 'Leave out', 'Cards each', 'Leads the first trick'] },
          'Pass three cards to the left on the first deal and to the right on the second. Keep your cards on the third, then start again.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        newPage: true,
        text: [
          'There are many ways to play Hearts. These are common, but they only count if everyone agrees first:',
          { ul: [
            '<b>Points on the first trick:</b> if you have no clubs, you can play a heart or the queen of spades right away.',
            '<b>The queen breaks hearts:</b> once she has been played, hearts can be led.',
            '<b>Hearts at any time:</b> you can lead a heart whenever you like.',
            '<b>The moon, one way only:</b> the others always go up by 26, or the shooter always goes down by 26.',
            '<b>Shooting the sun:</b> winning all 13 tricks counts 52 instead of 26.',
            '<b>The jack of diamonds</b> takes 10 points off the score of the player who wins it. You don’t need it to shoot the moon.',
            '<b>Passing every time:</b> left, right, across, then left again, with no deal where you keep your cards.',
            '<b>A clean 100:</b> a player with exactly 100 points goes back to 50, or to 0.',
            '<b>A shorter game:</b> to 50 points.',
          ] },
          'Two things to agree on, because the usual rules don’t say: whether a score can go below zero, and the penalty for a player who didn’t follow suit when they could.',
          'In Britain, <b>Black Maria</b> is a close cousin with points for the ace and king of spades too. It has its own rules.',
        ],
      },
    ],
  },
}
