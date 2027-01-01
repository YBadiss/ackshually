// Skat by the International Skat Order (ISkO), shared by the German association DSkV and the international one, ISPA.
// Checked against: the ISkO itself, in German, edition of November 2018, the one DSkV still offers in January 2027
// (https://dskv.de/app/uploads/sites/18/2020/08/ISKO.pdf; no later edition found), and https://www.pagat.com/schafk/skat.html.
// The two agree. In the last section: kontra, ramsch, bock rounds, giving up and the older values, which the ISkO doesn't have (pagat), and
// the tournament scoring, from the ISkO's competition rules. A game ends after an agreed number of rounds: the ISkO sets none
// (pagat: 36 deals at a table of three in tournaments). "Matadors" are "Spitzen" in the ISkO.
// The bid list was computed from the base values and compared with the ISkO's table (page 44).
export default {
  game: 'Skat',
  cover: ['Jd', 'Jh', 'Js', 'Jc', 'Ac'],
  en: {
    title: 'Skat',
    subtitle: 'Three players, four jacks, and a little arithmetic before breakfast.',
    lead: 'Bid for the right to play alone against the other two. Two hidden cards may save you, or sink you.',
    players: '3, or 4 with the dealer sitting out',
    cards: '32 cards, from 7 to ace',
    goal: 'The most points after the last round',
    sections: [
      {
        title: 'The Game in Short',
        text: [
          'In every deal, one player, the <b>declarer</b>, plays alone against the two others, the <b>defenders</b>. The auction decides who. Two cards lie face down in the middle: they are the <b>skat</b>, and they belong to the declarer.',
          'Keep two kinds of points apart. <b>Card points</b> are in the tricks: there are 120, and a declarer usually needs 61 of them to win. <b>Game points</b> are what you bid and what goes on the score sheet.',
          { h: 'The cards' },
          'Take a standard deck and remove the jokers and everything from 2 to 6. German decks have acorns for clubs, leaves for spades, hearts, and bells for diamonds, with the ober for the queen and the unter for the jack.',
          { table: [['11', '10', '4', '3', '2', '0']], heads: ['Ace', '10', 'King', 'Queen', 'Jack', '9, 8, 7'] },
          { h: 'The deal' },
          { ol: [
            'Draw for the first dealer. The deal then passes to the left. Everything goes clockwise.',
            'The dealer shuffles, and the player on the right cuts, leaving at least four cards in each part.',
            'Starting on the left, the dealer gives each player 3 cards, puts 2 cards face down in the middle for the skat, then gives each player 4 cards, and then 3.',
          ] },
          'Everyone has 10 cards. The player on the dealer’s left is <b>forehand</b>, the next one <b>middlehand</b>, and the last one <b>rearhand</b>. With three players, rearhand is the dealer. With four, the dealer takes no cards and sits this deal out.',
        ],
      },
      {
        title: 'The Three Kinds of Game',
        text: [
          'The declarer chooses one after the auction. It decides which cards are trumps.',
          { h: 'Suit games' },
          'One suit is trumps, and <b>the four jacks are trumps too</b>, above all the others. They always rank clubs, spades, hearts, diamonds. That makes 11 trumps.',
          { cards: ['Jc!', 'Js!', 'Jh!', 'Jd!', 'Ah', '10h', 'Kh', 'Qh', '9h', '8h', '7h'], caption: 'The trumps in a hearts game, from strongest to weakest' },
          { cards: ['As', '10s', 'Ks', 'Qs', '9s', '8s', '7s'], caption: 'Each of the other suits, from strongest to weakest. The jack is missing: it is a trump.' },
          { h: 'Grand' },
          'Only the four jacks are trumps, in the same order. All four suits rank ace, 10, king, queen, 9, 8, 7.',
          'In suit games and in grand, the declarer wins with <b>61 card points or more</b>, counting the skat. The defenders need 60 between them.',
          { h: 'Null' },
          'There are no trumps, and the declarer must <b>lose every trick</b>. Card points don’t matter. The jack and the 10 go back to their usual places:',
          { cards: ['As', 'Ks', 'Qs', 'Js', '10s', '9s', '8s', '7s'], caption: 'Every suit in a null game, from strongest to weakest' },
        ],
      },
      {
        title: 'What a Game Is Worth',
        text: [
          'You need this before you can bid. In suit games and grand, <b>multiply the base value by the number of steps</b>.',
          { table: [['9', '10', '11', '12', '24']], heads: ['Diamonds', 'Hearts', 'Spades', 'Clubs', 'Grand'] },
          { h: 'Matadors' },
          'The first steps come from the top trumps. Look at the jack of clubs, and go down the order of trumps without a gap.',
          { ul: [
            '<b>If you have the jack of clubs,</b> count how many top trumps you have in an unbroken row. You play <b>with</b> that many.',
            '<b>If you don’t,</b> count how many top trumps are missing before the first one you have. You play <b>against</b> (or without) that many. It is worth just as much.',
          ] },
          { cards: ['Jc!', 'Js!', 'Jd', 'Ah', '|', 'Jd', 'Ah', '10h', 'Kh'], caption: 'In a hearts game: on the left, with 2, because the jack of hearts is missing. On the right, against 3.' },
          'The two cards of the skat count as the declarer’s, even if nobody has looked at them. In a suit game the row can run on past the jacks, up to 11. In grand it stops at 4.',
          { h: 'The other steps' },
          { table: [
            ['Game', '1', 'Always, won or lost'],
            ['Hand', '1', 'The declarer didn’t pick up the skat'],
            ['Schneider', '1', 'One side has 30 card points or fewer'],
            ['Schneider announced', '1', 'Hand games only'],
            ['Schwarz', '1', 'One side has no trick at all'],
            ['Schwarz announced', '1', 'Hand games only'],
            ['Open (ouvert)', '1', 'Hand games only: the declarer’s cards are on the table'],
          ], heads: ['Step', 'Adds', 'When'] },
          'Add up every line that applies. Schwarz always includes schneider. If you announce schwarz, you also count schneider announced. An open suit game or grand counts all seven lines.',
          'For example: with 2, game 3, schneider 4. In spades, that’s 4 × 11 = 44. All the values are in a table near the end of this book.',
          { h: 'Null games' },
          'They have fixed values. There are no matadors and no steps.',
          { table: [['23', '35', '46', '59']], heads: ['Null', 'Null hand', 'Null ouvert', 'Null ouvert hand'] },
        ],
      },
      {
        title: 'The Auction',
        text: [
          'You bid numbers, not suits. A bid of 24 means: “I will play a game worth at least 24.” Say only the number, and keep your plans to yourself.',
          'Every bid must be the value of a possible game. These are all of them, from 18 to 264:',
          { box: 'The possible bids', text: [
            [...new Set([23, 35, 46, 59, ...[9, 10, 11, 12].flatMap((b) => Array.from({ length: 17 }, (_, i) => b * (i + 2))), ...Array.from({ length: 10 }, (_, i) => 24 * (i + 2))])].sort((a, b) => a - b).join(', ') + '.',
          ] },
          { ol: [
            '<b>Middlehand bids to forehand.</b> Middlehand names a number, or passes. Forehand says “yes” to hold the same number, or passes. Middlehand must then bid higher, or pass. This goes on until one of them passes.',
            '<b>Rearhand bids to the one who is left,</b> in the same way, starting above the last number. If nothing has been bid yet, rearhand may start at 18.',
            '<b>The last one left is the declarer.</b> Their bid is the last number they named or held.',
          ] },
          'You may skip numbers. Once you have passed, you are out of this auction, and a bid can’t be taken back.',
          { table: [
            ['Middlehand', '18', 'Forehand: yes'],
            ['Middlehand', '20', 'Forehand: yes'],
            ['Middlehand', '22', 'Forehand: pass'],
            ['Rearhand', '23', 'Middlehand: yes'],
            ['Rearhand', 'pass', ''],
          ], heads: ['Who bids', 'Bid', 'Answer'] },
          'Middlehand is the declarer, at 23.',
          'If middlehand and rearhand both pass without a bid, forehand may become the declarer, and must then play a game worth 18 at least. If forehand doesn’t want to either, the deal is over. Nobody scores, and the next player deals.',
        ],
      },
      {
        title: 'The Skat and the Announcement',
        text: [
          'The declarer now has a choice.',
          { ul: [
            '<b>Pick up the skat.</b> Take both cards into your hand without showing them, then put any two cards face down. They may be the same ones. Their card points are yours. Then name your game: a suit, grand, null, or null ouvert.',
            '<b>Play a hand game.</b> Leave the skat where it is, unseen, and say “hand” with the name of your game. Nobody may look at the skat until the end.',
          ] },
          'Your game doesn’t have to be the one you had in mind when you bid, but it must be worth <b>at least your bid</b>. Once you have announced it, you can’t change it, and you can’t look at the skat again.',
          { h: 'Promising more' },
          'In a hand game with trumps, you may also promise one of these when you announce it:',
          { ul: [
            '<b>Schneider announced:</b> you will take at least 90 card points.',
            '<b>Schwarz announced:</b> you will take every trick.',
            '<b>Open, or ouvert:</b> you will take every trick with your cards on the table.',
          ] },
          'If you break the promise, you lose, even with 61 points or more.',
          'In any open game, null ouvert too, the declarer puts all 10 cards face up, sorted by suit, <b>before the first card is led</b>.',
        ],
      },
      {
        title: 'Playing the Tricks',
        text: [
          '<b>Forehand always leads to the first trick,</b> whoever the declarer is. Then the winner of each trick leads to the next.',
          { ul: [
            'You must follow suit if you can. Any card of the suit will do: you don’t have to win.',
            'If you can’t follow, play what you like: a trump or any other card.',
            'The strongest trump wins the trick. If there is no trump, the strongest card of the suit led wins.',
          ] },
          { box: 'Jacks are trumps', text: ['In suit games and grand, a jack doesn’t belong to the suit printed on it. If a trump is led, you must play a trump if you have one, and a jack is one. If clubs are led and your only “club” is the jack of clubs, you have no club, unless clubs are trumps.'] },
          { cards: ['Ac', '10c', 'Jd!'], caption: 'Hearts are trumps and the ace of clubs was led. The third player has no clubs and trumps with the jack of diamonds: 11 + 10 + 2 = 23 card points.' },
          'The two defenders play together, and put their tricks together. They may not talk about their cards or give signals. Won tricks stay face down. As long as you haven’t played to the current trick, you may ask to see the last one.',
          'In a null game, the play stops as soon as the declarer wins a trick: the game is lost.',
          { h: 'Stopping early' },
          { ul: [
            'The declarer may give up while holding at least nine cards. Later, one defender has to agree.',
            'The declarer may show their cards and claim the rest. If a defender doesn’t agree, play goes on with the declarer’s cards on the table.',
            'If one defender gives up, both do.',
          ] },
        ],
      },
      {
        title: 'Scoring',
        text: [
          'Only the declarer’s score changes.',
          { ul: [
            '<b>Won:</b> add the value of the game. It is the real value that counts, not the bid.',
            '<b>Lost:</b> take away <b>twice</b> the value. This is so for hand games too.',
          ] },
          'With 60 card points each side, the declarer has lost. A declarer with 30 or fewer is schneider, and that step counts in the loss.',
          { h: 'Bidding too high' },
          'If your game turns out to be worth less than your bid, you have <b>overbid, and you lose</b>, however many points you took. Count the base value as many times as it takes to reach the bid, and take away twice that.',
          'This can happen when the skat holds a jack that changes your matadors. Schneider or schwarz may still save you, if the extra step brings the game up to the bid.',
          'A null game is never worth more than its fixed value. If you bid more, you can’t play it.',
          { h: 'Worked examples' },
          { table: [
            ['Spades, with the jacks of clubs and spades but not hearts, 70 card points', 'With 2, game 3: 3 × 11 = 33', '+33'],
            ['The same, 92 card points', 'With 2, game 3, schneider 4: 4 × 11 = 44', '+44'],
            ['Hearts, highest trump the jack of diamonds, 58 card points', 'Against 3, game 4: 4 × 10 = 40', '−80'],
            ['Clubs, without the jack of clubs but with the jack of spades, 28 card points', 'Against 1, game 2, schneider 3: 3 × 12 = 36', '−72'],
            ['Grand hand with all four jacks, 75 card points', 'With 4, game 5, hand 6: 6 × 24 = 144', '+144'],
            ['The same, schneider announced, 95 card points', 'With 4, game 5, hand 6, schneider 7, announced 8: 8 × 24 = 192', '+192'],
            ['The same, schneider announced, 85 card points', 'The promise is broken, 8 steps: 8 × 24 = 192', '−384'],
            ['Null ouvert, one trick won', 'Fixed value: 46', '−92'],
          ], heads: ['The game', 'Steps', 'Score'] },
          { box: 'An overbid', text: ['Kim bids 33, to play spades against 2: game 3, 3 × 11 = 33. In the skat is the jack of clubs. Kim is now <b>with 1</b>, because the jack of spades is still missing, and spades is worth only 2 × 11 = 22. With 75 card points, Kim loses: 22 is less than 33, the next multiple of 11 that reaches the bid is 33, and twice that is 66. With 90 card points, schneider makes 3 × 11 = 33, and Kim wins 33. Kim could also have announced grand instead: with 1, game 2, 2 × 24 = 48.'] },
          { h: 'The end' },
          'A round is one deal by each player. Before you start, agree how many rounds to play. At the end, the highest total wins. Many players finish below zero.',
        ],
      },
      {
        title: 'When Something Goes Wrong',
        text: [
          { ul: [
            '<b>A card turned up by the dealer, or the wrong number of cards noticed during the auction:</b> deal again.',
            '<b>Looking at the skat before the auction ends:</b> that player is out of the auction. The two others are free of their bids: they may bid again, unless they had passed without bidding, or throw the deal in.',
            '<b>The declarer announces a game with more or fewer than 10 cards in hand,</b> after a correct deal: the game is lost.',
            '<b>Not following suit when you could, or playing out of turn:</b> the play ends at once. If the game wasn’t decided yet, the side that made the mistake loses it. If it was, the winner keeps it. The other side may ask to play on instead: then the mistake is put right, and it costs nothing.',
            '<b>Looking through the won tricks, or at the skat, during play:</b> the same as for a wrong card.',
          ] },
          'A game is decided when the declarer has 61 card points, or the defenders have 60. A declarer who needs schneider or more isn’t there yet with 61. Schneider and schwarz aren’t added to a game that ends with a mistake, unless they were certain. You can point out that someone didn’t follow suit until both sides have thrown their cards together.',
        ],
      },
      {
        title: 'Every Game Value',
        text: [
          'The steps are the matadors and the other steps together. The smallest number is 2: one matador, and game.',
          { table: [
            ...Array.from({ length: 17 }, (_, i) => i + 2).map((n) => [`${n}`, ...[9, 10, 11, 12].map((b) => `${b * n}`), n <= 11 ? `${24 * n}` : '–']),
          ], heads: ['Steps', 'Diamonds', 'Hearts', 'Spades', 'Clubs', 'Grand'] },
        ],
      },
      {
        title: 'Settle It Before You Deal',
        newPage: true,
        text: [
          'The rules above are the official ones. Around kitchen tables you will meet these, which only count if everyone agrees first:',
          { ul: [
            '<b>Tournament scoring:</b> at the end, the declarer’s games count again: 50 points more for each one won, 50 less for each one lost. Each time another player lost a game, you get 40 points at a table of three, or 30 at a table of four. With 210 points, 6 games won, 2 lost and 3 lost by the others at a table of three: 210 + 4 × 50 + 3 × 40 = 530.',
            '<b>Kontra:</b> a defender who thinks the declarer will lose says “kontra”, and the score counts double. The declarer may answer “rekontra”, and it doubles again. Agree until when it may be said.',
            '<b>Ramsch:</b> when everyone passes, play anyway, with the jacks as trumps and each player alone. Whoever takes the most card points loses them. Agree who gets the skat, and what a tie costs.',
            '<b>Bock rounds:</b> after certain events, such as a game lost at 60 to 60, the next round counts double.',
            '<b>Giving up politely (schenken):</b> the defenders offer the declarer the game. If the declarer plays on, they must make schneider.',
            '<b>Older values:</b> a lost hand game counts once, not twice, as it did until the end of 1998.',
          ] },
        ],
      },
    ],
  },
}
