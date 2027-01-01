// Checked against: https://www.pagat.com/exact/ohhell.html, https://bicyclecards.com/how-to-play/oh-pshaw, https://en.wikipedia.org/wiki/Oh_hell,
// https://www.dummies.com/article/play-card-game-oh-hell-233014, https://officialgamerules.org/game-rules/oh-hell/
// They differ on: a missed bid (1 point a trick: pagat's most widespread way, Wikipedia, officialgamerules; nothing: Bicycle, pagat's simplest way),
// the hook (pagat, dummies, British and Australian rules in Wikipedia; not in Bicycle; optional in officialgamerules), and the order of the deals (down
// then up: pagat, dummies, Wikipedia; only up: Bicycle). A tie: more deals of the largest size (dummies, an option in pagat). A bid out of turn:
// dummies. Changing a bid: pagat. English only.
export default {
  game: 'Oh Hell',
  cover: ['Ad', '3c', 'Ks', '2h', 'Jd'],
  en: {
    title: 'Oh Hell',
    subtitle: 'For three to seven players. You’ll say the name of the game quite often.',
    lead: 'Say exactly how many tricks you’ll win. One too few is a failure, and so is one too many. And the rules make sure that somebody will be wrong.',
    players: '3 to 7, each for themselves',
    cards: '52 cards, no jokers',
    goal: 'The highest score after the last deal',
    sections: [
      {
        title: 'Setting Up',
        text: [
          'Everyone plays alone. Play and deal go to the left (clockwise). Choose someone to write down the bids and the scores.',
          { h: 'The cards' },
          'In every suit, from highest to lowest: ace, king, queen, jack, 10, 9, 8, 7, 6, 5, 4, 3, 2.',
          { h: 'Fewer cards, then more' },
          'The number of cards changes with each deal. It goes down by one each time until everyone has a single card. Then it goes up by one each time, back to where it started. Then the game is over.',
          { table: [['3, 4 or 5', '10', '10 down to 1, then 2 up to 10', '19'], ['6', '8', '8 down to 1, then 2 up to 8', '15'], ['7', '7', '7 down to 1, then 2 up to 7', '13']], heads: ['Players', 'First deal', 'Cards each', 'Deals'] },
          'There is only one deal with a single card.',
          { h: 'The deal' },
          { ol: [
            'Each player draws a card. The highest deals first. If the highest are equal, those players draw again.',
            'The dealer shuffles, someone cuts, and the dealer gives out the right number of cards, one at a time, face down.',
            'The dealer turns the next card face up. Its suit is the <b>trump suit</b> for this deal. This card belongs to nobody. It stays on top of the cards that are left, and none of them are used.',
          ] },
          'After each deal, the player on the dealer’s left becomes the dealer.',
        ],
      },
      {
        title: 'Bidding',
        text: [
          'Starting on the dealer’s left, each player says one number: how many tricks they will win in this deal. The dealer speaks last.',
          { ul: [
            'You can’t pass, but you can bid <b>zero</b>. Then you have to win no tricks at all.',
            'You can change your bid only until the next player has bid.',
            'If you bid before your turn, your bid stands. If the dealer does, it doesn’t count, and the dealer bids again at the end.',
          ] },
          { box: 'The hook', text: [
            'The bids must <b>never add up to the number of tricks</b> in the deal. As the last to bid, the dealer is the one who has to make sure of it: one number may be forbidden.',
            'With 5 cards each, there are 5 tricks. If the others bid 2, 1 and 0, that makes 3, so the dealer can’t bid 2. Any other number is fine.',
          ] },
          'If the others have already bid more than the number of tricks, the dealer can bid anything.',
          'The hook counts in the deal with a single card too. If the bids before the dealer add up to 0, the dealer must bid 0. If they add up to 1, the dealer must bid 1.',
        ],
      },
      {
        title: 'Playing',
        text: [
          'The player on the dealer’s left leads the first trick, with any card, trumps included. Then, in turn:',
          { ul: [
            'You must <b>follow suit</b> if you can. If you can’t, play any card: a trump or not.',
            'The highest trump wins the trick. With no trump in it, the highest card of the suit led wins.',
            'The winner leads the next trick.',
          ] },
          { cards: ['9s', 'As', '3d!', 'Ks'], caption: 'Diamonds are trumps and spades were led: the 3 of diamonds wins the trick' },
          'Keep your tricks apart, so that everyone can count them. Anyone may ask at any time what a player has bid and how many tricks they have won.',
        ],
      },
      {
        title: 'Scoring',
        text: [
          'After each deal, every player scores:',
          { ul: [
            '<b>1 point for each trick</b> they won, whatever they bid; and',
            '<b>10 more points</b> if they won exactly the number they bid.',
          ] },
          'Nobody ever loses points. A bid of zero that succeeds is worth 10.',
          { table: [['Ana', '2', '2', '12'], ['Ben', '1', '2', '2'], ['Chloe', '0', '0', '10'], ['Dev (dealer)', '1', '1', '11']], heads: ['Player', 'Bid', 'Won', 'Points'] },
          'In this deal with 5 cards each, the bids add up to 4, so one of the 5 tricks had to go to someone who didn’t want it: Ben.',
          { h: 'Winning' },
          'After the last deal, the <b>highest total</b> wins. If the highest are equal, play another deal with the largest number of cards. Everyone plays in it, and anyone can win. Do it again until one player alone is first.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        text: [
          'This game has almost as many versions as names: Oh Pshaw, Blackout, Up and Down the River, Contract Whist, Nomination Whist. These ways are common, but they only count if everyone agrees first:',
          { ul: [
            '<b>Nothing for a miss:</b> a player who misses their bid scores 0, even for the tricks they won.',
            '<b>Losing points:</b> a bid that succeeds is worth 10 points a trick, or 10 for zero. A bid that fails costs 10 points for each trick too many or too few.',
            '<b>A cheaper zero:</b> a bid of zero that succeeds is worth 5 points, or 5 plus the number of cards each player was dealt.',
            '<b>No hook:</b> the dealer can bid anything, so everyone could be right.',
            '<b>Up, then down:</b> start with one card, go up to the largest number, and come back down to one.',
            '<b>A shorter game:</b> only down, or only up. Or start with 7 cards, however many you are.',
            '<b>All the cards:</b> with four players, start with 13 cards each. With no card left to turn up, that deal has no trumps.',
            '<b>Trumps in order:</b> no card is turned up. The suits take turns in an order you choose.',
            '<b>All at once:</b> everyone shows their bid on their fingers at the same moment. There is no hook then.',
          ] },
          'One more thing to agree on, because the usual rules don’t say: the penalty for a player who didn’t follow suit when they could.',
        ],
      },
    ],
  },
}
