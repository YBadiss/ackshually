// Rubicon piquet, the English club game: a partie of six deals, as in the laws of the Portland and Turf clubs (1882).
// Checked against: "The Laws of Piquet" with Cavendish's treatise (archive.org/details/lawsofpiquetadop00cave),
// https://www.pagat.com/notrump/piquet.html, https://parlettgames.uk/histocs/piqrules.html, https://en.wikipedia.org/wiki/Piquet,
// Hoyle's Games Modernized (gutenberg.org/ebooks/39445). In French, Ducale's booklet plays another game: 150 points, last trick 10.
// They differ on: whether the younger hand must exchange a card (yes: laws, pagat, en; no: Parlett; here: yes),
// the 10 for the cards counting toward a pique (no: laws, pagat; yes: en; here: no), the cards left in the stock by the younger hand
// (both may see them or neither: laws, Parlett), a tie after six deals (one more deal each: laws, pagat, Parlett), who deals first
// (higher cut chooses: laws, pagat, Hoyle; lower cut deals: Parlett), and scoring a better combination after calling a small one
// (no: pagat; allowed if the small one couldn't be beaten: laws; here: agree first).
// The worked deal is ours; its 32 cards, tricks and scores were checked with a script.
export default {
  game: 'Piquet',
  cover: ['10h', 'Jh', 'Qh', 'Kh', 'Ah'],
  en: {
    title: 'Piquet',
    subtitle: 'For two players who like to talk before they fight.',
    lead: 'Swap cards, boast about your hand, then play it out. Six deals make a game, and finishing under 100 points is an expensive habit.',
    players: '2',
    cards: '32 cards, from 7 to ace',
    goal: 'The most points after six deals',
    sections: [
      {
        title: 'Setting Up',
        text: [
          { h: 'The cards' },
          'Take a standard deck and remove the jokers and everything from 2 to 6. That leaves eight cards in each suit. There are no trumps.',
          { cards: ['As', 'Ks', 'Qs', 'Js', '10s', '9s', '8s', '7s'], caption: 'Every suit, from strongest to weakest' },
          { h: 'A partie' },
          'A game is called a <b>partie</b>. It lasts six deals, and the players take turns to deal, so each deals three times. Each player cuts a card: the higher one chooses who deals first. Deal first if you can, because the last deal is better played as the non-dealer.',
          'In each deal the non-dealer is the <b>elder hand</b> and the dealer is the <b>younger hand</b>. The elder hand goes first in everything, which is a real advantage.',
          { h: 'The deal' },
          { ol: [
            'The dealer shuffles and the elder hand cuts.',
            'Give 12 cards each, face down, two at a time or three at a time, starting with the elder hand. Keep to the same way for the whole partie.',
            'Put the last 8 cards face down between the players. They are the <b>stock</b>.',
          ] },
          { h: 'A blank hand' },
          'A hand dealt with no king, queen or jack is a <b>blank</b>, or carte blanche. It scores <b>10 points</b>, before anything else in the deal. Say so as soon as you see it, and show it by counting the cards face up on the table once your opponent has discarded. An elder hand with a blank first says how many cards they will exchange, so that the younger hand can discard before seeing it.',
        ],
      },
      {
        title: 'The Exchange',
        text: [
          'Each player now tries to improve their hand, once. Put your discards face down in front of you <b>before</b> you take any new cards, then take as many from the top of the stock. You always end with 12 cards.',
          { ul: [
            '<b>The elder hand</b> exchanges first: at least 1 card, at most 5. If you take fewer than 5, say how many. You may look at the ones you left of your five, without showing them.',
            '<b>The younger hand</b> exchanges next: at least 1 card, at most all that are left. That is 3 if the elder hand took 5, and more if the elder hand took fewer.',
          ] },
          'If the younger hand leaves cards in the stock, they choose, after the elder hand’s first lead and before playing to it: both players look at those cards, or nobody does.',
          'You may look back at your own discards at any time. Once you have taken up a card from the stock, you can’t change what you discarded.',
        ],
      },
      {
        title: 'The Calls',
        text: [
          'Before a card is played, the hands are compared in three ways, in this order: point, sequence, set. In each one, <b>only the better hand scores</b>.',
          { table: [
            ['Point', 'The most cards in one suit', '1 for each card'],
            ['Sequence', 'The longest run in one suit, three cards at least', '3 cards: 3, 4 cards: 4, 5 cards: 15, 6 cards: 16, 7 cards: 17, 8 cards: 18'],
            ['Set', 'Three or four aces, kings, queens, jacks or 10s', 'Three: 3, four: 14'],
          ], heads: ['Call', 'What it is', 'Points'] },
          'The runs also have French names: tierce, quart, quint, sixième, septième and huitième. Three of a kind is a <b>trio</b>, four a <b>quatorze</b>. Sets of 9s, 8s or 7s count for nothing.',
          { h: 'How to call' },
          'The elder hand says what they have, and the younger hand answers.',
          { ul: [
            '<b>“Good”</b>: the younger hand can’t match it. The elder hand scores.',
            '<b>“Not good”</b>: the younger hand has better, and will score it a little later.',
            '<b>“Equal”</b>: they have the same so far. Compare as below. If it is still equal, <b>nobody</b> scores in that category.',
          ] },
          { table: [
            ['Point', 'Add up the cards of the suit: ace 11, king, queen, jack and 10 are 10 each, 9, 8 and 7 their number. The higher total is better. You still score only 1 for each card.'],
            ['Sequence', 'The one with the higher top card is better.'],
            ['Set', 'Four of a kind beat any three. Otherwise, the higher rank is better.'],
          ], heads: ['', 'If they have the same length'] },
          { cards: ['Ks', 'Qs', 'Js', '8s', '7s', '|', 'Ad!', 'Kd!', 'Qd!', '9d!', '8d!'], caption: 'Two points of five. Spades make 10 + 10 + 10 + 8 + 7 = 45, diamonds 11 + 10 + 10 + 9 + 8 = 48: diamonds are better, and score 5.' },
          'In sequences and in sets, the player with the best one <b>also scores all their others</b>. The opponent scores none of theirs, however good. In point, only one suit counts.',
          'The same card can count in all three categories.',
          { h: 'Who scores when' },
          { ol: [
            'The elder hand adds up everything that was good, and says the total.',
            'The elder hand leads to the first trick, and adds 1 for it.',
            'Before playing to that trick, the younger hand names and scores everything they have that is good. After that, a forgotten call is lost.',
          ] },
          'Your opponent may ask to see any cards you scored for, or that were equal.',
          { box: 'You may keep quiet', text: ['Nobody has to call everything. You may hide a combination, or call a smaller one, to keep your opponent guessing. Until your opponent has answered, you may still correct a call that was too small. If the elder hand calls nothing in a category, the younger hand scores what they have in it.'] },
        ],
      },
      {
        title: 'Playing the Tricks',
        text: [
          'The elder hand leads any card. The other player must <b>follow suit</b> if they can, and may otherwise play anything. The higher card of the suit led wins. You don’t have to win a trick. The winner leads to the next one.',
          'Keep your running total for the deal, and say it out loud as you score:',
          { table: [
            ['You lead to a trick', '1'],
            ['You win a trick that your opponent led to', '1'],
            ['You win the last trick', '1 more'],
            ['You win more tricks than your opponent (7 to 11)', '10, “for the cards”'],
            ['You win all 12 tricks', '40, for a <b>capot</b>, instead of the 10'],
          ], heads: ['', 'Points'] },
          'With six tricks each, nobody scores for the cards. Either player may look through the tricks already played.',
          { h: 'Repique: 60 more' },
          'You score <b>60 points more</b> if you reach 30 or more with your calls alone, before your opponent scores anything. Either player can do it.',
          'To see who scored first, count the calls of both hands in this order, whoever spoke first: <b>blank, point, sequences, sets</b>. Points made in the tricks come after all of them.',
          { cards: ['Ah', 'Kh', 'Qh', 'Jh', '10h', '|', 'Ad', 'Ac', 'As'], caption: 'Point 5, quint 15, four aces 14: that’s 34. If all of it is good and there is no blank against it, the repique makes it 94.' },
          'Suppose the elder hand has 33 points in sequences and sets, but the younger hand has the better point. Point comes before sequences, so the younger hand scored first, and there is no repique.',
          { h: 'Pique: 30 more' },
          'The elder hand scores <b>30 points more</b> for reaching 30 with calls and tricks together, before the younger hand scores anything. With 24 in calls, the sixth lead in a row makes 30, and then 60.',
          'The younger hand can never make a pique: the elder hand’s first lead always scores before it. The 10 for the cards and the 40 for a capot come last of all, and don’t help to reach 30. You can’t score a pique and a repique in the same deal.',
          'An equal call scores nothing, so it doesn’t spoil a pique or a repique.',
        ],
      },
      {
        title: 'A Deal from Start to Finish',
        text: [
          'Rose deals, so Basil is the elder hand. These are the hands as they were dealt.',
          { cards: ['Ah', 'Kh', 'Qh', '10h', '7h', 'Ks', '8s', '7s', 'Kc', '8c', '7c', '7d'], caption: 'Basil, the elder hand' },
          { cards: ['9h', '8h', 'As', 'Qs', 'Js', '10s', 'Ac', 'Qc', 'Ad', 'Kd', '10d', '8d'], caption: 'Rose, the younger hand' },
          '<b>The exchange.</b> Basil keeps his hearts and his kings. He discards the 8 and 7 of spades, the 8 and 7 of clubs and the 7 of diamonds, and takes five cards: the jack of hearts, the 9 of spades, the jack of clubs, and the queen and jack of diamonds. Rose discards the 9 and 8 of hearts and the 8 of diamonds. She takes the last three: the 10 and 9 of clubs and the 9 of diamonds.',
          { cards: ['Ah', 'Kh', 'Qh', 'Jh', '10h', '7h', 'Ks', '9s', 'Kc', 'Jc', 'Qd', 'Jd'], caption: 'Basil plays with these' },
          { cards: ['As', 'Qs', 'Js', '10s', 'Ac', 'Qc', '10c', '9c', 'Ad', 'Kd', '10d', '9d'], caption: 'Rose plays with these' },
          { h: 'The calls' },
          { table: [
            ['“Point of six.”', '“Good.”', 'Basil scores 6 for his hearts.'],
            ['“A quint.”', '“Good.”', 'Basil scores 15 for ace to 10 of hearts.'],
            ['“Three kings.”', '“Not good.”', 'Rose has three aces.'],
          ], heads: ['Basil', 'Rose', ''] },
          'Basil has 6 + 15 = 21. He leads the ace of hearts: 22. Now Rose scores: three aces, 3, and her three 10s too, 3. She has 6. Basil can’t score for his three jacks, because Rose had the best set.',
          { h: 'The tricks' },
          { table: [
            ['1 to 6', 'Basil leads his six hearts and wins them all. Rose has none. She throws the 10 and 9 of clubs, the 10 and 9 of diamonds, and the jack and 10 of spades.', '27', '6'],
            ['7', 'Basil leads the queen of diamonds: 1. Rose’s king wins it: 1.', '28', '7'],
            ['8 to 10', 'Rose leads the aces of diamonds, spades and clubs, and wins all three.', '28', '10'],
            ['11', 'Rose leads the queen of spades: 1. Basil’s king wins it: 1.', '29', '11'],
            ['12', 'Basil leads the king of clubs, and it beats the queen: 1, and 1 for the last trick.', '31', '11'],
          ], heads: ['Tricks', '', 'Basil', 'Rose'] },
          'Basil won eight tricks and Rose four, so he adds 10 for the cards. <b>Basil scores 41 and Rose 11.</b>',
          'Basil did get past 30 in play, but that is no pique: Rose had already scored for her aces.',
        ],
      },
      {
        title: 'Winning the Partie',
        text: [
          'Write down both scores after every deal. After six deals, the player with the higher total wins the partie. What they win depends on whether the loser got to 100, the <b>rubicon</b>.',
          { ul: [
            '<b>The loser has 100 or more:</b> the winner gets the difference between the two totals, plus 100.',
            '<b>The loser has less than 100:</b> the winner gets the two totals added together, plus 100. This is so even if the winner has less than 100 too.',
          ] },
          { table: [
            ['132 to 104', '132 − 104 + 100', '128'],
            ['132 to 96', '132 + 96 + 100', '328'],
            ['98 to 90', '98 + 90 + 100', '288'],
          ], heads: ['Final totals', '', 'The winner gets'] },
          'If the totals are equal after six deals, each player deals once more. Still equal? The partie is a draw.',
          { h: 'When something goes wrong' },
          { ul: [
            '<b>One card too many or too few in the deal:</b> the elder hand may ask for a new deal, before taking any card from the stock. If more than one card is wrong, deal again.',
            '<b>A card shown while dealing:</b> if it belonged to the elder hand or the stock, the elder hand may ask for a new deal. If it was the dealer’s own, play on.',
            '<b>Too many cards after the exchange:</b> that player scores nothing in this deal, though their calls can still beat the opponent’s.',
            '<b>Too few cards after the exchange:</b> play on. The opponent wins the tricks for which there is no card left.',
            '<b>Not following suit when you could:</b> take back the wrong card and every card played after it, and play on from there.',
            '<b>Scoring for a call you don’t have:</b> you may correct it until the younger hand has played to the first trick. After that, you score nothing in this deal, and the opponent scores whatever they have that is good.',
          ] },
        ],
      },
      {
        title: 'Settle It Before You Deal',
        newPage: true,
        text: [
          'Piquet is five centuries old, and has collected a few versions. These only count if you both agree first:',
          { ul: [
            '<b>Playing to 100:</b> piquet au cent. No six deals and no rubicon: the first to reach 100 points wins. Agree whether play stops at once.',
            '<b>A younger hand who stands pat:</b> the younger hand may keep all 12 cards and exchange none.',
            '<b>Cards toward a pique:</b> the elder hand counts the 10 for the cards on winning the seventh trick, and it can help to reach 30.',
            '<b>A short partie:</b> four deals instead of six, with the first and the last counting double.',
            '<b>Carte rouge:</b> 20 points when every card in your hand is part of a call that scores.',
            '<b>A bigger last trick:</b> 10 points instead of 1.',
            '<b>Calling small:</b> decide whether someone who called a small combination, and was told it was good, may then score a better one they kept quiet about. The old club laws and modern descriptions don’t agree.',
          ] },
        ],
      },
    ],
  },
}
