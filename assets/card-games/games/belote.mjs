// Checked against: the Fédération Française de Belote's official rules of 27.01.2016 (regles-officielles-de-la-Belote-27-01-2016.pdf,
//   the version followed here), https://www.pagat.com/jass/belote.html, https://fr.wikipedia.org/wiki/Belote
// They differ on:
//   - shuffling: before every deal (federation: taken); never, only a cut (pagat, Wikipedia's tradition).
//   - a tie, 81-81 or 91-91: the "litige" (federation, Wikipedia: taken; the federation lets each tournament drop it); the takers have made
//     it (pagat). At 91-91 when the takers hold the belote, the federation puts all 91 in play (taken); Wikipedia leaves them their 20.
//     The federation gives the waiting points to "the team that makes the next contract"; Wikipedia's example shows defenders winning them too.
//   - declarations (runs, four of a kind): none (federation: taken); counted (pagat, the older game).
//   - the belote: king or queen first (federation, pagat: taken); king first (Wikipedia).
//   - undertrumping a partner's trump: allowed, never compulsory (federation: taken); compulsory for some (pagat).
//   - rounding: each tournament decides (federation); we count to the point.
//   - the target: fixed by each tournament (federation, whose example is 1,000); 1,000 (pagat, Wikipedia: taken).
// The misdeal (same dealer deals again) is from Wikipedia. The federation's rules give no penalty for a card wrongly played: see the last section.
export default {
  game: 'Belote',
  cover: ['Jh', '9h', 'Kh', 'Qh', 'As'],
  en: {
    title: 'Belote',
    subtitle: 'France’s café classic, where the jack outranks the king and nobody finds that odd.',
    lead: 'Two against two. A card is turned up, someone dares to take it, and their team then has to win more points than the other.',
    players: '4, in two teams',
    cards: '32 cards, from 7 to ace',
    goal: '1,000 points, over several deals',
    sections: [
      {
        title: 'The Cards',
        text: [
          'Take a standard deck and remove the jokers and every card from 2 to 6. That leaves eight cards in each suit: 7, 8, 9, 10, jack, queen, king and ace.',
          'In each deal one suit is <b>trump</b>. A trump beats any card of the other three suits. The trump suit also has its own order and its own points, so there are two lists to learn.',
          { h: 'In the trump suit' },
          { cards: ['Jh', '9h', 'Ah', '10h', 'Kh', 'Qh', '8h', '7h'], caption: 'From strongest to weakest, when hearts are trump' },
          { table: [['20', '14', '11', '10', '4', '3', '0', '0']], heads: ['Jack', '9', 'Ace', '10', 'King', 'Queen', '8', '7'] },
          { h: 'In the other three suits' },
          { cards: ['As', '10s', 'Ks', 'Qs', 'Js', '9s', '8s', '7s'], caption: 'From strongest to weakest, when spades aren’t trump' },
          { table: [['11', '10', '4', '3', '2', '0', '0', '0']], heads: ['Ace', '10', 'King', 'Queen', 'Jack', '9', '8', '7'] },
          'Note the 10: it comes just below the ace, above the king. And the jack and the 9, weak elsewhere, are the two best trumps.',
          'All the cards together are worth 152 points: 62 in the trump suit and 30 in each of the others. The last trick adds 10, which makes <b>162 points</b> in every deal.',
        ],
      },
      {
        title: 'The Deal and the Trump Suit',
        text: [
          'Partners sit opposite each other. Everything goes <b>to the right</b>, counterclockwise: the deal, the bidding and the play.',
          'To choose the first dealer, one player from each team draws a card. The lower card deals, and equal cards are drawn again. For this draw only, the order is ace, king, queen, jack, 10, 9, 8, 7. After each deal, the player on the dealer’s right becomes the dealer.',
          { ol: [
            'The dealer shuffles before every deal. The player on the dealer’s left cuts, leaving at least 3 cards in each part.',
            'The dealer gives each player <b>5 cards</b> face down, in packets of three and two or two and three, starting on the right. Nobody picks up their cards before everyone has five.',
            'The dealer puts the rest of the deck down and turns its top card face up. This is the <b>turn-up</b>.',
            'The players choose the trump suit, as explained below. One of them becomes the <b>taker</b>, and adds the turn-up to their hand.',
            'The dealer gives 2 more cards to the taker and 3 to everyone else. All four players now have <b>8 cards</b>.',
          ] },
          'If someone has the wrong number of cards, gather them all. The same dealer deals again.',
          { h: 'The first round' },
          'The player on the dealer’s right speaks first, then each player in turn. Say <b>“I take”</b>, and the suit of the turn-up is trump. Or say <b>“I pass”</b>. As soon as someone takes, the bidding is over.',
          { h: 'The second round' },
          'If all four pass, go around once more. Now you take by naming <b>one of the other three suits</b> as trump, or you pass by saying “two”. The taker still gets the turn-up, which isn’t a trump this time.',
          'If all four pass again, nobody scores. Gather the cards, and the player on the dealer’s right deals.',
          { box: 'What taking means', text: ['The taker’s whole team, the <b>takers</b>, promises to win more points than the other team, the <b>defenders</b>. If they fall short, they lose everything they won in the deal, except a belote.'] },
        ],
      },
      {
        title: 'Playing',
        text: [
          'The player on the dealer’s right leads the first trick, whoever took. A <b>trick</b> is one card from each player. Whoever wins it takes the four cards for their team and leads the next one. There are 8 tricks.',
          { h: 'What you must play' },
          'The leader plays any card. Everyone else must follow these rules, in this order:',
          { ol: [
            '<b>Follow suit:</b> if you have a card of the suit led, play one. Unless it’s trump, it doesn’t have to be a higher one.',
            '<b>No card of that suit, and your partner is winning the trick:</b> play any card you like. You don’t have to trump.',
            '<b>No card of that suit, and your partner isn’t winning:</b> you must play a trump if you have one.',
            '<b>No card of that suit and no trump:</b> play any card. It can’t win.',
          ] },
          { box: 'With trumps, go higher', text: [
            '<b>Trump is led:</b> you must play a trump higher than every trump in the trick, if you can, even if your partner is winning. If you can’t, play any trump you have.',
            '<b>An opponent has trumped and is winning:</b> when it’s your turn to trump, you must go over that trump if you can. If you can’t, you still have to play a lower trump.',
          ] },
          { h: 'Who wins the trick' },
          'The highest trump wins. If there is no trump, the highest card of the suit led wins.',
          { h: 'Three examples, with hearts as trump' },
          { cards: ['10c', '8h', '9h!', 'Ac'], caption: 'Clubs are led. The second player has none, and trumps. The third has none either, and must go over the 8. The fourth has to follow suit: the ace loses, and the 9 wins 35 points.' },
          { cards: ['Ad', '7d', '8s!'], caption: 'Your partner led the ace of diamonds and is winning. You have no diamond: you may throw the 8 of spades, even if you have trumps.' },
          { cards: ['Ks', '9h', '8h!'], caption: 'Your partner led a spade and an opponent trumped with the 9. You have no spade, and the 8 is your only trump: you must play it, although it can’t win.' },
          { h: 'Belote and rebelote' },
          'The king and queen of trump in the same hand are the <b>belote</b>, worth 20 points. Say “belote” when you play the first of them, and “rebelote” when you play the second, in either order. If you forget either word, you don’t get the points.',
          { cards: ['Kh!', 'Qh!'], caption: 'With hearts as trump: belote, then rebelote, 20 points' },
          'Either team can have it. No other combination of cards is worth anything.',
          { h: 'Table rules' },
          { ul: [
            'A card shown from your hand must be played, unless the opponents agree otherwise.',
            'You may look at the trick that was just turned over, but only once all four cards of the next one have been played, and before that one is turned over. You may never look back before playing your card.',
            'One player in each team keeps all the team’s tricks, in the order they were won.',
          ] },
        ],
      },
      {
        title: 'Counting the Points',
        newPage: true,
        text: [
          'Each team adds up the cards in its tricks. Whoever won the last trick adds <b>10 points</b>, called the “dix de der”. The two totals always make 162. Then a team that announced belote and rebelote adds its 20.',
          'Now compare the two totals, <b>belote included</b>.',
          { table: [
            ['The takers have more', 'Each team scores its own total.'],
            ['The takers have less', 'The takers score 0. The defenders score 162.'],
            ['Exactly the same', 'This is a “litige”, a dispute: see below.'],
            ['One team won all 8 tricks', 'This is a capot: the last trick is worth 100 instead of 10. That team scores 252, and the other 0.'],
            ['Belote and rebelote', 'The team that announced it always scores its 20, even if it failed or won no trick.'],
          ], heads: ['', 'Score'] },
          'So the takers need <b>82</b> points when nobody has the belote. When either team has it, they need <b>92</b>, counting their own 20 if the belote is theirs.',
          { h: 'The dispute' },
          'At 81 each, or 91 each with a belote, the defenders score their total now. The takers’ total waits, and goes to the team that wins the next deal: the takers of that deal if they succeed, or else their opponents.',
          { h: 'Examples' },
          { ul: [
            '<b>Saved by the belote.</b> The takers have 76 points in their tricks and the belote: 96. The defenders have 86. The takers score 96, the defenders 86.',
            '<b>Sunk by the belote.</b> The takers have 90 points. The defenders have 72 and the belote: 92. The takers score 0, and the defenders 162 + 20 = 182.',
            '<b>Failed, with a belote.</b> The takers have 60 points and the belote: 80. The defenders have 102. The takers keep only the 20 of the belote, and the defenders score 162.',
            '<b>A dispute.</b> It’s 81 each. The defenders score 81. In the next deal the takers win, 100 to 62: they score 100 + 81 = 181.',
          ] },
          { h: 'Winning' },
          'Add up the scores after each deal. The first team to have <b>1,000 points or more</b> at the end of a deal wins. If both get there in the same deal, the higher total wins. Still equal? Play another deal.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        text: [
          'These are common, but they only count if everyone agrees first:',
          { ul: [
            '<b>No shuffling:</b> the deck is shuffled only before the first deal, then just cut.',
            '<b>No dispute:</b> decide whether a tie means that the takers have succeeded or failed.',
            '<b>A dispute with the takers’ belote:</b> at 91 each, they score its 20 at once, and only their other 71 points wait.',
            '<b>Another dispute, or four passes, while points are waiting:</b> agree whether they go on waiting.',
            '<b>A forbidden card:</b> agree on the price of not following suit, or not trumping, when you could. The federation’s rules of play don’t set one.',
            '<b>Rounding:</b> each score goes to the nearest 10. 84 becomes 80, and 85 becomes 90.',
            '<b>King first:</b> the belote only counts if the king is played before the queen.',
            '<b>Declarations:</b> extra points for three, four or five cards in a row in one suit (20, 50, 100), or for four of a kind (jacks 200, 9s 150, aces, 10s, kings and queens 100). Only the team with the best one scores, and it scores all of its own.',
            '<b>No trump and all trump:</b> a player may also take with no trump suit, or with every suit ranked like trump.',
            '<b>A set number of deals:</b> the higher total after them wins. A deal where everyone passes twice doesn’t count.',
          ] },
        ],
      },
    ],
  },
}
