// Checked against: the Fédération Française de Belote's official rules of belote coinchée (REGLES-DE-LA-BELOTE-COINCHEE.pdf) and of belote
//   contrée (27.01.2016), https://www.pagat.com/jass/coinche.html, https://fr.wikipedia.org/wiki/Belote_contr%C3%A9e,
//   https://en.wikipedia.org/wiki/Coinche
// One book for both names. The deck, deal, bidding and play are the same; the federation gives each name its own rules for declarations,
// success, a lost belote and doubled scores. We follow it, and set the two side by side ("Coinche or Contrée?" and the scoring tables).
// They differ on:
//   - the names: pagat says Contrée is sometimes just another name, sometimes the game with few or no declarations; Wikipedia says Contrée
//     has no "no trump" or "all trump". The federation has both bids as options in both games: in our last section.
//   - when to double: in turn only (both federation texts: taken); at any time (pagat, English Wikipedia).
//   - what a double multiplies: everything (federation: taken, except the belote in Contrée); only the bid (pagat).
//   - undertrumping an opponent: not compulsory (both federation texts: taken); compulsory (pagat's main text).
//   - undertrumping a partner who has trumped: free (Contrée, 2016: taken); only with nothing but trumps left (Coinche text).
//   - looking back at a trick: until the next one is gathered (Coinche: taken); once the next one is complete (Contrée).
//   - a capot bid and lost: 410 (Coinche, Wikipedia), 500 (Contrée, pagat). Each is in its table.
//   - a capot made without being bid, in a doubled Contrée: the federation gives 420 when only points made are scored, and doesn't say for
//     points made + bid. In the last section. Same for defenders who win all eight tricks.
//   - the score in Contrée: points made, or points made + bid, as the organizer decides. We take the second, like Coinche and pagat.
//   - the target: not fixed by the federation (its Contrée examples are 2,000); pagat 2,000, and about 3,000 with declarations. Taken.
//   - equal declarations: both cancelled (federation: taken); the first announced wins (some, pagat).
export default {
  game: 'Coinche',
  cover: ['Js', '9s', 'As', '10s', 'Kd'],
  en: {
    title: 'Coinche',
    subtitle: 'Belote for people who like to promise a little too much. Also known as Contrée.',
    lead: 'Coinche and Contrée are the same bidding game: belote, but the trump suit goes to the team that promises the most points. To coincher, or contrer, is to say “no, you won’t”, and double the stakes. This book serves both, and shows where the two names part ways.',
    players: '4, in two teams',
    cards: '32 cards, from 7 to ace',
    goal: '2,000 points (3,000 with declarations)',
    sections: [
      {
        title: 'Coinche or Contrée?',
        text: [
          'The deck, the deal, the bidding and the play are the same. The French belote federation has a set of rules for each name, and they differ on four points. <b>Choose one before you start.</b>',
          { table: [
            ['Declarations (runs, four of a kind)', 'Yes', 'No'],
            ['To succeed, the takers need', 'Their bid, and more points than the defenders', 'Their bid, and nothing else'],
            ['A failed team’s belote', 'It keeps the 20 points', 'The 20 points go to the defenders'],
            ['To double, and double again', '“Coinche”, “surcoinche”', '“Contre”, “surcontre”'],
          ], heads: ['', 'Coinche', 'Contrée'] },
          'Scoring follows from that: each game has its own table in this book. Many people say “coinche” and play without declarations, so ask, whatever the name.',
          'We say <b>double</b> and <b>redouble</b> below, for both games.',
        ],
      },
      {
        title: 'The Cards',
        text: [
          'Take a standard deck and remove the jokers and every card from 2 to 6. In each deal one suit is <b>trump</b>: it beats the other three, and has its own order and points.',
          { h: 'In the trump suit' },
          { cards: ['Js', '9s', 'As', '10s', 'Ks', 'Qs', '8s', '7s'], caption: 'From strongest to weakest, when spades are trump' },
          { table: [['20', '14', '11', '10', '4', '3', '0', '0']], heads: ['Jack', '9', 'Ace', '10', 'King', 'Queen', '8', '7'] },
          { h: 'In the other three suits' },
          { cards: ['Ad', '10d', 'Kd', 'Qd', 'Jd', '9d', '8d', '7d'], caption: 'From strongest to weakest, when diamonds aren’t trump' },
          { table: [['11', '10', '4', '3', '2', '0', '0', '0']], heads: ['Ace', '10', 'King', 'Queen', 'Jack', '9', '8', '7'] },
          'The cards are worth 152 points in all. The last trick adds 10: <b>162 points</b> in every deal.',
        ],
      },
      {
        title: 'The Deal',
        text: [
          'Partners sit opposite each other. Deal, bidding and play all go <b>to the right</b>, counterclockwise.',
          { ol: [
            'Draw cards for the first dealer: the lowest deals, and ties draw again. After each deal, the player on the dealer’s right becomes the dealer.',
            'The dealer shuffles. The player on the dealer’s left cuts, leaving at least 3 cards in each part.',
            'The dealer gives out all the cards, face down, <b>8 to each player</b>, starting on the right. They go in three packets: 3, 2 and 3, or 3, 3 and 2, or 2, 3 and 3.',
          ] },
          'Nobody picks up their cards before the deal is finished.',
        ],
      },
      {
        title: 'The Bidding',
        text: [
          'The player on the dealer’s right speaks first, then each player in turn. On your turn, do one of these:',
          { ul: [
            '<b>Pass.</b> You may still bid later, if your turn comes again.',
            '<b>Bid</b> a number of points and a trump suit: “90 hearts”. It is a promise that your team will make at least that many points with that trump suit.',
            '<b>Double</b> the other team’s bid, if you think they will fail.',
            '<b>Redouble,</b> if your team has just been doubled and you think you will succeed.',
          ] },
          { h: 'The bids' },
          'The lowest bid is <b>80</b>. Bids go up in tens, and each one must be higher than the last, in any suit. Say the whole bid each time, never “ten more”. In Contrée the highest number is 160. In Coinche, declarations can take you beyond it.',
          'Above every number comes the <b>capot</b>: a promise to win all 8 tricks, with the trump suit you name. Nobody can bid over it. The opponents can only pass or double.',
          'You may raise your partner’s bid, in the same suit or another one. You can’t raise your own bid if everyone has passed since.',
          { h: 'Doubling' },
          'You can double only when it is <b>your turn</b>, and only the other team’s bid. A double stops the bidding: nobody can bid higher any more. The doubled team may still redouble, each partner in turn. A redouble ends the bidding at once.',
          { h: 'The end of the bidding' },
          'The bidding ends when a bid is followed by three passes, or when a doubled team has passed or redoubled. The last bid is the <b>contract</b>. The team that made it are the <b>takers</b>, and the other two are the <b>defenders</b>. If all four players pass without any bid, nobody scores, and the player on the dealer’s right deals.',
          { h: 'An example' },
          'South deals, so East speaks first, then North, West and South.',
          { table: [
            ['First turn', '80 hearts', 'Pass', '90 hearts', '100 spades'],
            ['Second turn', 'Pass', '110 spades', 'Double', 'Pass'],
            ['Third turn', '', 'Pass', '', ''],
          ], heads: ['', 'East', 'North', 'West', 'South'] },
          'East and West agreed on hearts, but North and South went higher. They must now make 110 points with spades as trump, and the score will be doubled. East doesn’t speak again: only the doubled team could.',
        ],
      },
      {
        title: 'Playing',
        text: [
          'The player on the dealer’s right leads the first trick, whoever won the bidding. Each player adds one card. Whoever wins the trick takes it for their team and leads the next. There are 8 tricks.',
          { h: 'What you must play' },
          'The leader plays any card. Everyone else must follow these rules, in this order:',
          { ol: [
            '<b>Follow suit:</b> if you have a card of the suit led, play one. Unless it’s trump, it doesn’t have to be a higher one.',
            '<b>No card of that suit, and your partner is winning the trick:</b> play any card you like.',
            '<b>No card of that suit, and your partner isn’t winning:</b> you must play a trump if you have one. If an opponent has already trumped, it must be a higher trump.',
            '<b>You can’t go over the opponent’s trump, or you have no trump:</b> play any card you like.',
          ] },
          { box: 'When trump is led, go higher', text: ['You must play a trump higher than every trump in the trick, if you can, even if your partner is winning. If you can’t, play any trump you have.'] },
          'The highest trump wins the trick. If there is no trump, the highest card of the suit led wins.',
          { h: 'Two examples, with spades as trump' },
          { cards: ['10h', '8s', 'Js!', 'Ah'], caption: 'Hearts are led. The second player has none, and trumps. The third has none either, and must go over the 8. The fourth follows suit. The jack wins 41 points.' },
          { cards: ['Kc', '9s', '7d!'], caption: 'An opponent has trumped your partner’s club with the 9. You have no club, and your only trump is the ace. It can’t beat the 9, so you may keep it and throw the 7 of diamonds.' },
          'If you know belote, note the second example: there, you would have had to play the ace.',
          { h: 'Belote and rebelote' },
          'The king and queen of trump in the same hand are the <b>belote</b>, worth 20 points. Say “belote” when you play the first of them, and “rebelote” when you play the second, in either order. The points help the takers to reach their bid.',
          'If you forget a word, the 20 points are lost. Coinche has one exception: once per game, a team that said “belote” but forgot “rebelote” may still say so until the points have been counted.',
          { h: 'Table rules' },
          'A card you have shown must be played, unless the opponents agree otherwise. Anyone may look at the last trick until the next one is gathered.',
        ],
      },
      {
        title: 'Declarations (Coinche Only)',
        newPage: true,
        text: [
          'In Coinche, some combinations in your hand earn points. In Contrée, skip this section.',
          { table: [
            ['Four jacks', '200'],
            ['Four 9s', '150'],
            ['Four aces, four 10s, four kings or four queens', '100'],
            ['“Cent”: five cards in a row in one suit', '100'],
            ['“Cinquante”: four cards in a row in one suit', '50'],
            ['“Tierce”: three cards in a row in one suit', '20'],
          ], heads: ['From best to weakest', 'Points'] },
          'Four 7s or four 8s are worth nothing. Rows follow the everyday order, even in trump: 7, 8, 9, 10, jack, queen, king, ace. A card can count in only one declaration. The belote is separate: its king and queen may also be part of a declaration.',
          { cards: ['9d', '10d', 'Jd'], caption: 'A tierce “to the jack”, 20 points' },
          { ol: [
            '<b>First trick:</b> when you play your card, say what you have, without details: “tierce”, “cinquante”, “four of a kind”.',
            '<b>Second trick:</b> as soon as its first card is down, compare. Only the team with the <b>best single declaration</b> scores. It scores all of its own, and the other team scores none.',
            'If both teams have the same kind, the first player to have declared gives its highest card: “to the jack”. The opponent answers “no better”, or gives their own if it is equal or higher.',
            'The winners show their cards at once.',
          ] },
          'Between two equal rows, the one with the higher top card wins. Still equal? The one in trump wins. If neither is, nobody scores any declaration. Four of a kind always beats a row, even a “cent”.',
          'If you can’t show what you declared, the other team scores those points.',
        ],
      },
      {
        title: 'Counting the Points',
        text: [
          'Each team adds up the cards in its tricks. Whoever won the last trick adds <b>10</b>, called the “dix de der”. If one team won all 8 tricks, the last one is worth 100 instead: that makes 252 points. Then add the belote, and in Coinche the declarations. This is the team’s <b>total</b>.',
          { h: 'Did the takers succeed?' },
          { ul: [
            '<b>Contrée:</b> yes, if their total is at least their bid. It doesn’t matter if the defenders have more.',
            '<b>Coinche:</b> yes, if their total is at least their bid <b>and</b> higher than the defenders’ total. In a tie, the takers fail.',
            '<b>After a capot bid,</b> in both games: yes, if they won all 8 tricks.',
          ] },
          { h: 'Scores in Contrée' },
          { table: [
            ['Success', 'Their total + their bid', 'Their total'],
            ['Failure', '0', '160 + the bid + any belote'],
            ['Doubled', 'If they succeed: 320 + twice the bid + any belote', 'If the takers fail: 320 + twice the bid + any belote'],
            ['Redoubled', 'If they succeed: 640 + four times the bid + any belote', 'If the takers fail: 640 + four times the bid + any belote'],
          ], heads: ['', 'Takers', 'Defenders'] },
          '“Any belote” means its 20 points, whichever team announced it. In a doubled deal, the losing side scores 0.',
          'A capot bid has its own scores. It is worth <b>500</b> to the takers if they succeed, and 500 to the defenders if they don’t. Doubled, 1,000. Redoubled, 2,000. Belotes come on top: to the team that announced it after a plain success, and to the winners in every other case.',
          { h: 'Scores in Coinche' },
          { table: [
            ['Success', 'Their total + their bid', 'Their total'],
            ['Failure', '0', '160 + the bid + their belote + all declarations'],
            ['Doubled, success', '(160 + the bid + their belote + all declarations) × 2', '0'],
            ['Doubled, failure', '0', '(160 + the bid + their belote + all declarations) × 2'],
            ['Redoubled', 'The same, × 4', 'The same, × 4'],
          ], heads: ['', 'Takers', 'Defenders'] },
          { ul: [
            'A capot bid counts as a bid of <b>250</b>.',
            '“All declarations” means the ones that count in this deal, whichever team made them.',
            'A team that scores 0 <b>keeps its belote</b>: it still scores 20.',
            'If the takers succeed in a doubled contract and win all 8 tricks, replace 160 with 250, even if they didn’t bid the capot.',
            'If the takers win all 8 tricks, the defenders’ declarations go to them, doubled or not.',
          ] },
          { h: 'Rounding' },
          'Round each score to the nearest 10. A 5 goes up: 84 becomes 80, and 85 becomes 90.',
        ],
      },
      {
        title: 'Examples',
        text: [
          { table: [
            ['Bid 90. The takers have 104, the defenders 58', 'Takers 104 + 90 = 194, so 190. Defenders 60.', 'The same'],
            ['Bid 80. It’s 81 each, no belote', 'Success. Takers 81 + 80 = 161, so 160. Defenders 80.', 'Failure: no more than the defenders. Takers 0. Defenders 160 + 80 = 240.'],
            ['Bid 110. The takers have 85 and the belote: 105', 'Failure. Takers 0. Defenders 160 + 110 + 20 = 290.', 'Failure. Takers 20. Defenders 160 + 110 = 270.'],
            ['Bid 100, doubled, made with the belote', 'Takers 320 + 200 + 20 = 540. Defenders 0.', 'Takers (160 + 100 + 20) × 2 = 560. Defenders 0.'],
            ['Bid 100, doubled, failed, no belote', 'Defenders 320 + 200 = 520.', 'Defenders (160 + 100) × 2 = 520.'],
            ['Capot bid and made, no belote', 'Takers 500.', 'Takers 252 + 250 = 502, so 500.'],
            ['Capot bid and failed, no belote', 'Defenders 500.', 'Defenders 160 + 250 = 410.'],
          ], heads: ['The deal', 'In Contrée', 'In Coinche'] },
          'And one with a declaration, in Coinche: the takers bid 100, and their tierce is the best declaration. They have 88 points in their tricks: 88 + 20 = 108. The defenders have 74. The takers score 108 + 100 = 208, rounded to 210, and the defenders 70.',
          { h: 'Winning the game' },
          'The first team to reach <b>2,000 points</b> at the end of a deal wins. With declarations, play to <b>3,000</b>. If both teams get there in the same deal, the higher total wins. Still equal? Play another deal.',
          'Coinche adds one condition. A team that failed, or won no trick, can’t win the game with the 20 points of a belote alone. Play on: it must win at least one more trick.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        text: [
          'Every region has its own version. These are common, but they only count if everyone agrees first:',
          { ul: [
            '<b>Coinche without declarations:</b> only the belote counts.',
            '<b>Doubling out of turn:</b> you may double as soon as you hear the bid.',
            '<b>Doubling the bid only:</b> the 160 points aren’t multiplied. A failed 100, doubled, is then 160 + 200 = 360.',
            '<b>Bid points only:</b> the winning side scores the bid, and nothing for the cards. Play to 1,000.',
            '<b>Points made only:</b> in Contrée, the bid isn’t added to the score.',
            '<b>Undertrumping:</b> as in belote, you must play a trump even if you can’t go over an opponent’s.',
            '<b>Your partner has trumped and is winning:</b> here you may throw any card. The federation’s Coinche rules don’t let you play a lower trump, unless you have only trumps left.',
            '<b>No trump:</b> a bid without a trump suit. Cards rank as in the plain suits, and an ace is worth 19. There is no belote.',
            '<b>All trump:</b> every suit ranks like trump, and you must always go higher if you can. Agree on the card values: one common set is 13 for a jack, 9 for a 9, 6 for an ace, 5 for a 10, 3 for a king and 2 for a queen.',
            '<b>A surprise capot:</b> agree on the score when the defenders win all 8 tricks, or when doubled takers do so in Contrée without having bid it. The federation’s tables don’t single these out.',
            '<b>A forbidden card:</b> agree on the price of not following suit, or not trumping, when you could.',
            '<b>A hand with almost nothing:</b> some deal again if a player has 10 points or fewer in hand.',
          ] },
        ],
      },
    ],
  },
}
