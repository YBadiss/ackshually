// Checked against: Jacques Proust's rules, published by the association of the château de Lavardin, where the world championship
// is played (vendomois.fr/societeArcheologique/ressources/livres/chouine.pdf), pagat.com/marriage/chouine.html,
// fr.wikipedia.org/wiki/Chouine. They differ on:
// - the quinte: 50 (Proust, Wikipedia), 100 (pagat). The book says 50, the other is in the last section.
// - a tie: play again, same dealer (Proust, pagat); counting heads (Wikipedia), last section.
// - a chouine in trumps wins the whole round (Wikipedia only), last section.
export default {
  game: 'Chouine',
  cover: ['Jh', 'Qh', 'Kh', '10h', 'Ah'],
  en: {
    title: 'La Chouine',
    subtitle: 'For two players, and five cards that end the argument at once.',
    lead: 'A game from the Loir valley, in France. Collect kings and queens, win tricks full of aces and 10s, and dream of the chouine: five cards that win on the spot.',
    players: '2',
    cards: '32 cards, from 7 to ace',
    goal: 'Two rounds of five deals won',
    sections: [
      {
        title: 'Setting Up',
        text: [
          { h: 'The cards' },
          'Take a standard deck and remove the jokers and every card from 2 to 6. That leaves eight cards in each suit. In all four suits, trumps too, the order is the same:',
          { cards: ['Ah', '10h', 'Kh', 'Qh', 'Jh', '9h', '8h', '7h'], caption: 'From strongest to weakest: the 10 comes right after the ace' },
          { table: [['11', '10', '4', '3', '2', '0']], heads: ['Ace', '10', 'King', 'Queen', 'Jack', '9, 8, 7'] },
          'That makes 120 points in the deck. The last trick adds 10. Aces and 10s are called brisques.',
          { h: 'The deal' },
          { ol: [
            'Each player draws a card. The lower one deals first; if they are equal, draw again. After that, take turns.',
            'The dealer shuffles and the opponent cuts.',
            'The dealer gives each player 5 cards, one at a time, face down, starting with the opponent.',
            'The eleventh card goes face up on the table. Its suit is trumps for this deal.',
            'The other 21 cards go face down across it, so that it can still be seen. They are the stock. The face-up card is drawn last.',
          ] },
          'If a card is seen by the wrong player, or someone has too many or too few, the same dealer deals again.',
        ],
      },
      {
        title: 'Playing',
        text: [
          'The dealer’s opponent leads the first trick. A trick is one card from each player. There are 16 in a deal, in two very different parts.',
          { h: 'While there is a stock' },
          'Play any card you like, whether you lead or answer. You don’t have to follow suit, and you don’t have to trump.',
          { ul: [
            'Two cards of the same suit: the stronger one wins.',
            'One trump and one other card: the trump wins.',
            'Two different suits, no trump: the card that was led wins.',
          ] },
          'The winner takes the trick, draws the top card of the stock, then the other player draws the next one. Both have 5 cards again, and the winner leads. You may look through your own tricks, but only at the last trick of your opponent.',
          { h: 'The 7 of trumps' },
          'If you have the 7 of trumps, you may exchange it for the face-up card, which is always as good or better. You don’t have to, and you can wait. When only two cards are left to draw, the face-up card and one other, the player about to lead must say “au sept” if nobody has made the exchange. It’s the last call: after that trick, the face-up card is drawn.',
          { h: 'When the stock is empty' },
          'Now you each have 5 cards, and the rules become strict. The leader still plays any card. The other player must:',
          { ol: [
            '<b>Follow suit</b> if they can. If a trump was led, they must play a higher trump if they have one, and a lower one if not.',
            '<b>Trump</b>, if they have no card of that suit.',
            '<b>Play any card</b>, if they have neither. It can’t win.',
          ] },
          { cards: ['Kc', '7h!'], caption: 'Hearts are trumps and the stock is empty. With no club, you must trump: the 7 takes the king' },
        ],
      },
      {
        title: 'Announcements',
        text: [
          'Some cards score when you hold them together in your hand:',
          { table: [
            ['Mariage', 'King and queen of one suit', '20', '40'],
            ['Tierce', 'King, queen and jack of one suit', '30', '60'],
            ['Quarteron', 'Ace, king, queen and jack of one suit', '40', '80'],
            ['Quinte', 'Any five aces and 10s', '50', '50'],
            ['Chouine', 'Ace, 10, king, queen and jack of one suit', 'Wins', 'Wins'],
          ], heads: ['', 'Cards', 'Points', 'In trumps'] },
          { cards: ['Kd', 'Qd', 'Jd', '|', 'As', '10s', 'Ad', '10c', 'Ac'], caption: 'A tierce, and a quinte' },
          { h: 'How to announce' },
          { ol: [
            'Say it <b>as you play a card</b> of the combination: “a tierce in diamonds”. You can do it whether you lead or answer.',
            'When your opponent has played too, show the cards, with the one you just played. An announcement that isn’t shown doesn’t count.',
            'Take back the cards you didn’t play. They stay in your hand and are played as usual.',
          ] },
          'You never have to announce: silence hides your hand. But you can announce only <b>once in each suit</b> during a deal. If you announce a mariage, you can’t turn it into a tierce later. A quinte doesn’t belong to a suit, so its cards may also be part of another announcement. You can make only one quinte in a deal.',
          { h: 'The chouine' },
          { cards: ['Ah!', '10h!', 'Kh!', 'Qh!', 'Jh!'], caption: 'Chouine! The deal is over' },
          'Whoever announces a chouine wins the deal at once, whatever the points. You may still announce one in a suit you have already used for a smaller announcement. If both players announce a chouine in the same trick, the one in trumps wins. If neither is in trumps, the first one announced wins.',
        ],
      },
      {
        title: 'Counting and Winning',
        text: [
          'After the last trick, each player adds up the cards in their tricks and their announcements. Whoever won the last trick adds 10, the “dix de der”. The higher total wins the deal.',
          { table: [['Cards', '52', '68'], ['Last trick', '10', '0'], ['Announcements', '20 (a mariage)', '40 (a mariage in trumps)'], ['Total', '82', '108']], heads: ['', 'Jeanne', 'Marcel'] },
          'Marcel wins this deal. The size of the difference doesn’t matter: a deal won is a deal won. If the totals are equal, the deal doesn’t count, and the same dealer deals again.',
          { h: 'Rounds' },
          'The first player to win <b>five deals</b> wins the round (manche). The first to win <b>two rounds</b> wins the match. The player who drew the higher card at the start deals first in the second round. If a third round is needed, the belle, draw again for the deal.',
          { h: 'A mistake when drawing' },
          'If you draw or see a card meant for your opponent, or draw two, your opponent chooses: go on, or play the deal again with the same dealer. If you do it twice in the same deal, you lose that deal.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        text: [
          'The Chouine changes along the river. These are common, but they only count if everyone agrees first:',
          { ul: [
            '<b>A quinte at 100</b> points instead of 50.',
            '<b>A chouine in trumps</b> wins the whole round, not just the deal.',
            '<b>A tie</b> is settled by counting the heads in each player’s tricks: 3 for a king, 2 for a queen, 1 for a jack.',
            '<b>A shorter match:</b> rounds of three deals, or a single round.',
            '<b>Three or four players:</b> 3 cards each instead of 5, and the next card sets the trump suit. Agree on how to adapt the announcements: with 3 cards, nobody can hold a chouine.',
          ] },
        ],
      },
    ],
  },
  fr: {
    title: 'La chouine',
    subtitle: 'Pour deux joueurs, et cinq cartes qui mettent fin à la discussion.',
    lead: 'Un jeu de la vallée du Loir. Réunissez rois et dames, gagnez des plis pleins d’as et de 10, et rêvez de la chouine : cinq cartes qui font gagner sur-le-champ.',
    players: '2',
    cards: '32 cartes, du 7 à l’as',
    goal: 'Deux manches de cinq parties gagnées',
    sections: [
      {
        title: 'Pour commencer',
        text: [
          { h: 'Les cartes' },
          'Prenez un jeu de 32 cartes, ou un jeu de 52 sans les jokers ni les cartes de 2 à 6. L’ordre est le même dans les quatre couleurs, atout compris :',
          { cards: ['Ah', '10h', 'Kh', 'Qh', 'Jh', '9h', '8h', '7h'], caption: 'De la plus forte à la plus faible : le 10 vient juste après l’as' },
          { table: [['11', '10', '4', '3', '2', '0']], heads: ['As', '10', 'Roi', 'Dame', 'Valet', '9, 8, 7'] },
          'Cela fait 120 points dans le jeu. Le dernier pli en ajoute 10. Les as et les 10 s’appellent des brisques.',
          { h: 'La donne' },
          { ol: [
            'Chacun tire une carte. La plus faible donne en premier ; si elles sont égales, on recommence. Ensuite, on donne à tour de rôle.',
            'Le donneur mélange, et l’adversaire coupe.',
            'Le donneur distribue 5 cartes à chacun, une par une, face cachée, en commençant par l’adversaire.',
            'Il pose la onzième carte face visible sur la table : c’est la retourne. Sa couleur est l’atout de cette partie.',
            'Il pose les 21 autres cartes face cachée en travers, pour qu’on voie toujours la retourne. C’est le talon. La retourne se pioche en dernier.',
          ] },
          'Si une carte a été vue par le mauvais joueur, ou si quelqu’un en a trop ou pas assez, il y a maldonne : le même donneur redonne.',
        ],
      },
      {
        title: 'Le jeu',
        text: [
          'L’adversaire du donneur entame le premier pli. Un pli, c’est une carte de chaque joueur. Il y en a 16 par partie, en deux temps très différents.',
          { h: 'Tant qu’il y a un talon' },
          'Jouez la carte que vous voulez, à l’entame comme en réponse. On n’est obligé ni de fournir la couleur, ni de couper.',
          { ul: [
            'Deux cartes de la même couleur : la plus forte gagne.',
            'Un atout et une autre carte : l’atout gagne.',
            'Deux couleurs différentes, sans atout : la carte d’entame gagne.',
          ] },
          'Le gagnant ramasse le pli et pioche la carte du dessus du talon, puis l’autre joueur pioche la suivante. Chacun a de nouveau 5 cartes, et le gagnant entame. Vous pouvez regarder vos propres plis, mais seulement le dernier de votre adversaire.',
          { h: 'Le 7 d’atout' },
          'Si vous avez le 7 d’atout, vous pouvez l’échanger contre la retourne, qui n’est jamais moins bonne. Rien ne vous y oblige, et vous pouvez attendre. Quand il ne reste que deux cartes à piocher, la retourne et une autre, le joueur qui va entamer doit dire « au sept » si l’échange n’a pas été fait. C’est le dernier appel : après ce pli, la retourne est piochée.',
          { h: 'Quand le talon est vide' },
          'Chacun a alors 5 cartes, et les règles deviennent strictes. Celui qui entame joue toujours ce qu’il veut. L’autre doit :',
          { ol: [
            '<b>Fournir</b> la couleur s’il le peut. Si l’on demande atout, il doit monter, c’est-à-dire jouer un atout plus fort s’il en a un, et sinon un plus faible.',
            '<b>Couper</b>, s’il n’a pas la couleur.',
            '<b>Jouer n’importe quelle carte</b>, s’il n’a ni l’une ni l’autre. Elle ne peut pas gagner.',
          ] },
          { cards: ['Kc', '7h!'], caption: 'Atout cœur, et le talon est vide. Sans trèfle, vous devez couper : le 7 prend le roi' },
        ],
      },
      {
        title: 'Les annonces',
        text: [
          'Certaines cartes rapportent des points quand vous les réunissez dans votre main :',
          { table: [
            ['Mariage', 'Roi et dame d’une même couleur', '20', '40'],
            ['Tierce', 'Roi, dame et valet d’une même couleur', '30', '60'],
            ['Quarteron', 'As, roi, dame et valet d’une même couleur', '40', '80'],
            ['Quinte', 'Cinq brisques, n’importe lesquelles', '50', '50'],
            ['Chouine', 'As, 10, roi, dame et valet d’une même couleur', 'Gagne', 'Gagne'],
          ], heads: ['', 'Cartes', 'Points', 'À l’atout'] },
          { cards: ['Kd', 'Qd', 'Jd', '|', 'As', '10s', 'Ad', '10c', 'Ac'], caption: 'Une tierce, et une quinte' },
          { h: 'Comment annoncer' },
          { ol: [
            'Annoncez <b>en jouant une carte</b> de la combinaison : « tierce à carreau ». C’est possible à l’entame comme en réponse.',
            'Quand l’adversaire a joué à son tour, montrez les cartes, avec celle que vous venez de jouer. Une annonce qui n’est pas montrée ne compte pas.',
            'Reprenez les cartes que vous n’avez pas jouées. Elles restent dans votre main et se jouent normalement.',
          ] },
          'On n’est jamais obligé d’annoncer : se taire cache votre jeu. Mais on n’annonce qu’<b>une fois par couleur</b> dans une partie. Si vous annoncez un mariage, vous ne pourrez pas en faire une tierce plus tard. La quinte n’a pas de couleur : ses cartes peuvent aussi servir à une autre annonce. On ne fait qu’une quinte par partie.',
          { h: 'La chouine' },
          { cards: ['Ah!', '10h!', 'Kh!', 'Qh!', 'Jh!'], caption: 'Chouine ! La partie est finie' },
          'Celui qui annonce une chouine gagne la partie aussitôt, quels que soient les points. On peut encore l’annoncer dans une couleur qui a déjà servi à une annonce plus petite. Si les deux joueurs annoncent une chouine dans le même pli, celle à l’atout l’emporte. Si aucune n’est à l’atout, c’est la première annoncée.',
        ],
      },
      {
        title: 'Compter et gagner',
        text: [
          'Après le dernier pli, chacun additionne les cartes de ses plis et ses annonces. Celui qui a fait le dernier pli ajoute 10 points : c’est le « dix de der ». Le total le plus élevé gagne la partie.',
          { table: [['Cartes', '52', '68'], ['Dernier pli', '10', '0'], ['Annonces', '20 (un mariage)', '40 (un mariage d’atout)'], ['Total', '82', '108']], heads: ['', 'Jeanne', 'Marcel'] },
          'Marcel gagne cette partie. Peu importe l’écart : une partie gagnée est une partie gagnée. Si les totaux sont égaux, la partie est nulle, et le même donneur redonne.',
          { h: 'Les manches' },
          'Le premier à gagner <b>cinq parties</b> remporte la manche. Le premier à gagner <b>deux manches</b> remporte le match. Celui qui a tiré la plus forte carte au départ donne en premier dans la deuxième manche. S’il faut une troisième manche, la belle, on refait un tirage.',
          { h: 'Une erreur en piochant' },
          'Si vous piochez ou voyez une carte destinée à votre adversaire, ou si vous en piochez deux, c’est lui qui choisit : continuer, ou rejouer la partie avec le même donneur. À la deuxième erreur dans la même partie, vous la perdez.',
        ],
      },
      {
        title: 'À décider avant de donner',
        text: [
          'La chouine change au fil de la rivière. Ces règles sont courantes, mais ne comptent que si tout le monde est d’accord avant :',
          { ul: [
            '<b>La quinte à 100</b> points au lieu de 50.',
            '<b>La chouine d’atout</b> fait gagner toute la manche, et pas seulement la partie.',
            '<b>L’égalité</b> se départage en comptant les têtes dans les plis de chacun : 3 pour un roi, 2 pour une dame, 1 pour un valet.',
            '<b>Un match plus court :</b> des manches de trois parties, ou une seule manche.',
            '<b>À trois ou à quatre :</b> 3 cartes chacun au lieu de 5, et la carte suivante fixe l’atout. Décidez comment adapter les annonces : avec 3 cartes, personne ne peut avoir une chouine.',
          ] },
        ],
      },
    ],
  },
}
