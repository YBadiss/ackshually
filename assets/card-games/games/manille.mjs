// Checked against: the card maker Ducale's leaflet on manille coinchée (cartes-a-jouer-Ducale-regle-jeu-manille-pour-joueur-expert.pdf) and its
//   200-game booklet (games 96 and 112), https://fr.wikipedia.org/wiki/Manille_(jeu), https://www.pagat.com/manille/manillen.html (the same game
//   in Belgium), https://en.wikipedia.org/wiki/Manille
// The main version is manille coinchée, which Ducale calls the most usual; it is also the French file we link. Manille parlée (most played before
// 1940, says Wikipedia) and muette are in the last section.
// They differ on:
//   - points for tricks: 1 each, so 68 in all and 34 to beat (Ducale, French Wikipedia: taken); none, so 60 and 30 (Belgium, English Wikipedia).
//   - direction: to the right (Ducale, French Wikipedia: taken); to the left (Belgium).
//   - the deal: 4 and 4 (French Wikipedia: taken); 3-2-3 (pagat); Ducale doesn't say.
//   - can't go over an opponent's trump: any card (Ducale, French Wikipedia: taken); any card but a lower trump (pagat).
//   - beating an opponent's card without trump: Ducale says that one "only follows or discards"; pagat and the general rule keep the duty (taken).
//   - a tie: nobody scores (Ducale, French Wikipedia: taken); the next deal is also doubled (Belgium).
//   - the target: 50, 100 or 150 (Ducale; we take 100); 101 (Belgium); 34 or 44 (parlée and muette).
//   - a mistake: the other team scores the maximum, 34 (French Wikipedia, for muette and parlée; 30 of 60 in English Wikipedia). Taken.
// Ducale says doubles are allowed if declared "at the start"; we read: before the first card. That doubles and no trump multiply each other
// comes from the Belgian game (pagat, French Wikipedia).
export default {
  game: 'Manille',
  cover: ['10h', 'As', 'Kd', 'Qc', 'Jh'],
  en: {
    title: 'Manille',
    subtitle: 'The game where the humble 10 beats the king, and even the ace.',
    lead: 'Before belote, this was the game of French cafés. Two against two: the dealer’s side picks the trump suit, the others may bet against it, and both try to win the tricks full of points. This is manille coinchée, the version with doubling.',
    players: '4, in two teams',
    cards: '32 cards, from 7 to ace',
    goal: '100 points, over several deals',
    sections: [
      {
        title: 'The Cards',
        text: [
          'Take a standard deck and remove the jokers and every card from 2 to 6. Eight cards are left in each suit. They always rank in this order:',
          { cards: ['10h', 'Ah', 'Kh', 'Qh', 'Jh', '9h', '8h', '7h'], caption: 'From strongest to weakest, in every suit, trump or not' },
          { table: [['5', '4', '3', '2', '1', '0', '0', '0']], heads: ['10', 'Ace', 'King', 'Queen', 'Jack', '9', '8', '7'] },
          'The 10 is called the <b>manille</b>, and the ace the <b>manillon</b>.',
          'Each suit is worth 15 points, so the cards make 60. Each of the 8 tricks adds 1 point. That makes <b>68 points</b> in every deal, and half of that is 34.',
        ],
      },
      {
        title: 'The Deal and the Trump Suit',
        text: [
          'Partners sit opposite each other. Everything goes <b>to the right</b>, counterclockwise.',
          { ol: [
            'Each player draws a card, and the highest deals first. After each deal, the player on the dealer’s right becomes the dealer.',
            'The dealer shuffles, and the player on the dealer’s left cuts.',
            'The dealer gives each player <b>8 cards</b>, face down, four at a time, starting on the right. No card is turned up.',
          ] },
          { h: 'Choosing trump' },
          'In each deal one suit is <b>trump</b>, and beats the other three. The dealer looks at their hand and either names the trump suit, or leaves the choice to their partner, who then has to choose. They can’t discuss it.',
          'The dealer’s side may also choose <b>no trump</b>: no suit beats the others, and the score is doubled.',
          { h: 'Doubling' },
          'Before the first card is played, either opponent of the dealer may say <b>“coinche”</b> (or “contre”), if they think that the dealer’s side will lose. The score is doubled. The dealer or their partner may then answer <b>“surcoinche”</b> (or “surcontre”): the score is multiplied by four instead.',
        ],
      },
      {
        title: 'Playing',
        text: [
          'The player on the dealer’s right leads the first trick with any card. Each player in turn adds one card. Whoever wins the trick takes it for their team and leads the next one. There are 8 tricks.',
          'Partners don’t talk about their cards, and give no signs.',
          { h: 'What you must play' },
          'It depends on who is winning the trick when your turn comes.',
          { table: [
            ['You have the suit led', 'Follow suit, with a card that <b>beats the opponent’s</b> if you can. If you can’t, follow suit with any card.', 'Follow suit with any card. You don’t have to beat your partner.'],
            ['You don’t have it', 'Play a <b>trump</b>. If an opponent has already trumped, play a higher trump. If you can’t, play any card.', 'Play any card. You don’t have to trump.'],
          ], heads: ['', 'An opponent is winning', 'Your partner is winning'] },
          'If you have the suit led but an opponent has trumped, no card of that suit can win: follow suit with any card you like. The same rules apply when trump is the suit led. When there is no trump, a player without the suit led may play any card.',
          { h: 'Who wins the trick' },
          'The highest trump wins. If there is no trump, the highest card of the suit led wins.',
          { h: 'Three examples, with clubs as trump' },
          { cards: ['Qh', 'Kh!'], caption: 'An opponent leads the queen of hearts. You have the king and the 8: you must play the king, because it beats the queen.' },
          { cards: ['Ad', '8c', '9c!', '10d'], caption: 'Diamonds are led. The second player has none, and trumps. The third has none either, and must go over the 8. The fourth has to follow suit. The 9 of clubs wins 9 points, plus 1 for the trick.' },
          { cards: ['10s', '7s', 'Ah!'], caption: 'Your partner’s 10 of spades can only be beaten by a trump. You have no spade: give your team an ace to go with it.' },
          { h: 'A mistake' },
          'If someone plays a card that the rules don’t allow, the deal stops. The other team scores 34 points, the most that a plain deal can give.',
        ],
      },
      {
        title: 'Counting the Points',
        text: [
          'Each team adds up the cards in its tricks, and 1 point for each trick. The two totals always make 68, so you need to count only one pile.',
          'The team with more than 34 scores <b>what it has above 34</b>. The other team scores nothing. If each team has 34, nobody scores.',
          'Then multiply, if needed:',
          { table: [
            ['No trump', '× 2'],
            ['Coinche', '× 2'],
            ['Surcoinche', '× 4 (instead of the coinche’s × 2)'],
          ], heads: ['', 'Score'] },
          'These go together: no trump with a coinche is × 4, and no trump with a surcoinche is × 8. They benefit whichever team wins the deal.',
          { h: 'An example' },
          'One team wins 5 tricks with these cards, and nothing else of value:',
          { cards: ['10h', '10s', '10c', 'Ah', 'Ad'] },
          { cards: ['Kh', 'Kc', 'Qs', 'Qd', 'Jc'], caption: '15 + 8 + 6 + 4 + 1 = 34 points in cards' },
          'With 5 points for the tricks, it has 39. The other team has 68 − 39 = 29. The first team scores 39 − 34 = <b>5 points</b>. With a coinche it would be 10, and with no trump and a coinche, 20.',
          { h: 'Winning' },
          'The first team to have <b>100 points or more</b> wins. Only one team scores in each deal, so there is never a tie at the end.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        text: [
          'Manille has more versions than most games. These only count if everyone agrees first.',
          { h: 'Manille parlée: the talking version' },
          'This was the most popular one in its day. The cards, the play and the count are the same, except for this:',
          { ul: [
            '<b>Trump</b> is the suit of the last card dealt, which the dealer turns up. It belongs to the dealer, and stays in sight until the first trick is over. If it is a 10, an ace, a king, a queen or a jack, the dealer’s team scores its points (5 to 1) at once.',
            'There is <b>no doubling,</b> and no “no trump”.',
            '<b>Partners may talk.</b> During a trick, only the player who leads it may ask their partner about their hand, tell them about their own, or tell them what to play. The answer must be clear and true, and out loud, so that the opponents hear it too. No signs and no code words.',
            'Partners may even <b>show their hands</b> to each other, if the opponents see them as well.',
            'The <b>opponents stay silent</b> until one of them leads. A lie costs the same as a forbidden card: 34 points to the other team.',
            '<b>The game</b> is shorter: the first team to reach 34 points, or 44 or 50. Choose one.',
          ] },
          { h: 'Manille muette: the silent version' },
          'The same as manille parlée, turned-up card included, but nobody says a word.',
          { h: 'Other choices' },
          { ul: [
            '<b>The Belgian count:</b> tricks are worth nothing, only cards. There are 60 points, and you score what you have above 30. Play to 101. In Belgium, everything also goes to the left.',
            '<b>After a tie,</b> the next deal counts double.',
            '<b>All 8 tricks:</b> the team that wins them all doubles its score.',
            '<b>No undertrumping:</b> if you can’t go over an opponent’s trump, you may not throw a lower one, unless you have nothing else.',
            '<b>A mistake in a doubled deal:</b> agree whether the 34 points are multiplied too.',
            '<b>A longer or shorter game:</b> to 50 or 150 points.',
          ] },
        ],
      },
    ],
  },
}
