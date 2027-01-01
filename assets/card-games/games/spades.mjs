// Checked against: https://www.pagat.com/auctionwhist/spades.html, https://en.wikipedia.org/wiki/Spades_(card_game), https://bicyclecards.com/how-to-play/spades
// They differ on: missing your bid (minus 10 a trick: pagat, Wikipedia; zero: Bicycle), nil (Bicycle has none: at least 1), blind nil (an option in
// pagat, very common in Wikipedia: in the last section), and the lead of the first trick (any suit but spades: pagat; any card: Wikipedia). The
// tricks of a failed nil don't help the partner but count as bags: pagat. A tie at 500: one more deal (Bicycle, Wikipedia).
// No French source describes the rules; the French follows the same ones.
export default {
  game: 'Spades',
  cover: ['10s', 'Js', 'As', 'Ks', 'Qs'],
  en: {
    title: 'Spades',
    subtitle: 'For four players. Guess which suit is trumps.',
    lead: 'Look at your cards and say how many tricks you’ll win. Win fewer and you’ll pay for it. Win too many and you’ll pay for that too, only later.',
    players: '4, in two teams',
    cards: '52 cards, no jokers',
    goal: '500 points, over several deals',
    sections: [
      {
        title: 'Setting Up',
        text: [
          'Partners sit opposite each other. Play and deal go to the left (clockwise).',
          { h: 'The cards' },
          'In every suit, from highest to lowest: ace, king, queen, jack, 10, 9, 8, 7, 6, 5, 4, 3, 2. <b>Spades are always trumps:</b> any spade beats any card of another suit.',
          { cards: ['2s!', '|', 'Ah', 'Kh', 'Ad'], caption: 'The 2 of spades beats all of these' },
          { h: 'The deal' },
          { ol: [
            'Each player draws a card. The highest deals first. If the highest are equal, those players draw again.',
            'The dealer shuffles and the player on the right cuts.',
            'The dealer gives out the whole deck, one card at a time, face down. Each player has 13 cards.',
          ] },
          'After each deal, the player on the dealer’s left becomes the dealer. If someone has the wrong number of cards, the same dealer deals again.',
        ],
      },
      {
        title: 'Bidding',
        text: [
          'Starting on the dealer’s left, each player says one number: how many of the 13 tricks they expect to win. Everyone bids once. You can’t pass, and you can’t change your bid. It doesn’t have to be higher than the one before.',
          'Add your bid to your partner’s: that’s the number of tricks your <b>team</b> has to win. It doesn’t matter which of you wins them.',
          { h: 'Nil' },
          'A bid of zero is called <b>nil</b>. It is a promise that you won’t win a single trick. Your partner still bids, and plays for their own number. If you don’t want to risk a nil, bid at least 1.',
        ],
      },
      {
        title: 'Playing',
        text: [
          'The player on the dealer’s left leads the first trick.',
          { ul: [
            'You must <b>follow suit</b> if you can. If you can’t, play any card: a spade or not.',
            'The highest spade wins the trick. With no spades in it, the highest card of the suit led wins.',
            'The winner leads the next trick.',
          ] },
          { cards: ['10d', 'Kd', '4s!', 'Ad'], caption: 'Diamonds were led: the 4 of spades wins the trick' },
          { box: 'Breaking spades', text: ['You can’t <b>lead</b> a spade until someone has played one on another suit’s trick. That is called breaking spades. One exception: if you have nothing but spades left, you may lead one. You can always play a spade when you can’t follow suit, even on the first trick.'] },
        ],
      },
      {
        title: 'Scoring',
        text: [
          { table: [
            ['Your team makes its bid', '10 for each trick bid, plus 1 for each extra trick'],
            ['Your team misses its bid', 'Minus 10 for each trick bid'],
            ['A nil succeeds', 'Plus 100'],
            ['A nil fails', 'Minus 100'],
          ], heads: ['What happened', 'Points'] },
          'Your team bid 5 in all. With 7 tricks, you score 52. With 4 tricks, you lose 50.',
          { h: 'Bags' },
          'Each extra trick is a <b>bag</b>. It is worth 1 point, but bags add up from deal to deal. Every time your team reaches <b>10 bags</b>, it loses <b>100 points</b>. Bags beyond the tenth count toward the next ten.',
          { box: 'An example', text: ['Your team has 268 points and 8 bags. You bid 6 and win 9 tricks: 63 points and 3 more bags. That makes 11 bags, so you lose 100. Your score is 268 + 63 − 100 = 231, and you start again with 1 bag.'] },
          { h: 'Counting a nil' },
          'A nil is counted on its own, and the partner’s bid is counted beside it. If the nil succeeds and the partner bid 4 and won 5 tricks, the team scores 100 + 41 = 141.',
          'If the nil fails, the tricks won by the nil player don’t help the partner make their bid, but they do count as bags. If the partner bid 4 and won 4, and the nil player won 1, the team scores 40 + 1 − 100 = −59, and has one more bag.',
          { h: 'Winning' },
          'The first team to have <b>500 points or more</b> at the end of a deal wins. If both teams get there in the same deal, the higher score wins. Still equal? Play another deal.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        newPage: true,
        text: [
          'Every table has its own Spades. These are common, but they only count if everyone agrees first:',
          { ul: [
            '<b>Blind nil:</b> you bid nil before looking at your cards, for plus or minus 200. It is kept for a team at least 100 points behind. Before the first trick, the bidder gives two cards to their partner, face down, and gets two back.',
            '<b>Passing on a nil:</b> the nil player swaps one card with their partner.',
            '<b>A failed nil’s tricks</b> count toward the partner’s bid.',
            '<b>Jokers:</b> the two jokers are the highest spades, and the 2 of hearts and the 2 of clubs are left out.',
            '<b>At least four:</b> a team must bid 4 or more in all.',
            '<b>Ten for two hundred:</b> a team bid of 10 is worth plus or minus 200.',
            '<b>Losing at the bottom:</b> a team that falls to minus 200, or minus 500, loses the game.',
            '<b>Not following suit when you could:</b> there are two known penalties. Either the team misses its bid, or it has to win three more tricks to make it.',
          ] },
        ],
      },
    ],
  },
  fr: {
    title: 'Le pique (Spades)',
    subtitle: 'Pour quatre joueurs. Devinez quelle couleur est l’atout.',
    lead: 'Regardez vos cartes et dites combien de levées vous ferez. Si vous en faites moins, vous payez. Si vous en faites trop, vous payez aussi, mais plus tard.',
    players: '4, en deux équipes',
    cards: '52 cartes, sans joker',
    goal: '500 points, en plusieurs donnes',
    sections: [
      {
        title: 'Pour commencer',
        text: [
          'Les partenaires sont face à face. On joue et on donne vers la gauche, dans le sens des aiguilles d’une montre.',
          { h: 'Les cartes' },
          'Dans chaque couleur, de la plus forte à la plus faible : as, roi, dame, valet, 10, 9, 8, 7, 6, 5, 4, 3, 2. <b>Le pique est toujours l’atout :</b> n’importe quel pique bat n’importe quelle carte d’une autre couleur.',
          { cards: ['2s!', '|', 'Ah', 'Kh', 'Ad'], caption: 'Le 2 de pique bat toutes celles-ci' },
          { h: 'La donne' },
          { ol: [
            'Chacun tire une carte. La plus forte donne en premier. En cas d’égalité pour la plus forte, ces joueurs retirent.',
            'Le donneur mélange et le joueur à sa droite coupe.',
            'Le donneur distribue tout le paquet, une carte à la fois, face cachée. Chacun a 13 cartes.',
          ] },
          'Après chaque donne, le joueur à la gauche du donneur donne à son tour. Si quelqu’un n’a pas le bon nombre de cartes, le même donneur redonne.',
        ],
      },
      {
        title: 'Les annonces',
        text: [
          'En commençant à la gauche du donneur, chacun dit un nombre : combien des 13 levées il pense faire. Chacun annonce une seule fois. On ne peut ni passer, ni changer d’avis. L’annonce n’a pas à être plus haute que la précédente.',
          'Ajoutez votre annonce à celle de votre partenaire : c’est le nombre de levées que votre <b>équipe</b> doit faire. Peu importe lequel des deux les fait.',
          { h: 'Le nil' },
          'Annoncer zéro s’appelle un <b>nil</b>. C’est la promesse de ne faire aucune levée. Votre partenaire annonce quand même, et joue pour son propre nombre. Si vous ne voulez pas risquer un nil, annoncez au moins 1.',
        ],
      },
      {
        title: 'Le jeu',
        text: [
          'Le joueur à la gauche du donneur entame la première levée.',
          { ul: [
            'Vous devez <b>fournir la couleur demandée</b> si vous le pouvez. Sinon, jouez la carte que vous voulez, pique ou non.',
            'Le pique le plus fort gagne la levée. Sans pique, c’est la carte la plus forte de la couleur demandée.',
            'Celui qui gagne la levée entame la suivante.',
          ] },
          { cards: ['10d', 'Kd', '4s!', 'Ad'], caption: 'Carreau demandé : le 4 de pique gagne la levée' },
          { box: 'Ouvrir les piques', text: ['On ne peut pas <b>entamer</b> à pique tant que personne n’a joué un pique sur une autre couleur. Ce premier pique « ouvre » les piques. Une exception : si vous n’avez plus que des piques, vous pouvez en entamer un. Et vous pouvez toujours jouer un pique quand vous n’avez pas la couleur demandée, même à la première levée.'] },
        ],
      },
      {
        title: 'Les points',
        text: [
          { table: [
            ['Votre équipe tient son annonce', '10 par levée annoncée, plus 1 par levée en trop'],
            ['Votre équipe ne la tient pas', 'Moins 10 par levée annoncée'],
            ['Un nil réussi', 'Plus 100'],
            ['Un nil raté', 'Moins 100'],
          ], heads: ['Résultat', 'Points'] },
          'Votre équipe annonce 5 en tout. Avec 7 levées, elle marque 52 ; avec 4, moins 50.',
          { h: 'Les sacs' },
          'Chaque levée en trop est un <b>sac</b>. Il vaut 1 point, mais les sacs s’accumulent d’une donne à l’autre. Chaque fois que votre équipe arrive à <b>10 sacs</b>, elle perd <b>100 points</b>. Les sacs au-delà du dixième comptent pour les dix suivants.',
          { box: 'Un exemple', text: ['Votre équipe a 268 points et 8 sacs. Vous annoncez 6 et faites 9 levées : 63 points et 3 sacs de plus. Cela fait 11 sacs, donc vous perdez 100. Votre score est de 268 + 63 − 100 = 231, et vous repartez avec 1 sac.'] },
          { h: 'Compter un nil' },
          'Le nil et l’annonce du partenaire se comptent à part. Si le nil réussit et que le partenaire a annoncé 4 et fait 5 levées, l’équipe marque 100 + 41 = 141.',
          'Si le nil rate, les levées de ce joueur n’aident pas son partenaire à tenir son annonce, mais elles comptent comme des sacs. Si le partenaire a annoncé 4 et fait 4, et que le joueur au nil a fait 1 levée, l’équipe marque 40 + 1 − 100 = −59, et a un sac de plus.',
          { h: 'Gagner' },
          'La première équipe à avoir <b>500 points ou plus</b> à la fin d’une donne gagne. Si les deux y arrivent dans la même donne, le score le plus élevé gagne. Encore égalité ? On rejoue une donne.',
        ],
      },
      {
        title: 'À décider avant de donner',
        newPage: true,
        text: [
          'Chaque table a ses règles. Celles-ci sont courantes, mais ne comptent que si tout le monde est d’accord avant :',
          { ul: [
            '<b>Le nil à l’aveugle :</b> on l’annonce avant de regarder ses cartes, pour plus ou moins 200 points. Il est réservé à une équipe qui a au moins 100 points de retard. Avant la première levée, ce joueur donne deux cartes à son partenaire, face cachée, et en reçoit deux.',
            '<b>L’échange sur un nil :</b> le joueur au nil échange une carte avec son partenaire.',
            '<b>Les levées d’un nil raté</b> comptent pour l’annonce du partenaire.',
            '<b>Les jokers :</b> les deux jokers sont les piques les plus forts, et l’on retire le 2 de cœur et le 2 de trèfle.',
            '<b>Quatre au moins :</b> une équipe doit annoncer 4 ou plus en tout.',
            '<b>Dix pour deux cents :</b> une annonce d’équipe de 10 vaut plus ou moins 200 points.',
            '<b>Perdre par le bas :</b> une équipe qui tombe à moins 200, ou à moins 500, perd la partie.',
            '<b>Ne pas fournir alors qu’on le pouvait :</b> deux pénalités existent. Soit l’équipe rate son annonce, soit elle doit faire trois levées de plus pour la tenir.',
          ] },
        ],
      },
    ],
  },
}
