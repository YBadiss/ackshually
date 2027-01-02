// Checked against: https://www.pagat.com/draw/yaniv.html, https://en.wikipedia.org/wiki/Yaniv_(card_game),
//   Board Game Arena's rules (https://de.boardgamearena.com/doc/Gamehelpyaniv), https://officialgamerules.org/game-rules/yaniv/.
//   No French source describes it: the French is ours, from the same four.
// They differ on: how many cards (five: pagat; five to eight, the dealer's choice: Wikipedia), the limit for calling (5: pagat; often 5,
//   may be higher: Wikipedia), jokers in sets of equal cards (not allowed: Board Game Arena, officialgamerules; pagat only allows them in
//   sequences), and exact scores (200 drops to 100 and 100 to 50: pagat; halving or taking off 50 at every 50: Wikipedia, and pagat's
//   variations). We took pagat's. Who deals isn't fixed in pagat; Wikipedia has the winner of the round deal and start.
// pagat isn't sure what happens when the last players go out together: we took its suggestion, the lower total, then another round.
export default {
  game: 'Yaniv',
  cover: ['As', '*', '4d', '5d', '6d'],
  en: {
    title: 'Yaniv',
    subtitle: 'Named after one traveller. The penalty is named after the other.',
    lead: 'Get rid of your high cards. When your hand is worth 5 or less, call “Yaniv!” and hope that nobody has less.',
    players: '2 to 5',
    cards: '54 cards, with the two jokers',
    goal: 'Be the last one under 200 points',
    sections: [
      {
        title: 'Setting Up',
        text: [
          { h: 'The cards' },
          'Shuffle a standard deck with its two jokers.',
          { table: [['Joker', '0'], ['Ace', '1'], ['2 to 10', 'Their number'], ['Jack, queen, king', '10']], heads: ['Card', 'Points'] },
          'Points are bad: you want a hand worth as little as possible.',
          { h: 'The deal' },
          { ol: [
            'Choose the first dealer at random.',
            'The dealer gives each player 5 cards, one at a time, face down. Look at yours and keep them secret.',
            'The rest is the stock, face down in the middle. Turn its top card face up next to it, to start the discard pile.',
          ] },
          'The dealer plays first, and turns go clockwise. In the next rounds, the player who had the lowest hand deals and starts.',
        ],
      },
      {
        title: 'Playing',
        text: [
          'On your turn, do <b>one</b> of these two things: discard and then take a card, or call Yaniv.',
          { h: 'First, discard' },
          'Put down, face up, one of these:',
          { ul: [
            '<b>One card,</b> any card.',
            '<b>A set:</b> two or more cards of the same rank, such as two 9s or three kings.',
            '<b>A sequence:</b> three or more cards in a row in the same suit.',
          ] },
          { cards: ['9s', '9d', '|', '4h', '5h', '6h'], caption: 'A set of two, and a sequence of three' },
          { ul: [
            'In a sequence the ace is low. Ace, 2, 3 is a sequence. Queen, king, ace isn’t.',
            'A joker can stand for any missing card in a sequence. It can’t be part of a set, but you can discard it on its own.',
            'Only one of these per turn: with three 5s and two 9s, discard the 5s or the 9s, not both.',
          ] },
          { h: 'Then, take one card' },
          'However many cards you discarded, you take exactly <b>one</b>:',
          { ul: [
            'the top card of the stock; or',
            'a card that the <b>player before you</b> has just discarded. If they put down several, you can take only the first or the last of them, not one from the middle.',
          ] },
          { cards: ['6c!', '7c', '*', '9c!'], caption: 'A joker stands for the 8. The next player may take the 6 or the 9' },
          'So the order matters. A sequence must be laid down in order, and a joker at one end can be taken. In a set, you choose the order, and so you choose which cards stay out of reach.',
          'You can never take a card that you have just discarded yourself. In the very first turn, the card turned up at the start can be taken.',
          { h: 'If the stock runs out' },
          'Leave the last player’s discard on the table. Shuffle the rest of the discard pile and turn it face down as a new stock.',
        ],
      },
      {
        title: 'Calling Yaniv',
        text: [
          'At the <b>start of your turn</b>, if your hand is worth <b>5 points or less</b>, you may call “Yaniv!” instead of discarding. You don’t have to.',
          'You can’t call after discarding, or in someone else’s turn. If you get down to 5 by discarding, wait for your next turn.',
          'With a call, the round is over. Everyone shows their cards and adds up what they hold.',
          { h: 'You have the lowest hand' },
          'You score <b>0</b>. Each other player scores the points in their hand.',
          { h: 'Asaf!' },
          'If someone else has <b>the same total or less</b>, that’s an <b>Asaf</b>. You score your hand <b>plus 30 points</b>. Everyone else scores the points in their hand, including the player with the lowest one.',
          { cards: ['Ac', '3d', '|', '*', '2s', '|', 'Kh', '7c'], caption: 'Lea, Tom and Zoe' },
          { table: [['Lea, who called', '1 + 3 = 4', '4 + 30 = 34'], ['Tom', '0 + 2 = 2', '2'], ['Zoe', '10 + 7 = 17', '17']], heads: ['', 'Hand', 'Score'] },
          'Tom has less than Lea: Asaf. Tom deals and starts the next round.',
          'If several players are equal for the lowest hand, the next round starts with the first of them, going clockwise from the caller’s left.',
        ],
      },
      {
        title: 'Winning the Game',
        text: [
          'Add up each player’s scores from round to round.',
          { ul: [
            '<b>Above 200,</b> you are out. The others go on.',
            '<b>Exactly 200,</b> and your total drops to 100.',
            '<b>Exactly 100,</b> and your total drops to 50.',
          ] },
          { box: 'A useful defeat', text: ['With a total of 166 and 4 points in hand, an Asaf costs you 34. That makes exactly 200, so you go down to 100.'] },
          'The last player left wins. If all the remaining players go above 200 in the same round, the lowest total wins. If they are equal, they play another round.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        text: [
          'Yaniv travels in backpacks, and its rules change on the way. These are common, but they only count if everyone agrees first:',
          { ul: [
            '<b>Another limit:</b> call with 7 points or less, or even more, for faster rounds.',
            '<b>A wrong call:</b> 30 points for calling with more than the limit, or out of turn.',
            '<b>A shorter game:</b> players go out above 100.',
            '<b>Halves:</b> a total of exactly 100, 150 or 200 is cut in half. Or take off 50 at every multiple of 50.',
            '<b>Slap-down:</b> if you discard a single card and draw one of the same rank from the stock, you may quickly throw it on top before the next player plays.',
            '<b>Any card of a set:</b> the next player may take a middle card from a set, but not from a sequence.',
            '<b>More cards:</b> shuffle two decks together from four players up.',
          ] },
          'In Nepal the game is <b>Jhyap</b>. A failed call costs 25, and the others score nothing.',
        ],
      },
    ],
  },
  fr: {
    title: 'Yaniv',
    subtitle: 'Le jeu porte le nom d’un voyageur. La pénalité, celui de l’autre.',
    lead: 'Débarrassez-vous de vos grosses cartes. Quand votre main vaut 5 points ou moins, annoncez « Yaniv ! » en espérant que personne n’a moins.',
    players: '2 à 5',
    cards: '54 cartes, avec les deux jokers',
    goal: 'Être le dernier sous les 200 points',
    sections: [
      {
        title: 'Pour commencer',
        text: [
          { h: 'Les cartes' },
          'Mélangez un jeu de 52 cartes avec ses deux jokers.',
          { table: [['Joker', '0'], ['As', '1'], ['2 à 10', 'Leur nombre'], ['Valet, dame, roi', '10']], heads: ['Carte', 'Points'] },
          'Les points sont mauvais : il faut une main qui vaut le moins possible.',
          { h: 'La donne' },
          { ol: [
            'Tirez au sort le premier donneur.',
            'Il distribue 5 cartes à chacun, une par une, face cachée. Regardez les vôtres sans les montrer.',
            'Le reste forme la pioche, face cachée au milieu. Retournez sa première carte à côté, pour commencer la défausse.',
          ] },
          'Le donneur joue en premier, et l’on tourne dans le sens des aiguilles d’une montre. Aux manches suivantes, celui qui avait la plus petite main donne et commence.',
        ],
      },
      {
        title: 'Le jeu',
        text: [
          'À votre tour, faites <b>une</b> de ces deux choses : jeter puis prendre une carte, ou annoncer Yaniv.',
          { h: 'D’abord, jeter' },
          'Posez face visible, au choix :',
          { ul: [
            '<b>Une carte,</b> n’importe laquelle.',
            '<b>Des cartes de même rang :</b> deux ou plus, comme deux 9 ou trois rois.',
            '<b>Une suite :</b> trois cartes ou plus qui se suivent, dans la même couleur.',
          ] },
          { cards: ['9s', '9d', '|', '4h', '5h', '6h'], caption: 'Une paire, et une suite de trois cartes' },
          { ul: [
            'Dans une suite, l’as est la plus petite carte. As, 2, 3 est une suite. Dame, roi, as n’en est pas une.',
            'Un joker peut remplacer n’importe quelle carte d’une suite. Il ne peut pas compléter des cartes de même rang, mais vous pouvez le jeter seul.',
            'Une seule combinaison par tour : avec trois 5 et deux 9, jetez les 5 ou les 9, pas les deux.',
          ] },
          { h: 'Ensuite, prendre une carte' },
          'Quel que soit le nombre de cartes jetées, vous en prenez <b>une seule</b> :',
          { ul: [
            'la première carte de la pioche ; ou',
            'une carte que le <b>joueur précédent</b> vient de jeter. S’il en a posé plusieurs, vous ne pouvez prendre que la première ou la dernière, pas une du milieu.',
          ] },
          { cards: ['6c!', '7c', '*', '9c!'], caption: 'Un joker remplace le 8. Le joueur suivant peut prendre le 6 ou le 9' },
          'L’ordre compte donc. Une suite se pose dans l’ordre, et un joker placé au bout peut être pris. Pour des cartes de même rang, vous choisissez l’ordre, et donc celles que le suivant ne pourra pas prendre.',
          'Vous ne pouvez jamais reprendre une carte que vous venez de jeter. Au tout premier tour, on peut prendre la carte retournée au départ.',
          { h: 'Si la pioche est vide' },
          'Laissez sur la table ce que le dernier joueur a jeté. Mélangez le reste de la défausse et posez-le face cachée : c’est la nouvelle pioche.',
        ],
      },
      {
        title: 'Annoncer Yaniv',
        text: [
          'Au <b>début de votre tour</b>, si votre main vaut <b>5 points ou moins</b>, vous pouvez annoncer « Yaniv ! » au lieu de jeter. Rien ne vous y oblige : vous pouvez continuer et viser plus bas.',
          'On n’annonce pas après avoir jeté, ni pendant le tour d’un autre. Si vous descendez à 5 en jetant, attendez votre prochain tour.',
          'Dès l’annonce, la manche est finie. Chacun montre ses cartes et compte ce qu’il a en main.',
          { h: 'Vous avez la plus petite main' },
          'Vous marquez <b>0</b>. Chacun des autres marque les points de sa main.',
          { h: 'Assaf !' },
          'Si quelqu’un d’autre a <b>le même total ou moins</b>, c’est un <b>Assaf</b>. Vous marquez votre main <b>plus 30 points</b>. Tous les autres marquent les points de leur main, même celui qui a la plus petite.',
          { cards: ['Ac', '3d', '|', '*', '2s', '|', 'Kh', '7c'], caption: 'Léa, Tom et Zoé' },
          { table: [['Léa, qui a annoncé', '1 + 3 = 4', '4 + 30 = 34'], ['Tom', '0 + 2 = 2', '2'], ['Zoé', '10 + 7 = 17', '17']], heads: ['', 'Main', 'Score'] },
          'Léa a annoncé Yaniv avec 4, mais Tom a 2 : Assaf. Tom donne et commence la manche suivante.',
          'Si plusieurs joueurs sont à égalité pour la plus petite main, c’est le premier d’entre eux qui commence, en partant de la gauche de celui qui a annoncé.',
        ],
      },
      {
        title: 'Gagner la partie',
        text: [
          'Tenez le total de chaque joueur, manche après manche.',
          { ul: [
            '<b>Au-dessus de 200,</b> vous êtes éliminé. Les autres continuent.',
            '<b>À 200 tout juste,</b> votre total redescend à 100.',
            '<b>À 100 tout juste,</b> votre total redescend à 50.',
          ] },
          { box: 'Une défaite utile', text: ['Avec un total de 166 et 4 points en main, un Assaf vous coûte 34. Cela fait 200 tout juste : vous redescendez à 100.'] },
          'Le dernier joueur en course gagne. Si tous ceux qui restent dépassent 200 dans la même manche, le plus petit total gagne. En cas d’égalité, ils jouent une manche de plus.',
        ],
      },
      {
        title: 'À décider avant de donner',
        text: [
          'Le Yaniv voyage dans les sacs à dos, et ses règles changent en route. Celles-ci sont courantes, mais ne comptent que si tout le monde est d’accord avant :',
          { ul: [
            '<b>Une autre limite :</b> annoncer avec 7 points ou moins, ou même plus, pour des manches plus rapides.',
            '<b>L’annonce fautive :</b> 30 points pour qui annonce au-dessus de la limite, ou quand ce n’est pas son tour.',
            '<b>Une partie plus courte :</b> on est éliminé au-dessus de 100.',
            '<b>Les moitiés :</b> un total de 100, 150 ou 200 tout juste est divisé par deux. Ou bien on retire 50 à chaque multiple de 50.',
            '<b>Le rejet rapide :</b> si vous jetez une seule carte et en piochez une de même rang, vous pouvez vite la poser dessus avant que le suivant joue.',
            '<b>Toutes les cartes de même rang :</b> le joueur suivant peut aussi prendre celles du milieu, mais pas dans une suite.',
            '<b>Plus de cartes :</b> mélangez deux jeux à partir de quatre joueurs.',
          ] },
          'Au Népal, où le jeu s’appelle <b>Jhyap</b> ou Dhumbal, la pénalité habituelle est de 25, et après une annonce ratée les autres ne marquent rien.',
        ],
      },
    ],
  },
}
