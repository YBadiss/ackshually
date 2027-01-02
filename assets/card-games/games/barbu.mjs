// Checked against: https://www.pagat.com/compendium/barbu.html (Nick Wedd's bridge players' version), https://en.wikipedia.org/wiki/Barbu_(card_game),
//   Jeff Goldsmith's San Francisco rules (https://www.jeff-goldsmith.com/games/sfbarbu.html), Tom Carmichael's page (archived:
//   http://www.fragment.com/~tomc/barbu.html), https://fr.wikipedia.org/wiki/Barbu_(jeu), Ducale's French sheet
// We took the version of pagat and Wikipedia: 7 contracts, 28 deals, doubling, scores that add up to 0. They differ on:
//   - who deals: the player on the declarer's right (pagat; Ducale agrees), or the declarer (Wikipedia, Carmichael). We took pagat's.
//   - scores: barbu -20, dominoes 45/20/5/-5 (pagat, Wikipedia); barbu -15, dominoes 40/20/10/-10 (Goldsmith, Carmichael). Both add to 0.
//   - no doubles in a negative contract: played all the same (pagat), or shared out without playing (Wikipedia; a variation in pagat).
// A forgotten compulsory double and a tie at the end: in none of them.
// The French game (Ducale, fr.wikipedia): no doubling, a "salad," other scores: last section.
export default {
  game: 'Barbu',
  cover: ['Qs', 'Kh', '2c', 'Ah', 'Qd'],
  en: {
    title: 'Barbu',
    subtitle: 'Seven games in one, and a king of hearts nobody wants to meet.',
    lead: 'Everyone chooses each of the seven contracts once. In five you avoid points, in two you win them, and in all of them you can bet against your friends.',
    players: '4, each for themselves',
    cards: '52 cards, no jokers',
    goal: 'The highest score after 28 deals',
    sections: [
      {
        title: 'Setting Up',
        text: [
          '“Barbu” is French for “bearded”: it’s the king of hearts, for his beard. In each suit, the cards rank from high to low: ace, king, queen, jack, 10, 9, 8, 7, 6, 5, 4, 3, 2.',
          { h: 'The declarer' },
          'In each deal one player is the <b>declarer</b>: they look at their cards, then choose the contract that everyone will play. Draw cards to choose the first declarer. The highest card gets it.',
          { ul: [
            'The same player is the declarer for <b>seven deals in a row</b>, and must choose each of the seven contracts <b>once</b>, in any order.',
            'Then the player on their left is the declarer for seven deals, and so on. The game has 28 deals.',
          ] },
          { h: 'Each deal' },
          { ol: [
            'The player on the declarer’s <b>right</b> shuffles and deals all the cards, one at a time: 13 each. The player across from the declarer cuts.',
            'The declarer announces the contract.',
            'The others may double, in turn (see “Doubling”).',
            'The declarer plays first. Play goes to the left.',
          ] },
        ],
      },
      {
        title: 'The Five Negative Contracts',
        text: [
          'In these, you lose points for what you win in <b>tricks</b>. There is no trump suit.',
          { ul: [
            'The declarer leads a card to the first trick. The others play one card each.',
            'You <b>must follow suit</b>: play a card of the suit that was led, if you have one. If you don’t, play anything.',
            'The highest card of the suit that was led wins the trick. The winner takes the cards and leads to the next one.',
          ] },
          { table: [
            ['No tricks', 'Each trick: −2', '−26'],
            ['No hearts', 'Each heart: −2. The ace of hearts: −6', '−30'],
            ['No queens', 'Each queen: −6', '−24'],
            ['No king of hearts (barbu)', 'The king of hearts: −20', '−20'],
            ['No last two', 'The 12th trick: −10. The 13th trick: −20', '−30'],
          ], heads: ['Contract', 'What it costs', 'In all'] },
          'The points go to the player who wins the trick, not to the one who played the card.',
          { h: 'Leading hearts' },
          'In <b>no hearts</b> and <b>no king of hearts</b>, you can’t lead a heart unless you have nothing but hearts left. In the other contracts you can lead anything.',
          { h: 'What stays in sight' },
          'In no hearts, keep the hearts you win face up in front of you. In no queens, do the same with the queens. Everyone can then see who has what.',
          'In no queens, stop after the trick in which the fourth queen is taken. In no king of hearts, stop after the trick with the king. Nothing else can change the score.',
          { cards: ['9d', '4d', 'Kh!', 'Jd'], caption: 'No king of hearts. A 9 of diamonds is led, and the third player has no diamonds: out goes the king. The jack wins the trick, and loses 20' },
        ],
      },
      {
        title: 'Trumps',
        text: [
          'The first positive contract: each trick is worth <b>+5</b> to the player who wins it, +65 in all. The declarer names a trump suit with the contract, then leads any card.',
          'The highest trump wins the trick. If there is no trump in it, the highest card of the suit that was led wins. You must follow suit. There are two more rules:',
          { ul: [
            '<b>If a trump is led,</b> you must play a trump that is higher than all those in the trick. If you can’t, play any trump you have. With no trumps, play anything.',
            '<b>If another suit is led and you have none of it,</b> you must play a trump, and one that is higher than any trump already in the trick. If you can’t beat it, or have no trump, play anything. You don’t have to play a lower trump.',
          ] },
          { cards: ['8h', '6s', '|', 'Js!', '4s', 'Kd'], caption: 'Spades are trumps. Left, the trick. Right, your hand: no hearts, so you must play the jack' },
          'Without the jack, you couldn’t beat the 6 of spades. You could then play the 4 or the king, as you like.',
        ],
      },
      {
        title: 'Dominoes',
        text: [
          'The second positive contract isn’t played in tricks. It’s a race to get rid of your cards.',
          'The declarer chooses a <b>starting rank</b> with the contract: “dominoes from the 9.” They don’t need to have one. Then, in turn, starting with the declarer, each player puts one card face up on the table. It must be:',
          { ul: [
            'a card of the starting rank, which begins a new row for its suit; or',
            'a card that goes at either end of a row: the same suit, one rank higher or lower.',
          ] },
          { cards: ['8h!', '9h', '|', '9s', '10s', 'Js!'], caption: 'From the 9: the 8 or the 10 of hearts can go here, the 8 or the jack of spades there, and the other two 9s' },
          'Every suit has to start from the chosen rank. The ace is high, after the king, and each row ends with the 2 on the other side.',
          '<b>If you can play, you must</b>, even if it helps the others. If you can’t, say so, and the turn passes.',
          'When someone has no cards left, the others go on until everyone is out:',
          { table: [['+45', '+20', '+5', '−5']], heads: ['First out', 'Second', 'Third', 'Last'] },
        ],
      },
      {
        title: 'Doubling',
        text: [
          'A double is a side bet between two players: “I will do better than you in this deal.” It comes after the contract is announced, with the trump suit or the starting rank, and before the first card.',
          { ol: [
            'The player on the declarer’s left speaks first, then the others in turn, and the declarer last. Everyone speaks <b>once</b>.',
            'On your turn, you may double one opponent, several, all of them, or none.',
            'The declarer may double only players who have doubled the declarer.',
            'If you double someone who has already doubled you, it’s a <b>redouble</b>, and the bet counts twice.',
          ] },
          'Two words save time: “maximum” means that you double, or redouble, everyone you can. “Pass” means nobody.',
          { ul: [
            '<b>In trumps and dominoes,</b> you can double only the declarer, not the other players.',
            '<b>Compulsory doubles:</b> in each series of seven deals, every player must double the declarer at least twice. Keep count.',
          ] },
          { h: 'Scoring the doubles' },
          'First write down what each player scored in the contract. Then take each pair of players in turn, and look at the difference between their two scores:',
          { table: [
            ['Neither doubled the other', 'Nothing'],
            ['One doubled the other', 'The better score gains the difference, the other loses it'],
            ['Each doubled the other', 'The better score gains twice the difference, the other loses it'],
          ], heads: ['Between two players', 'What changes hands'] },
          'The better score is the higher one: −4 is better than −6. It doesn’t matter who doubled. If you double someone and they do better, you pay.',
        ],
      },
      {
        title: 'An Example',
        text: [
          'Ann is the declarer and chooses <b>no tricks</b>. Ben, on her left, doubles Ann and Dee. Cal doubles Ann. Dee passes. Ann redoubles Cal, but not Ben.',
          'Ann wins 2 tricks, Ben 3, Cal 1 and Dee 7. At −2 each, that makes −4, −6, −2 and −14.',
          { table: [
            ['Ann and Ben', 'Doubled once', '2', 'Ann +2, Ben −2'],
            ['Ann and Cal', 'Redoubled', '2, twice: 4', 'Cal +4, Ann −4'],
            ['Ben and Dee', 'Doubled once', '8', 'Ben +8, Dee −8'],
          ], heads: ['Pair', '', 'Difference', 'Side bet'] },
          { table: [
            ['Tricks', '−4', '−6', '−2', '−14'],
            ['Side bets', '+2 −4', '−2 +8', '+4', '−8'],
            ['Total', '−6', '0', '+2', '−22'],
          ], heads: ['', 'Ann', 'Ben', 'Cal', 'Dee'] },
          'To check, add the four totals: −6 + 0 + 2 − 22 = −26, the value of the contract. Side bets never change that sum.',
          { h: 'Winning' },
          'After 28 deals, the player with the highest total wins. The seven contracts cancel out: −130 for the negative ones, +130 for the positive ones. So at the end of each series, and of the game, the four scores must <b>add up to 0</b>. If they don’t, look for a mistake.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        text: [
          'These are common, but they only count if everyone agrees first:',
          { ul: [
            '<b>The declarer deals</b> their own seven deals.',
            '<b>A turn each:</b> the declarer changes after every deal, not every seven.',
            '<b>Other scores:</b> −15 for the king of hearts, and +40, +20, +10 and −10 for dominoes. The total is still 0.',
            '<b>No doubles, no play:</b> if nobody doubles in a negative contract, don’t play it. Each opponent of the declarer takes a third of the points: −10 in no hearts and no last two, −9 in no tricks (and +1 for the declarer), −8 in no queens, −7 in no king of hearts (and +1).',
            '<b>Ace low in dominoes:</b> the rows go from ace to king.',
            '<b>No duty to trump:</b> if you can’t follow suit in trumps, play anything.',
            '<b>Ravage city:</b> an eighth contract. The player with the most cards of any one suit loses 24, or 36, so the total is no longer 0.',
          ] },
          { h: 'The simple French game' },
          'In France, barbu is often played without doubling, with 32 cards, from 7 to ace, or with 52. One version with 52 cards costs 10 a trick, 10 a heart, 20 a queen, 80 for the king of hearts, and 30 and 50 for the last two tricks. Then comes the <b>salad</b>, where all of that counts at once, and the <b>réussite</b>, a kind of dominoes.',
          'The usual rules leave two things open. Agree first on what happens to a player who hasn’t made their two compulsory doubles, and on who wins a tie.',
        ],
      },
    ],
  },
}
