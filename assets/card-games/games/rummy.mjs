// Checked against: https://www.pagat.com/rummy/rummy.html, https://bicyclecards.com/how-to-play/rummy-rum, https://en.wikipedia.org/wiki/Rummy
// (its "Basic rummy", after Parlett). They differ on: melds in a turn (one: pagat; any number: Wikipedia, and Bicycle when going out), laying off
// before you have melded (allowed: pagat, Bicycle; not: Wikipedia), the ace (low: pagat, Bicycle; low or high: Wikipedia), going rummy (double:
// Bicycle; an option "most people" allow: pagat), and who deals next with two players (in turn: pagat; the winner: Bicycle). The stock is turned over
// without shuffling in all three. None fixes a target score: the players agree on it. English only: French rami has its own official rules.
export default {
  game: 'Rummy',
  cover: ['7c', '7d', '7s', '8s', '9s'],
  en: {
    title: 'Rummy',
    subtitle: 'For two to six players who are only one card away. They always are.',
    lead: 'Draw a card, lay down your sets and runs, throw a card away. Get rid of your whole hand first, and everyone else pays for what they kept.',
    players: '2 to 6, each for themselves',
    cards: '52 cards, no jokers',
    goal: 'The most points, over several deals',
    sections: [
      {
        title: 'Setting Up',
        text: [
          'This is basic rummy, also called straight rummy. Play and deal go to the left (clockwise).',
          { h: 'The cards' },
          'In every suit, from lowest to highest: ace, 2, 3, 4, 5, 6, 7, 8, 9, 10, jack, queen, king. <b>The ace is always low:</b> it goes before the 2, never after the king.',
          { h: 'How long you play' },
          'Before the first deal, agree on one of these: a score to reach (100 points is a good one), or a number of deals.',
          { h: 'The deal' },
          { ol: [
            'Choose the first dealer at random. The dealer shuffles.',
            'The dealer gives out the cards one at a time, face down, starting on the left.',
            'The dealer puts the next card face up on the table. It starts the <b>discard pile</b>. The rest of the deck goes beside it, face down: that is the <b>stock</b>.',
          ] },
          { table: [['2', '10'], ['3 or 4', '7'], ['5 or 6', '6']], heads: ['Players', 'Cards each'] },
          'After each deal, the player on the dealer’s left becomes the dealer. With two players, you take turns.',
        ],
      },
      {
        title: 'Sets and Runs',
        text: [
          'A group of cards that you can lay down is called a <b>meld</b>. There are two kinds.',
          { h: 'A set' },
          'Three or four cards of the same rank.',
          { cards: ['7s', '7d', '7c'], caption: 'A set of 7s' },
          { h: 'A run' },
          'Three or more cards that follow each other <b>in the same suit</b>.',
          { cards: ['4h', '5h', '6h', '|', 'Ac', '2c', '3c'], caption: 'Two runs' },
          'Queen, king, ace is not a run, and neither is king, ace, 2.',
          { cards: ['Qd', 'Kd', 'Ad', '|', '8s', '9s', '10c'], caption: 'Not runs: the ace is low, and the 10 is in another suit' },
          'A card belongs to one meld only. It can’t count in a set and a run at the same time.',
        ],
      },
      {
        title: 'Playing',
        text: [
          'The player on the dealer’s left starts. A turn always goes in this order:',
          { ol: [
            '<b>Draw.</b> You must take one card: the top card of the stock, or the top card of the discard pile. Don’t show a card from the stock.',
            '<b>Lay down melds,</b> if you have any and if you want to. Put them face up in front of you. You may lay down several in one turn.',
            '<b>Lay off,</b> if you can and if you want to (see below).',
            '<b>Discard.</b> Put one card from your hand face up on the discard pile. Your turn is over.',
          ] },
          { box: 'No putting it straight back', text: ['If you took the top card of the discard pile, you can’t discard that same card in the same turn. You can discard it in a later turn. A card from the stock can be discarded right away.'] },
          { h: 'Laying off' },
          'To lay off is to add cards from your hand to a meld that is already on the table, <b>yours or anyone else’s</b>. You may do it even if you haven’t laid down a meld yourself. You can lay off as many cards as you like in a turn.',
          'With the cards you add, the meld must still be a proper set or run.',
          { cards: ['3h!', '|', '4h', '5h', '6h', '|', '7h!'], caption: 'The 3 or the 7 of hearts can be added to this run, or both' },
          'Cards on the table don’t move. You can’t take one back, and you can’t shift one from a meld to another to make room for your own.',
          { h: 'You don’t have to' },
          'Laying down and laying off are never compulsory. You may keep a meld in your hand. But if someone else finishes first, it counts against you.',
          { h: 'When the stock runs out' },
          'The next player may still take the top card of the discard pile. If they don’t want it, they turn the whole discard pile face down, <b>without shuffling it</b>. It becomes the new stock, and they draw its top card. Their discard starts a new discard pile.',
        ],
      },
      {
        title: 'Going Out',
        text: [
          'You <b>go out</b> when you have no cards left. It can be by laying down a meld, by laying off, or by discarding. You don’t need a last card to discard.',
          'The deal stops at once. Nobody else can lay anything down, even cards that make a meld.',
          { h: 'Scoring' },
          'The other players count the cards left in their hands. Cards that would have made a meld count too.',
          { table: [['King, queen, jack', '10'], ['2 to 10', 'Their number'], ['Ace', '1']], heads: ['Card left in hand', 'Points'] },
          '<b>The player who went out scores the total</b> of everyone else’s cards. The others score nothing.',
          { cards: ['Kc', '5d', 'Ah', '|', '8h', '8s', '3c'], caption: '10 + 5 + 1 = 16, and 8 + 8 + 3 = 19: the winner scores 35' },
          { box: 'Going rummy', text: ['If you go out in a single turn, without having laid down or laid off any card earlier in the deal, you go <b>rummy</b>. Your score for the deal is <b>doubled</b>. In the example above, that makes 70 instead of 35.'] },
          { h: 'Winning' },
          'If you play to a score, the first player to reach it wins. Only one player scores in each deal, so two can’t get there together. If you play a number of deals, the highest total after the last one wins.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        text: [
          'Every family plays its own rummy. These are common, but they only count if everyone agrees first:',
          { ul: [
            '<b>One meld a turn:</b> you can lay down only one set or run in each turn.',
            '<b>Your own meld first:</b> you can’t lay off until you have laid down a meld yourself.',
            '<b>Ace high or low:</b> queen, king, ace is also a run. An ace left in hand then costs more: 11 or 15 points.',
            '<b>A last discard:</b> you can only go out by discarding your last card.',
            '<b>No double</b> for going rummy, or 10 extra points in place of the double.',
            '<b>Shuffling the discard pile</b> before it becomes the new stock.',
            '<b>Once through:</b> the deal ends when the stock runs out and the next player doesn’t want the discard. Everyone counts their hand, and the lowest wins the difference between their hand and each of the others.',
            '<b>Counting down:</b> each player scores the cards left in their own hand, as penalties. When someone reaches 100, the lowest score wins.',
          ] },
          'Two things to agree on, because the usual rules don’t say: what to do if you play a number of deals and the best totals are equal, and how many times the discard pile can be turned over. Without a limit, a deal where nobody gives in could last forever.',
          { h: 'Other games with the same name' },
          'In <b>500 rummy</b>, you can take several cards from the discard pile, and melds score points. <b>Gin rummy</b> is a game for two, where you keep your melds in your hand. French <b>rami</b>, with jokers and 51 points needed to open, is a different game as well. These rules don’t settle arguments about any of them.',
        ],
      },
    ],
  },
}
