// Checked against: https://www.pagat.com/euchre/euchre.html (North American part), https://en.wikipedia.org/wiki/Euchre (North American rules),
// https://bicyclecards.com/how-to-play/euchre. fr.wikipedia has the history only, no rules.
// They differ on: the dealer's partner ordering up (plays with the dealer: USA, Bicycle, Wikipedia; must go alone: Canada, per pagat), the target
// (10: pagat; 5, 7 or 10: Bicycle), who leads against a lone hand (the first active player left of the dealer: Bicycle; the one left of the lone
// player: pagat, British), and a defender going alone (an option). The two points for a revoke: Wikipedia only.
export default {
  game: 'Euchre',
  cover: ['Jh', 'Jd', 'Ah', 'Kh', 'Qh'],
  en: {
    title: 'Euchre',
    subtitle: 'For four players, where the jacks have staged a coup.',
    lead: 'Five cards, five tricks, and a trump suit that somebody has to dare to choose. Win three tricks and you’re fine. Win two and you’re euchred.',
    players: '4, in two teams',
    cards: '24 cards: 9 to ace',
    goal: '10 points, over several deals',
    sections: [
      {
        title: 'Setting Up',
        text: [
          'Partners sit opposite each other. Play and deal go to the left (clockwise).',
          { h: 'The cards' },
          'Take the 9, 10, jack, queen, king and ace of each suit from a standard deck. No jokers.',
          'In a plain suit, the order is the usual one: ace (high), king, queen, jack, 10, 9. In the <b>trump suit</b>, two jacks go to the top:',
          { ul: [
            'The <b>right bower</b>, the jack of trumps, is the highest card of all.',
            'The <b>left bower</b>, the other jack of the same color, comes second.',
          ] },
          { cards: ['Jh', 'Jd', 'Ah', 'Kh', 'Qh', '10h', '9h'], caption: 'When hearts are trumps, from highest to lowest' },
          { box: 'The left bower changes suit', text: ['The left bower is a trump in every way. When hearts are trumps, the jack of diamonds is a heart. If hearts are led, it follows suit. If diamonds are led, it does not: you can’t use it as a diamond.'] },
          { h: 'The deal' },
          { ol: [
            'To choose the first dealer, deal the cards face up, one at a time. The first black jack makes its owner the dealer.',
            'The dealer shuffles and the player on the right cuts.',
            'The dealer gives 5 cards to each player in two rounds: 2 or 3 cards at a time, then the rest.',
            'The dealer puts the 4 remaining cards in the middle, face down, and turns the top one face up. This is the <b>upcard</b>.',
          ] },
          'After each deal, the player on the dealer’s left becomes the dealer.',
        ],
      },
      {
        title: 'Choosing Trumps',
        text: [
          'The team that chooses trumps are the <b>makers</b>. They have to win at least three tricks. The other team are the <b>defenders</b>.',
          { h: 'First round: the upcard' },
          'Starting on the dealer’s left, each player in turn either passes or accepts the upcard’s suit as trumps. Accepting is called ordering it up. The dealer speaks last.',
          'As soon as one player accepts, trumps are fixed. The dealer takes the upcard into their hand, whoever accepted it, and puts a card from their hand face down in its place.',
          { h: 'Second round: any other suit' },
          'If all four pass, the dealer turns the upcard face down. Starting on the dealer’s left again, each player passes or names a trump suit. It can’t be the suit that was just turned down.',
          'If all four pass again, nobody scores. The next dealer gathers the cards, shuffles and deals.',
          { h: 'Going alone' },
          'If you choose trumps, you may play without your partner. Say <b>“alone”</b> when you choose. Your partner puts their cards face down and sits this deal out. This is worth it only if you think you’ll win all five tricks. Only the player who chose trumps may go alone.',
        ],
      },
      {
        title: 'Playing',
        text: [
          'The player on the dealer’s left leads the first trick. If that player’s partner is going alone, the next player to the left leads instead.',
          { ul: [
            'You must <b>follow suit</b> if you can.',
            'If you can’t, play any card you like: a trump or not. You never have to trump, and you never have to play higher.',
            'The highest trump wins the trick. With no trumps in it, the highest card of the suit led wins.',
            'The winner leads the next trick.',
          ] },
          { cards: ['Ad', 'Kd', '9h!', '10d'], caption: 'Hearts are trumps and diamonds were led: the 9 of hearts wins' },
          { h: 'If someone doesn’t follow suit' },
          'A player who could have followed suit and didn’t has revoked. The hand stops there and the other team scores 2 points.',
        ],
      },
      {
        title: 'Scoring',
        text: [
          { table: [
            ['Makers win 3 or 4 tricks', '1 for the makers'],
            ['Makers win all 5 tricks (a march)', '2 for the makers'],
            ['A maker alone wins 3 or 4 tricks', '1 for the makers'],
            ['A maker alone wins all 5 tricks', '4 for the makers'],
            ['Makers win 2 tricks or fewer (euchred), alone or not', '2 for the defenders'],
          ], heads: ['What happened', 'Points'] },
          { h: 'Winning' },
          'The first team to reach <b>10 points</b> wins. Only one team scores in each deal, so there is never a tie.',
          { h: 'Keeping score with two fives' },
          'Each team takes two fives from the cards left out of the deck. Lay one over the other so that the number of suit symbols showing is your score.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        text: [
          'Every kitchen in the Midwest has its own euchre. These are common, but they only count if everyone agrees first:',
          { ul: [
            '<b>Stick the dealer:</b> if everyone else passes in the second round, the dealer must name a suit.',
            '<b>Canadian rule:</b> if the dealer’s partner orders up the upcard, they must go alone.',
            '<b>Defending alone:</b> a defender may also play without their partner, and scores 4 points for euchring the makers. Some allow it only against a lone maker.',
            '<b>Lead against a lone player:</b> the player on the lone player’s left leads, wherever the dealer is.',
            '<b>Need a trump to take it up:</b> the dealer may only pick up the upcard with at least one trump already in hand.',
            '<b>Farmer’s hand:</b> a hand of only 9s and 10s may be dealt again, or swap three cards with the three face-down cards.',
            '<b>A joker on top:</b> added as the highest trump, above the right bower, as in Britain, where the game goes to 11.',
            '<b>A shorter game:</b> to 5 or 7 points.',
          ] },
        ],
      },
    ],
  },
  fr: {
    title: 'L’euchre',
    subtitle: 'Pour quatre joueurs, dans un pays où les valets ont pris le pouvoir.',
    lead: 'Cinq cartes, cinq levées, et un atout que quelqu’un doit oser choisir. Trois levées, tout va bien. Deux, et vous êtes « euchré ». (Cela se prononce « youkeur ».)',
    players: '4, en deux équipes',
    cards: '24 cartes : du 9 à l’as',
    goal: '10 points, en plusieurs donnes',
    sections: [
      {
        title: 'Pour commencer',
        text: [
          'Les partenaires sont face à face. On joue et on donne vers la gauche, dans le sens des aiguilles d’une montre.',
          { h: 'Les cartes' },
          'Dans un jeu de 52 cartes, prenez les 9, 10, valets, dames, rois et as. Pas de joker.',
          'Hors atout, l’ordre est celui de toujours : as (le plus fort), roi, dame, valet, 10, 9. À l’<b>atout</b>, deux valets passent en tête :',
          { ul: [
            'Le <b>bower droit</b>, le valet d’atout, est la carte la plus forte du jeu.',
            'Le <b>bower gauche</b>, l’autre valet de la même teinte (rouge ou noire), vient juste après.',
          ] },
          { cards: ['Jh', 'Jd', 'Ah', 'Kh', 'Qh', '10h', '9h'], caption: 'À l’atout cœur, de la plus forte à la plus faible' },
          { box: 'Le bower gauche change de couleur', text: ['Le bower gauche est un atout à part entière. À l’atout cœur, le valet de carreau est un cœur. Si l’on demande cœur, il fournit. Si l’on demande carreau, il ne fournit pas : il ne peut pas servir de carreau.'] },
          { h: 'La donne' },
          { ol: [
            'Pour choisir le premier donneur, distribuez les cartes une à une, face visible. Le premier valet noir désigne le donneur.',
            'Le donneur mélange et le joueur à sa droite coupe.',
            'Le donneur donne 5 cartes à chacun en deux tours : 2 ou 3 cartes d’abord, puis le reste.',
            'Il pose les 4 cartes restantes au milieu, face cachée, et retourne celle du dessus. C’est la <b>retourne</b>.',
          ] },
          'Après chaque donne, le joueur à la gauche du donneur donne à son tour.',
        ],
      },
      {
        title: 'Choisir l’atout',
        text: [
          'L’équipe qui choisit l’atout est celle des <b>preneurs</b>. Elle doit faire au moins trois levées. L’autre équipe est en <b>défense</b>.',
          { h: 'Premier tour : la retourne' },
          'En commençant à la gauche du donneur, chacun passe ou accepte la couleur de la retourne comme atout. Le donneur parle en dernier.',
          'Dès que quelqu’un accepte, l’atout est fixé. Le donneur prend la retourne dans sa main, quel que soit le joueur qui l’a acceptée, et pose une carte de sa main face cachée à la place.',
          { h: 'Second tour : une autre couleur' },
          'Si les quatre joueurs passent, le donneur cache la retourne. En commençant de nouveau à sa gauche, chacun passe ou nomme une couleur d’atout. La couleur qui vient d’être refusée est interdite.',
          'Si tout le monde passe encore, personne ne marque. Le donneur suivant ramasse les cartes, mélange et donne.',
          { h: 'Jouer seul' },
          'Si vous choisissez l’atout, vous pouvez jouer sans votre partenaire. Dites <b>« seul »</b> au moment de choisir. Votre partenaire pose ses cartes face cachée et ne joue pas cette donne. Cela ne vaut la peine que si vous pensez faire les cinq levées. Seul le joueur qui a choisi l’atout peut jouer seul.',
        ],
      },
      {
        title: 'Le jeu',
        text: [
          'Le joueur à la gauche du donneur entame la première levée. Si son partenaire joue seul, c’est le joueur suivant à gauche qui entame.',
          { ul: [
            'Vous devez <b>fournir la couleur demandée</b> si vous le pouvez.',
            'Sinon, jouez la carte que vous voulez, atout ou non. On n’est jamais obligé de couper, ni de monter.',
            'L’atout le plus fort gagne la levée. Sans atout, c’est la carte la plus forte de la couleur demandée.',
            'Celui qui gagne la levée entame la suivante.',
          ] },
          { cards: ['Ad', 'Kd', '9h!', '10d'], caption: 'Atout cœur, carreau demandé : le 9 de cœur gagne' },
          { h: 'Si quelqu’un oublie de fournir' },
          'Un joueur qui pouvait fournir et ne l’a pas fait a commis une renonce. La donne s’arrête là et l’autre équipe marque 2 points.',
        ],
      },
      {
        title: 'Les points',
        text: [
          { table: [
            ['Les preneurs font 3 ou 4 levées', '1 pour les preneurs'],
            ['Les preneurs font les 5 levées', '2 pour les preneurs'],
            ['Un preneur seul fait 3 ou 4 levées', '1 pour les preneurs'],
            ['Un preneur seul fait les 5 levées', '4 pour les preneurs'],
            ['Les preneurs font 2 levées ou moins (« euchrés »), seul ou non', '2 pour la défense'],
          ], heads: ['Résultat', 'Points'] },
          { h: 'Gagner' },
          'La première équipe à <b>10 points</b> gagne. Une seule équipe marque à chaque donne : il n’y a donc jamais d’égalité.',
          { h: 'Marquer avec deux cinq' },
          'Chaque équipe prend deux 5 parmi les cartes écartées du jeu. Posez l’un sur l’autre de façon que le nombre de symboles visibles soit votre score.',
        ],
      },
      {
        title: 'À décider avant de donner',
        text: [
          'Chaque cuisine du Midwest a son euchre. Ces règles sont courantes, mais ne comptent que si tout le monde est d’accord avant :',
          { ul: [
            '<b>Le donneur coincé :</b> si tous les autres passent au second tour, le donneur doit nommer une couleur.',
            '<b>La règle canadienne :</b> si le partenaire du donneur accepte la retourne, il doit jouer seul.',
            '<b>Défendre seul :</b> un défenseur peut aussi jouer sans son partenaire, et marque 4 points s’il fait chuter les preneurs. Certains ne l’acceptent que contre un preneur seul.',
            '<b>L’entame contre un joueur seul :</b> c’est le joueur à sa gauche qui entame, où que soit le donneur.',
            '<b>Un atout pour prendre :</b> le donneur ne peut prendre la retourne que s’il a déjà un atout en main.',
            '<b>La main du fermier :</b> avec seulement des 9 et des 10, on redonne, ou l’on échange trois cartes contre les trois cartes cachées.',
            '<b>Le joker :</b> ajouté comme atout le plus fort, au-dessus du bower droit, comme en Grande-Bretagne, où l’on joue en 11 points.',
            '<b>Une partie plus courte :</b> en 5 ou 7 points.',
          ] },
        ],
      },
    ],
  },
}
