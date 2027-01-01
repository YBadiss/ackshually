// Two-handed bezique with 64 cards, to 1000 points.
// Checked against: Hoyle's Games Modernized (gutenberg.org/ebooks/39445), https://en.wikipedia.org/wiki/Bezique,
// https://www.pagat.com/marriage/Bezique_and_Variations.html (Howard Fosdick's rules), https://catsatcards.com/Games/Bezique.htm,
// and, in French, Ducale's 200-game booklet, page 27 (nine cards each there; eight everywhere else, and here).
// They differ on: the last eight tricks (win if you can, trump if you can't follow: en, and pagat in its marjolet rules; follow suit
// only: Hoyle; here: win and trump), when aces and 10s are counted (at the end: en, pagat, cats; at once: Hoyle; here: at the end),
// a card used again in a cheaper combination (Wikipedia says no; pagat, cats, and Hoyle's own bezique-then-marriage example say yes,
// except a marriage out of a sequence; here: yes, with that exception), the seven of trumps (a declaration of its own: cats;
// scored when played: pagat; here: a declaration), who deals first (highest cut: Hoyle, en; lowest: cats), and reaching 1000 in the
// middle of a deal (wins at once by a declaration: cats, the only one to say; here: so), a tie (on to 1500: cats, the only one to say).
// Penalties are only in Wikipedia (100, 10, and the remaining aces and 10s): they are in the last section.
export default {
  game: 'Bezique',
  cover: ['Qs', 'Jd', 'Qs', 'Jd'],
  en: {
    title: 'Bezique',
    subtitle: 'The queen of spades and the jack of diamonds, together at last.',
    lead: 'Win a trick and you may show off: marriages, sequences, four of a kind, and the pair that gives the game its name.',
    players: '2',
    cards: 'Two packs of 32 cards, 64 in all',
    goal: '1000 points, over several deals',
    sections: [
      {
        title: 'Setting Up',
        text: [
          { h: 'The cards' },
          'Take two standard decks and remove the jokers and everything from 2 to 6. Shuffle the rest together. There are 64 cards, two of each.',
          { cards: ['As', '10s', 'Ks', 'Qs', 'Js', '9s', '8s', '7s'], caption: 'Every suit, from strongest to weakest. The 10 comes right after the ace.' },
          { h: 'The deal' },
          { ol: [
            'Each player cuts a card. The higher one deals first; if they are equal, cut again. After that, take turns to deal.',
            'The dealer shuffles and the opponent cuts.',
            'The dealer gives 8 cards each, face down, starting with the opponent: three, then two, then three.',
            'The next card goes face up on the table. Its suit is <b>trumps</b> for this deal. If it is a 7, the dealer scores 10 points at once.',
            'The other 47 cards go face down beside it. They are the <b>stock</b>.',
          ] },
        ],
      },
      {
        title: 'Playing with the Stock',
        text: [
          'The dealer’s opponent leads to the first trick with any card. The other player answers with <b>any card</b>. At this stage there is no need to follow suit, to trump, or to win.',
          { ul: [
            'If both cards are of the same suit, the stronger one wins.',
            'If the two cards are exactly the same, the one led wins.',
            'If the suits are different, a trump wins. If neither card is a trump, the card led wins.',
          ] },
          { cards: ['Kd', '10d!', '|', 'Ac', '7h!', '|', '9s!', 'Ah'], caption: 'Spades are trumps, and the first card of each pair was led. The 10 beats the king. The ace of clubs beats the 7 of hearts, which is no trump. The 9 of spades beats the ace of hearts.' },
          'The tricks themselves are worth nothing. Only the aces and 10s in them count, at the end of the deal.',
          { h: 'After each trick' },
          { ol: [
            'The winner puts the trick face down on their pile.',
            'The winner may make <b>one declaration</b> (see below).',
            'The winner takes the top card of the stock, then the loser takes the next one. Both have 8 cards again, counting those on the table.',
            'The winner leads to the next trick.',
          ] },
        ],
      },
      {
        title: 'Declarations',
        text: [
          'Most of the points come from combinations of cards. You may declare one only when you have <b>just won a trick</b>, before you take a card from the stock.',
          { table: [
            ['Seven of trumps', 'Each of the two', '10'],
            ['Marriage', 'King and queen of the same suit', '20'],
            ['Royal marriage', 'King and queen of trumps', '40'],
            ['Bezique', 'Queen of spades and jack of diamonds', '40'],
            ['Four jacks', 'Any four', '40'],
            ['Four queens', 'Any four', '60'],
            ['Four kings', 'Any four', '80'],
            ['Four aces', 'Any four', '100'],
            ['Sequence', 'Ace, 10, king, queen and jack of trumps', '250'],
            ['Double bezique', 'Both queens of spades and both jacks of diamonds', '500'],
          ], heads: ['Declaration', 'Cards', 'Points'] },
          { cards: ['Qs!', 'Jd!', '|', 'Ah', '10h', 'Kh', 'Qh', 'Jh'], caption: 'A bezique, 40 points, and a sequence when hearts are trumps, 250 points' },
          'Four of a kind may include two cards of the same suit: two kings of hearts, a king of clubs and a king of spades are four kings. Four 10s are worth nothing.',
          { h: 'How to declare' },
          'Put the cards face up in front of you and score at once. They stay on the table, but <b>they are still part of your hand</b>, and you may play them to a trick whenever you like. All the cards of a combination must be in your hand or in front of you at the same time. A card already played to a trick can’t be used.',
          'If your cards show two combinations, score one now. Score the other after you win another trick, if its cards are all still there.',
          { h: 'Using a card again' },
          { ul: [
            '<b>In a different kind of combination, yes.</b> A queen of spades can be part of a bezique, a marriage and four queens, one declaration at a time.',
            '<b>In the same kind, no.</b> A queen that has been married can’t marry the other king. A second marriage needs a new king and a new queen. Four kings that have scored can’t score again with a fifth king: you need four new ones.',
            '<b>Royal marriage first, then sequence.</b> Declare the king and queen of trumps for 40. Later, add the ace, 10 and jack for 250. The other way around doesn’t work: once the sequence has scored, its king and queen can’t score as a marriage.',
            '<b>Bezique, then double bezique.</b> If your first bezique is still on the table, add the second queen and jack for 500 more: 540 in all. If you put down all four cards at once, you score 500.',
          ] },
          { box: 'For example', text: ['Hearts are trumps. Nora wins a trick and declares the king and queen of hearts: 40. She wins another and adds three more kings to the king of hearts: 80. The three extra kings have done their work, so she plays them to tricks. Later she wins again and adds the ace, 10 and jack of hearts to the pair: 250. The king of hearts has scored three times, and the whole lot has brought her 370 points.'] },
          { h: 'The seven of trumps' },
          'When you have just won a trick, you may show a 7 of trumps for 10 points. This is your declaration for that trick. The first to do it may also swap it for the face-up trump card, and take that better card into their hand. The second 7 scores 10 too, but there is nothing left to swap.',
          'If the card turned up in the deal was itself a 7, the other 7 still scores its 10 points.',
        ],
      },
      {
        title: 'The Last Eight Tricks',
        text: [
          'After 24 tricks, only one face-down card and the face-up trump are left. The winner of the trick may declare one last time, and takes the face-down card. The loser takes the trump card. Both players pick up the cards they have on the table.',
          'There are <b>no more declarations</b>, and the rules of play become strict. The winner of the last trick leads, and the other player must do the first of these that they can:',
          { ol: [
            'Follow suit with a stronger card, and win the trick.',
            'Follow suit with a weaker card.',
            'If they have no card of that suit, play a trump.',
            'If they have no trump either, play any card.',
          ] },
          'The winner of the very last trick, the 32nd, scores <b>10 points</b>.',
        ],
      },
      {
        title: 'Counting and Winning',
        text: [
          'Each player looks through their pile and scores <b>10 points for every ace and every 10</b> in it. These cards are called <b>brisques</b>. There are 16 of them, so the two players always share 160 points.',
          { table: [
            ['Sevens of trumps', '10', '10'],
            ['Marriages', '40 (royal)', '20'],
            ['Bezique', '40', '0'],
            ['Four of a kind', '80 (kings)', '100 (aces)'],
            ['Last trick', '10', '0'],
            ['Brisques', '9 cards: 90', '7 cards: 70'],
            ['Total', '270', '200'],
          ], heads: ['A deal', 'Nora', 'Felix'] },
          'Add the deal to the scores so far, and deal again until someone wins.',
          { ul: [
            'A player whose <b>declaration</b> takes them to 1000 points or more wins at once.',
            'Otherwise, the first to have 1000 points or more after the brisques are counted wins. If both do, the higher total wins.',
            'If both have the same total, play on to 1500 points.',
          ] },
        ],
      },
      {
        title: 'Settle It Before You Deal',
        text: [
          'Bezique has been played in drawing rooms since the 1840s, and every one had its own opinions. These only count if you both agree first:',
          { ul: [
            '<b>Gentler last tricks:</b> in the last eight, you must follow suit, but you don’t have to win the trick or to trump.',
            '<b>Brisques at once:</b> score each ace and 10 as soon as you win it, instead of at the end.',
            '<b>A free seven:</b> showing the 7 of trumps doesn’t count as your declaration, so you may declare something else after the same trick.',
            '<b>A seven scores when played:</b> a 7 of trumps that was never shown brings its 10 points when it is played to a trick.',
            '<b>The other bezique:</b> when spades or diamonds are trumps, the bezique is the queen of clubs and the jack of hearts instead.',
            '<b>One of each suit:</b> four of a kind must be from four different suits.',
            '<b>Carte blanche:</b> 50 points for showing a hand dealt without an ace, 10, king, queen or jack.',
            '<b>No sudden win:</b> always play the deal to its end, and compare the totals then.',
            '<b>A longer game:</b> to 2000 points.',
            '<b>Mistakes:</b> few rulebooks give a penalty. One set is 100 points to the opponent if you hold too many cards, 10 if you forget to take a card, and all the aces and 10s still to be won if you break the rules of the last eight tricks.',
          ] },
        ],
      },
    ],
  },
}
