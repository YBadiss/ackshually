// Checked against: the Fédération Française de Tarot's rules (https://fftarot.fr/assets/documents/ReglementFFT_DonnesLibres.pdf: 4, 3 and 5 players;
//   the version followed here), https://www.pagat.com/tarot/frtarot.html, https://en.wikipedia.org/wiki/French_Tarot,
//   https://fr.wikipedia.org/wiki/Tarot_fran%C3%A7ais, https://shogix.net/en-rules
// They differ on:
//   - the excuse in the last trick: it changes sides, whoever wins the trick (federation, both Wikipedias: taken); it goes to the trick's winner (pagat).
//   - the kitty: not the first or the last card of the deck (federation: taken); not the first or last three (pagat).
//   - doubles and triples of the handful: 30 and 40 (federation, pagat: taken); 40 and 60 (English Wikipedia).
//   - five players, the score: taker 2/3, partner 1/3 (federation, pagat's first choice: taken); half each (some, pagat).
//   - five players, the first lead: not in the called king's suit, except the king itself (federation: taken); free (pagat's main text, shogix).
//   - five players, calling your own king: allowed (federation: taken); only if it happens (pagat).
//   - a slam is announced: after the bid (federation), after the discard (French Wikipedia). We say: before the first card.
//   - announced slam that fails: -200 on the deal's total (all).
// The federation's example of a slam against a defender's excuse (87 points) was checked: the excuse counts 4, since no card is given for it.
// In "garde sans", that nobody can know whether the called king is in the kitty follows from the rules; no source says it.
// The drawings: "C" is our knight (cavalier), "1" the ace, "*" the excuse, which has a star on real cards too. Trumps are only in the text.
export default {
  game: 'French Tarot',
  cover: ['Kh', 'Qs', '*', 'Cd', 'Jc'],
  en: {
    title: 'French Tarot',
    subtitle: 'Seventy-eight cards, no fortune-telling. Well, only about who will win.',
    lead: 'One player takes on all the others, and says how boldly. The fewer of the three special cards they win, the more points they need. This book is for four players, and has full sections for three and for five.',
    players: '4, or 3, or 5',
    cards: 'A 78-card tarot deck',
    goal: 'The highest score after the deals you agreed on',
    sections: [
      {
        title: 'The Deck',
        text: [
          'You need a French tarot deck, made for playing. It looks like a normal deck with two additions: an extra court card in each suit, and a whole fifth family of numbered trumps.',
          { table: [
            ['Four suits', '56', 'Spades, hearts, diamonds and clubs, 14 cards each.'],
            ['Trumps', '21', 'Numbered from 1 to 21, with a picture and no suit. They beat every card of the four suits.'],
            ['The excuse', '1', 'A musician, marked with a star. It lets you off the rules for one trick.'],
          ], heads: ['', 'Cards', ''] },
          { h: 'The suits' },
          'There is a <b>knight</b> between the jack and the queen. On French cards, the letters are R for the king, D for the queen, C for the knight and V for the jack. The ace is marked 1, and it is the <b>lowest</b> card.',
          { cards: ['Ks', 'Qs', 'Cs', 'Js', '10s', '9s', '|', '2s', '1s'], caption: 'From strongest to weakest: king, queen, knight (marked C), jack, then 10 down to 1' },
          { h: 'The trumps' },
          'The number is the strength: 21 is the strongest card of all, and 1 is the weakest trump. The 1 is called the <b>petit</b>, the little one. It is precious, and easy to lose.',
          { h: 'The three oudlers' },
          'The <b>21 of trump</b>, the <b>1 of trump</b> and the <b>excuse</b> are the oudlers, also called “bouts”. They decide how many points the taker needs.',
          { h: 'What the cards are worth' },
          { table: [
            ['An oudler', '4½'],
            ['A king', '4½'],
            ['A queen', '3½'],
            ['A knight', '2½'],
            ['A jack', '1½'],
            ['Any other card, trumps included', '½'],
          ], heads: ['Card', 'Points'] },
          'To avoid the halves, count cards <b>two by two</b>: put each valuable card with a ½-point card. An oudler or a king with a small card makes 5, a queen 4, a knight 3, a jack 2. Two small cards make 1.',
          { cards: ['Kh', '4h', '|', 'Qc', '7d', '|', '9s', '2h'], caption: '5 + 4 + 1 = 10 points' },
          'The whole deck is worth <b>91 points</b>.',
        ],
      },
      {
        title: 'The Idea of the Game',
        text: [
          'In each deal, one player is the <b>taker</b>. The other three are the <b>defenders</b>, a team for this deal only. Everyone plays for their own score in the long run.',
          'The taker needs a number of points in the tricks they win. It depends on how many oudlers are in those tricks <b>at the end</b>, not in their hand at the start.',
          { table: [
            ['3 oudlers', '36 points'],
            ['2 oudlers', '41 points'],
            ['1 oudler', '51 points'],
            ['No oudler', '56 points'],
          ], heads: ['The taker’s tricks hold', 'They need'] },
          'So losing the petit costs the taker more than its points. With two oudlers and 45 points, they succeed. Lose one of those two, and 45 is not enough any more.',
        ],
      },
      {
        title: 'The Deal',
        text: [
          'Everything goes <b>to the right</b>, counterclockwise.',
          { ol: [
            'For the first deal, everyone draws a card, and the lowest deals. Trumps are higher than the suits. Between equal cards, clubs are lowest, then diamonds, hearts and spades. Whoever draws the excuse draws again.',
            'The player opposite the dealer shuffles. The player on the dealer’s left cuts, taking or leaving more than 3 cards.',
            'The dealer gives out the cards <b>three at a time</b>, starting on the right, until everyone has <b>18 cards</b>.',
            'Along the way, the dealer puts <b>6 cards</b> face down in the middle, one at a time, whenever they like. They form the <b>kitty</b>, “le chien” (the dog) in French. The first and the last card of the deck can’t go there.',
          ] },
          'Nobody picks up their cards before the deal is finished. If the dealer makes a mistake, everyone gives their cards back without looking, and the same dealer deals again, but may not bid in that deal.',
          'After each deal, the player on the dealer’s right becomes the dealer.',
          { box: 'The petit on its own', text: ['If the petit is your only trump and you don’t have the excuse either, you must say so before the bidding. Show your hand: the deal is canceled, and the next player deals. If it is discovered later, the deal is canceled as well.'] },
        ],
      },
      {
        title: 'The Bids',
        text: [
          'The player on the dealer’s right speaks first. Each player speaks <b>only once</b>: pass, or make a higher bid than the last one. The highest bidder is the taker. If everyone passes, the next player deals.',
          { table: [
            ['Small (“petite” or “prise”)', '× 1', 'The taker uses the kitty.'],
            ['Guard (“garde”)', '× 2', 'The taker uses the kitty, for twice the stakes.'],
            ['Guard without (“garde sans”)', '× 4', 'Nobody sees the kitty. Its points go to the taker at the end.'],
            ['Guard against (“garde contre”)', '× 6', 'Nobody sees the kitty. Its points go to the defenders at the end.'],
          ], heads: ['From lowest to highest', 'Score', 'The kitty'] },
          { h: 'Small or guard: the kitty and the discard' },
          { ol: [
            'The taker turns the 6 cards of the kitty face up for everyone to see, then takes them into their hand.',
            'The taker puts 6 cards aside, face down. This is the <b>discard</b>. It stays secret, and it counts with the taker’s tricks at the end.',
            'The taker says “play”. The discard can’t be changed or looked at any more.',
          ] },
          'A <b>king or an oudler</b> can never be discarded. Other trumps can be discarded only if there is no other way, and the taker must show them to the defenders.',
          { h: 'Guard without or against: the kitty stays closed' },
          'There is no discard. In a guard without, the kitty is placed in front of the taker. In a guard against, it goes to the defender opposite the taker. An oudler in the kitty counts for the side that gets it.',
        ],
      },
      {
        title: 'Playing',
        text: [
          'The player on the dealer’s right leads the first trick, whoever the taker is. Each player adds one card. Whoever wins the trick leads the next one. There are 18 tricks. The defenders keep theirs together, in front of the player opposite the taker.',
          { h: 'What you must play' },
          { ol: [
            '<b>Follow suit:</b> if you have a card of the suit led, play one. Unless it’s trump, it doesn’t have to be a higher one.',
            '<b>If you can’t, play a trump.</b> You must, even if a teammate is winning the trick.',
            '<b>If you have no trump either,</b> play any card. It can’t win.',
          ] },
          { box: 'Every trump must go higher', text: ['Whenever you play a trump, because trump was led or because you can’t follow suit, it must be higher than the highest trump in the trick, if you have one. That is true even if it belongs to a teammate. If you can’t go higher, you still have to play a trump, any one you like.'] },
          'The highest trump wins the trick. If there is no trump, the highest card of the suit led wins.',
          { h: 'An example' },
          { table: [
            ['Ana leads', '7 of spades', 'Any card is allowed.'],
            ['Ben', '5 of trump', 'He has no spade: he must trump.'],
            ['Chloe', '12 of trump', 'She has no spade either, and must go over the 5.'],
            ['David', 'King of spades', 'He has spades, so he must follow suit. He has no other.'],
          ], heads: ['', 'Plays', 'Why'] },
          'Chloe wins the trick, and 6 points: 4½ for the king, and ½ for each of the other three.',
          { h: 'The excuse' },
          'You can play the excuse in <b>any trick</b>, whatever was led and whatever you have. It doesn’t win the trick, but you don’t lose it:',
          { ul: [
            'Take it back, and put it with your side’s tricks. In exchange, give the winners of the trick a ½-point card from your side’s tricks. If you have none yet, leave the excuse in sight and pay as soon as you can. If your own side won the trick, nothing changes hands.',
            'If the excuse is <b>led</b>, the next card decides the suit to follow.',
            'Don’t keep it for the <b>last trick</b>. There, the excuse goes to the other side, whoever wins the trick. The only exception is the slam, below.',
          ] },
          { h: 'Table rules' },
          'Until a trick is gathered, anyone may look at the one before it. Play one card at a time, and never before your turn.',
          'A defender who didn’t follow suit, or didn’t trump, when they could, and is found out too late to correct it, may not bid in the next deal. And if the taker failed, the taker decides whether the deal counts.',
        ],
      },
      {
        title: 'The Bonuses',
        text: [
          { h: 'The petit at the end' },
          'If the petit is in the <b>last trick</b>, the side that wins this trick gets 10 points, multiplied like the bid: 10 for a small, 20 for a guard, 40 for a guard without, 60 for a guard against. It doesn’t matter who played the petit, or who wins the deal.',
          { h: 'The handful' },
          'If you have at least 10 trumps, you may show them just before you play your first card. This is the <b>handful</b>, “la poignée”.',
          { table: [
            ['Single', '10 trumps', '20 points'],
            ['Double', '13 trumps', '30 points'],
            ['Triple', '15 trumps', '40 points'],
          ], heads: ['Handful', 'You show', 'Bonus'] },
          { ul: [
            'The bonus goes to <b>the side that wins the deal</b>, whoever showed the handful. It is never multiplied. You may prefer to keep quiet.',
            'Show exactly 10, 13 or 15 trumps, in order. If you have more, you choose which ones to hide. A taker with four kings and 15 trumps, who had to discard a trump, may show it again to make the 15.',
            'The excuse can stand in for a missing trump. Showing it means that you have <b>no other trump</b>.',
          ] },
          { h: 'The slam' },
          'A slam, “le chelem”, is winning <b>every trick</b>. The taker can announce it after winning the bidding, before the first card is played. They then lead the first trick, whoever dealt.',
          { table: [
            ['Announced and made', '400 more'],
            ['Made without being announced', '200 more'],
            ['Announced and failed', '200 less'],
            ['The defenders win every trick', '200 more for each of them'],
          ], heads: ['Slam', 'Bonus'] },
          { ul: [
            'A taker with the excuse keeps it for the last trick. If they have won all the others, it <b>wins</b> that one. The petit then counts as “at the end” in the trick before it.',
            'If a defender has the excuse, it stays with the defense and is worth 4 points, as there is no trick to pay for it with. The slam still counts.',
          ] },
        ],
      },
      {
        title: 'Counting the Points',
        text: [
          'Count the taker’s tricks, with the discard or the kitty if it is theirs. The defenders have the rest of the 91 points. Count the oudlers, and see how many points the taker needed. With exactly that number, the taker <b>succeeds</b>.',
          { h: 'The score of the deal' },
          { ol: [
            'Take the <b>difference</b> between the points the taker made and the points they needed.',
            'Add <b>25</b>.',
            '<b>Multiply</b> by 1, 2, 4 or 6, for the bid.',
            '<b>Petit at the end:</b> 10 times the same number. Add it if the side that won the deal got it. Subtract it if the other side did.',
            '<b>Handful:</b> add its bonus.',
            '<b>Slam:</b> add or subtract its bonus.',
          ] },
          { box: 'In one line', text: ['(25 + difference) × bid, ± petit × bid, + handful, ± slam'] },
          { h: 'Who pays whom' },
          'If the taker succeeds, each defender <b>loses</b> that score, and the taker wins it three times. If the taker fails, each defender <b>wins</b> it, and the taker loses it three times. The four scores always add up to 0.',
          { h: 'Examples' },
          { ul: [
            '<b>A guard made.</b> The taker has 2 oudlers and 47 points. They needed 41: 6 more. (25 + 6) × 2 = 62. Each defender scores −62, and the taker +186.',
            '<b>A small with a handful.</b> The taker has 3 oudlers and 52 points, 16 more than the 36 they needed. A defender had shown 10 trumps. 25 + 16 = 41, and 20 for the handful makes 61. The taker won the deal, so the bonus is theirs: +183. Each defender scores −61.',
            '<b>A guard without, failed.</b> The taker has 1 oudler and 46 points. They needed 51: 5 short. (25 + 5) × 4 = 120. The defenders also won the petit at the end: 10 × 4 = 40. That makes 160. Each defender scores +160, and the taker −480.',
            '<b>A guard failed, with a consolation.</b> The taker has 1 oudler and 47 points, 4 short. (25 + 4) × 2 = 58. But that oudler is the petit, won in the last trick: 20 points to take off. Each defender scores +38, and the taker −114.',
            '<b>A slam.</b> The taker bids a guard, announces the slam and wins every trick, with the 3 oudlers: 91 points, 55 more than 36. (25 + 55) × 2 = 160. The petit won the trick before the excuse: + 20. The slam: + 400. That makes 580. Each defender scores −580, and the taker +1,740.',
          ] },
          { h: 'Winning the game' },
          'Agree at the start on a number of deals, the same for each dealer, or on a time to stop. The highest total wins.',
        ],
      },
      {
        title: 'With Three Players',
        text: [
          'The taker plays alone against two. Everything is as with four players, except for this:',
          { table: [
            ['The deal', '<b>24 cards</b> each, dealt <b>four at a time</b>, and 6 in the kitty.'],
            ['Tricks', '24 tricks of three cards.'],
            ['Single handful', '13 trumps, 20 points'],
            ['Double handful', '15 trumps, 30 points'],
            ['Triple handful', '18 trumps, 40 points'],
            ['The score', 'The taker wins or loses it <b>twice</b>, and each defender once.'],
          ], heads: ['', 'With three'] },
          'Nobody sits opposite the dealer or the taker. Let any player but the dealer shuffle, and let either defender keep their side’s tricks.',
          'The bids, the discard of 6 cards, the points needed, the petit at the end and the slam don’t change.',
          { h: 'The odd half point' },
          'A trick has three cards, so a side can end up with a half point. Settle the excuse first. Then the half goes to the side that <b>wins the deal</b>.',
          { ul: [
            'The taker has 2 oudlers and <b>40½</b> points. That is less than 41, so they fail. The half goes to the defenders: the taker has 40, 1 short.',
            'The taker has 2 oudlers and <b>41½</b> points. They succeed. The half is theirs: 42, so 1 more than needed.',
          ] },
          'For a guard, both come to (25 + 1) × 2 = 52. In the first case the taker scores −104, and each defender +52. In the second the taker scores +104, and each defender −52.',
          'With more cards in hand, everyone is stronger. Bid with a lot of points in your hand, not just a few good trumps.',
        ],
      },
      {
        title: 'With Five Players',
        text: [
          'The taker calls a king, and whoever has it becomes their <b>secret partner</b>: two against three. Everything is as with four players, except for what follows.',
          { table: [
            ['The deal', '<b>15 cards</b> each, dealt three at a time, and only <b>3</b> in the kitty.'],
            ['The discard', '3 cards.'],
            ['Tricks', '15 tricks of five cards.'],
            ['Single handful', '8 trumps, 20 points'],
            ['Double handful', '10 trumps, 30 points'],
            ['Triple handful', '13 trumps, 40 points'],
          ], heads: ['', 'With five'] },
          'Nobody sits exactly opposite another player: agree on who shuffles, and on which defender keeps the defenders’ tricks.',
          { h: 'Calling a king' },
          'After the bidding, and <b>before the kitty is turned over</b>, the taker names a king: “I call the king of hearts”. The player who has it is the partner.',
          { ul: [
            '<b>The partner says nothing,</b> and doesn’t give any sign. Everyone finds out when the king is played. Until then, the partner may help in their play, by giving points or the petit to the taker.',
            'A taker with all <b>four kings</b> may call a queen. With the four queens as well, a knight, and with the four knights too, a jack.',
            'A taker may call <b>a king from their own hand</b>, to play alone on purpose.',
            'If the called card is <b>in the kitty</b>, the taker plays alone too, against four. In a guard without or against, nobody can know this before the end, as the kitty stays closed.',
          ] },
          { h: 'The first lead' },
          'The first card of the deal can’t be from the <b>suit of the called card</b>, unless it is the called card itself. After that, any lead is allowed.',
          { h: 'The score' },
          'The tricks of the taker and the partner count together, and so do their oudlers. The points needed are the same: 36, 41, 51 or 56. Work out the score of the deal as with four players. An odd half point goes to the side that wins the deal, as with three.',
          { table: [
            ['With a partner', 'Twice the score', 'Once the score', 'Once the score'],
            ['Alone', 'Four times the score', '', 'Once the score'],
          ], heads: ['', 'Taker', 'Partner', 'Each defender'] },
          '<b>An example.</b> In a guard, the taker and the partner have 2 oudlers and 51 points, 10 more than 41. (25 + 10) × 2 = 70. The taker scores +140, the partner +70, and each of the three defenders −70. Alone, the taker would score +280, and each of the four defenders −70.',
          'Hands are short, so suits run out fast. Bid with a lot of trumps.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        newPage: true,
        text: [
          'The main text follows the French tarot federation. At home you may meet these. They only count if everyone agrees first:',
          { ul: [
            '<b>No small:</b> the lowest bid is the guard.',
            '<b>The push (“pousse”):</b> an extra bid between the small and the guard. Agree on what each bid is worth.',
            '<b>The untouchable petit:</b> if the petit is your only trump, the deal isn’t canceled. You play it like an excuse: it doesn’t win, but you keep it.',
            '<b>The excuse in the last trick</b> goes to the winner of the trick, even if that is the side that played it.',
            '<b>Misery (“misère”):</b> a bonus for a player who has no trump at all, or no court card at all. Often 10 points.',
            '<b>Small slam:</b> a bonus for winning all the tricks but one, or but three.',
            '<b>Rounding</b> the defenders’ scores to the nearest 10. Work out the taker’s score from theirs, so that the total stays 0.',
            '<b>Five players, equal partners:</b> the taker and the partner share the gain or the loss equally.',
            '<b>Five players, free lead:</b> the first card may be from the called suit.',
            '<b>Five players, one sits out:</b> the dealer doesn’t play, and the other four play the normal game.',
            '<b>A forbidden card played by the taker:</b> agree on the penalty. In clubs, the referee decides.',
            '<b>A tie at the end of the game:</b> agree whether to share the win or play one more deal.',
          ] },
        ],
      },
    ],
  },
}
