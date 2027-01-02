// Écarté as in the London club laws, one pack, to five points.
// Checked against: the club laws quoted in Hoyle's Games Modernized (gutenberg.org/ebooks/39445),
// https://en.wikipedia.org/wiki/%C3%89cart%C3%A9, the Encyclopædia Britannica of 1911 (theodora.com/encyclopedia/e/ecarte.html),
// https://www.pagat.com/trumps/ecarte.html (short), and, in French, Ducale's 200-game booklet, page 29.
// They differ on: whether the dealer must exchange after accepting (one card at least: en; as many as they think fit: Britannica; here: no),
// the turned-up card (a point only if it is a king: all but Ducale, which gives it always), and doubling (only in Wikipedia, as an option).
// Trumping when you can't follow is compulsory: the laws punish "failing to win the trick when able", and Ducale says so outright.
// The worked deal is ours, checked card by card.
export default {
  game: 'Écarté',
  cover: ['Kh', 'Qh', 'Jh', 'Ah', '10h'],
  en: {
    title: 'Écarté',
    subtitle: 'Five cards, five points, and an ace that has come down in the world.',
    lead: 'Ask for new cards, and hope your opponent says yes. Then take three tricks out of five.',
    players: '2',
    cards: '32 cards, from 7 to ace',
    goal: '5 points',
    sections: [
      {
        title: 'Setting Up',
        text: [
          { h: 'The cards' },
          'Take a standard deck and remove the jokers and everything from 2 to 6. That leaves eight cards in each suit. The king is the strongest card, and <b>the ace comes below the jack</b>.',
          { cards: ['Ks', 'Qs', 'Js', 'As!', '10s', '9s', '8s', '7s'], caption: 'Every suit, trumps included, from strongest to weakest' },
          { h: 'The deal' },
          { ol: [
            'Each player cuts a card. The higher one, in the order above, deals first. After that, take turns to deal.',
            'The dealer shuffles and the opponent cuts.',
            'Deal 5 cards each, face down, starting with the opponent: two and then three, or three and then two. Keep to the same way for the whole game.',
            'Turn the next card face up. Its suit is <b>trumps</b>. The other 21 cards are the <b>stock</b>.',
          ] },
          'If the card turned up is a <b>king, the dealer scores 1 point</b>. The face-up card stays on the table: nobody takes it.',
        ],
      },
      {
        title: 'Asking for Cards',
        text: [
          'The dealer’s opponent, the <b>non-dealer</b>, speaks first. Look at your hand, and choose:',
          { ul: [
            '<b>Play:</b> you like your cards. Nobody exchanges any, and the tricks begin.',
            '<b>“I propose”:</b> you would like new cards. The dealer must answer.',
          ] },
          'After a proposal, the dealer chooses:',
          { ul: [
            '<b>Refuse:</b> nobody exchanges any cards, and the tricks begin.',
            '<b>Accept:</b> both players may exchange.',
          ] },
          { h: 'Exchanging' },
          { ol: [
            'The non-dealer says how many cards they want, from 1 to 5, and puts that many face down. The dealer gives them as many from the top of the stock.',
            'The dealer then puts down as many cards as they like, and takes as many. The non-dealer may ask how many.',
          ] },
          'Discards are out of play, and nobody may look at them again. You can’t take back a proposal, an answer or the number of cards you asked for.',
          { h: 'Again?' },
          'After an exchange, the non-dealer may propose again, and the dealer may accept or refuse again. This goes on until the non-dealer plays, the dealer refuses, or the stock is used up. If too few cards are left for both, the non-dealer is served first.',
          { box: 'The first answer is the risky one', text: [
            'A non-dealer who plays <b>without proposing at all</b>, or a dealer who refuses <b>the first proposal</b>, claims to have a good hand. If they then fail to win three tricks, their opponent scores 2 points instead of 1.',
            'After one exchange, that risk is gone for the rest of the deal. Either player may stop then without paying extra.',
          ] },
        ],
      },
      {
        title: 'The King of Trumps',
        text: [
          'If you hold the king of trumps in your hand, you score <b>1 point</b> for it, as long as you announce it, out loud, <b>before you play your first card</b>.',
          { ul: [
            'If the king is the first card you lead, you may still announce it until your opponent has played to it.',
            'If the dealer’s first card is the king, the dealer may announce it until they play again.',
            'If you forget, you don’t score. You don’t have to announce it if you would rather hide it.',
          ] },
          'The king may have come in an exchange: it scores just the same.',
        ],
      },
      {
        title: 'Playing the Tricks',
        text: [
          'The non-dealer leads any card, and the winner of each trick leads to the next. The rules for the second player are strict. Do the first of these that you can:',
          { ol: [
            '<b>Follow suit with a stronger card.</b>',
            'Follow suit with a weaker card.',
            'If you have no card of the suit led, <b>play a trump</b>.',
            'If you have no trump either, play any card.',
          ] },
          'So you must always win the trick if the rules let you. A trump beats every card of the other suits.',
          { cards: ['Jd', 'Kd!', '|', 'Qh!', 'Ah', '|', 'Kc', '7s!'], caption: 'Spades are trumps, and the first card of each pair was led. The king beats the jack. The queen beats the ace. The 7 of spades beats the king of clubs, played by someone with no clubs.' },
        ],
      },
      {
        title: 'Scoring',
        text: [
          { table: [
            ['The dealer turns up a king', '1', 'For the dealer'],
            ['King of trumps in hand', '1', 'If it was announced in time'],
            ['The point', '1', 'For three or four tricks'],
            ['The vole', '2', 'For all five tricks'],
            ['The point against a player who took the risk', '2', 'They played without proposing, or refused the first proposal'],
          ], heads: ['', 'Points', ''] },
          'The vole is worth 2 even against a player who took the risk. The two don’t add up.',
          'The first player to reach <b>5 points</b> wins the game. Points count as they are made: a dealer with 4 points who turns up a king has won.',
          { h: 'A deal from start to finish' },
          'The 8 of spades is turned up, so spades are trumps. Iris is the non-dealer, and Hugo is the dealer.',
          { cards: ['Js', 'Kh', 'Qh', 'Ac', '7d'], caption: 'Iris' },
          { cards: ['Ks!', '9s', '8h', 'Qc', 'Jd'], caption: 'Hugo' },
          'Iris proposes. Hugo likes his two trumps, and refuses. Before he plays his first card, he announces the king of spades: 1 point.',
          { table: [
            ['1', 'King of hearts', '8 of hearts', 'Iris. Hugo must follow.'],
            ['2', 'Queen of hearts', '9 of spades', 'Hugo. He has no more hearts, so he must trump.'],
            ['3', 'Ace of clubs', 'Queen of clubs', 'Hugo, who led. The ace is below the queen.'],
            ['4', 'Jack of spades', 'King of spades', 'Hugo, who led.'],
            ['5', '7 of diamonds', 'Jack of diamonds', 'Hugo, who led.'],
          ], heads: ['Trick', 'Iris', 'Hugo', 'Won by'] },
          'Hugo has four tricks: 1 for the point. With the king, he scores <b>2</b>. Had Iris won three tricks, she would have scored 2, because Hugo refused her first proposal.',
        ],
      },
      {
        title: 'When Something Goes Wrong',
        text: [
          { ul: [
            '<b>Not following suit, or not winning a trick when you could:</b> you may take the card back until the next card is led. After that, your opponent may have the hand played again. If you win it, you score 1 less than usual: nothing for the point, 1 for the vole, 1 against a player who took the risk.',
            '<b>Announcing the king when you don’t have it:</b> put it right before you play a card. Otherwise your opponent takes the point off, and the same penalty applies, unless your opponent has the king.',
            '<b>Leading out of turn:</b> take the card back, unless your opponent has already played to it.',
            '<b>A wrong number of cards in the deal:</b> the player who didn’t deal may ask for a new deal, or have the hands put right. If they aren’t noticed until the non-dealer has played without exchanging, and it is the non-dealer’s hand that is wrong, deal again.',
            '<b>One of the non-dealer’s cards shown while dealing:</b> the non-dealer may ask for a new deal, before looking at their hand.',
            '<b>Throwing in your hand:</b> your opponent scores the vole if you have no trick yet, and the point if you have one or two.',
          ] },
        ],
      },
      {
        title: 'Settle It Before You Deal',
        text: [
          'Écarté was a gambling game, and gamblers like extras. These only count if you both agree first:',
          { ul: [
            '<b>A match:</b> the best of three or five games.',
            '<b>Games that count more:</b> winning counts three times if the loser has no points, twice if they have 1 or 2, and once if they have 3 or 4.',
            '<b>The dealer must exchange too:</b> a dealer who accepts has to change at least one card.',
            '<b>Doubling:</b> before the third trick, a player may offer to double the points for this deal. The other accepts, or gives up the point at once.',
            '<b>The ace on top:</b> ace, king, queen, jack, 10, as in most other games. Then decide whether it is still the king that scores.',
          ] },
        ],
      },
    ],
  },
}
