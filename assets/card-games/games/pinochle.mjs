// Checked against: https://www.pagat.com/marriage/pinmain.html (David Dailey), https://howell.seattle.wa.us/games/rules/pinochle.shtml,
// https://en.wikipedia.org/wiki/Pinochle; the options of https://500.trickstercards.com/help/pinochle-rules/ show what varies.
// They differ on: cards passed (4: pagat, and "more commonly" per Howell; 3: Howell), an extra king or queen with a run (nothing: Howell, Wikipedia,
// and "more usual" per pagat; 40: pagat's own family), when the bidder melds (after both passes: pagat; between them: Howell), having to beat the
// card in a plain suit (yes: pagat, Howell; no: books since 1945), trumping when you can't beat a trump (yes: pagat, Wikipedia; no: Howell), and the
// meld of a team that wins no points in tricks (lost, except nines of trumps: pagat; all lost: Howell, ours).
// Minimum bid 250 and 1500 points: pagat and Howell. No French source describes this game; the French follows the same rules.
export default {
  game: 'Pinochle',
  cover: ['Kd', 'Jd', 'Qs', 'Ks', 'As'],
  en: {
    title: 'Pinochle',
    subtitle: 'For four players, two of everything, and one odd couple.',
    lead: 'The odd couple is the jack of diamonds and the queen of spades: together, they’re a pinochle. Bid, show your best combinations, then win the tricks that pay for your bid. This is the single-deck partnership auction game.',
    players: '4, in two teams',
    cards: '48 cards: 9 to ace, twice',
    goal: '1500 points, over several deals',
    sections: [
      {
        title: 'Setting Up',
        text: [
          'Partners sit opposite each other. Everything goes to the left (clockwise).',
          { h: 'The cards' },
          'A pinochle deck has two copies of each 9, 10, jack, queen, king and ace. You can make one from two standard decks: leave out the 2s to 8s and the jokers.',
          { cards: ['Ah', '10h', 'Kh', 'Qh', 'Jh', '9h'], caption: 'From highest to lowest: the 10 comes right after the ace' },
          { h: 'The deal' },
          'Choose the first dealer in any way you like. The dealer shuffles, the player on the right cuts, and the dealer gives out all the cards, three at a time. Each player has 12. After each deal, the player on the dealer’s left becomes the dealer.',
        ],
      },
      {
        title: 'The Bidding',
        text: [
          'You bid the number of points your team will make in this deal, counting its combinations (the <b>meld</b>) and its tricks. The tricks hold 250 points in all.',
          { ul: [
            'The player on the dealer’s left speaks first. Bid or pass.',
            'The first bid is at least <b>250</b>. Each bid is higher than the last, by 10 or any multiple of 10.',
            'Once you pass, you’re out of the bidding. It goes on until only one player is left.',
            'If the first three players all pass, the dealer must take the bid at 250.',
          ] },
          'You name no suit while bidding. The winner, the <b>declarer</b>, then chooses the trump suit.',
          { h: 'Passing cards' },
          { ol: [
            'The declarer’s partner chooses 4 cards and passes them to the declarer, face down.',
            'The declarer looks at them, then passes 4 cards back. They can be some of the same ones.',
          ] },
          'The other team doesn’t pass cards.',
        ],
      },
      {
        title: 'The Meld',
        text: [
          'All four players now lay their combinations face up on the table. Each team adds up the points of both partners.',
          { h: 'In a suit' },
          { table: [
            ['Run: ace, 10, king, queen, jack of trumps', '150', '1500'],
            ['Royal marriage: king and queen of trumps', '40', '80'],
            ['Marriage: king and queen of another suit', '20', '40'],
            ['Nine of trumps (the dix, said “deece”)', '10', '20'],
          ], heads: ['Combination', 'Once', 'Twice'] },
          { h: 'Around: one in each of the four suits' },
          { table: [
            ['Aces', '100', '1000'],
            ['Kings', '80', '800'],
            ['Queens', '60', '600'],
            ['Jacks', '40', '400'],
          ], heads: ['Combination', 'Once', 'Twice'] },
          { h: 'Pinochle' },
          { table: [
            ['Jack of diamonds and queen of spades', '40', '300'],
          ], heads: ['Combination', 'Once', 'Twice'] },
          '“Twice” means both copies of every card, in one player’s hand. Tens around are worth nothing.',
          { h: 'Using a card more than once' },
          'There are three groups: in a suit, around, and pinochle. A card can count once in each group, but never twice in the same group. So a queen of spades can be in a marriage, in queens around and in a pinochle.',
          { ul: [
            'The king and queen inside a run don’t also make a royal marriage.',
            'A run with one more king and one more queen of trumps is worth 150 + 40 = 190. With only one extra king, or one extra queen, it is worth 150.',
            'One king and two queens of a suit make one marriage, not two.',
          ] },
          { cards: ['Ah', '10h', 'Kh', 'Qh', 'Jh', '9h', '|', 'Ks', 'Qs', '|', 'Jd'], caption: 'Hearts are trumps: run 150, nine 10, marriage 20, pinochle 40. In all, 220' },
          { h: 'Can you still make it?' },
          'If the declarer’s team is more than 250 points short of its bid, it can’t get there. The deal isn’t played. Even when it is still possible, the declarer may give up before the first trick. In both cases, the team loses its bid, and the other team scores its own meld.',
          'Otherwise, everyone takes their cards back in hand.',
        ],
      },
      {
        title: 'The Tricks',
        text: [
          'The declarer leads the first trick, with any card. The winner of each trick leads the next. Here the rules are strict:',
          { ol: [
            '<b>Follow suit if you can.</b> You must also beat the card that is winning the trick, if you can, even if it is your partner’s.',
            '<b>No card of that suit? Play a trump,</b> if you have one. If the trick already holds a trump, you must beat it if you can. If you can’t, you still have to play a trump.',
            '<b>Neither?</b> Play any card.',
          ] },
          'If another suit was led and someone has already trumped, you can’t beat the trump by following suit. Then play any card of the suit led.',
          'The highest trump wins the trick. With no trumps in it, the highest card of the suit led wins. Of two identical cards, the <b>first one played</b> wins.',
          { cards: ['Kd', '10d', 'Ad!', 'Ad'], caption: 'Diamonds were led and aren’t trumps: the first ace wins' },
          { h: 'Points in the tricks' },
          'Each <b>ace, 10 and king</b> you win is worth 10 points. Queens, jacks and nines are worth nothing. The last trick is worth 10 more. That makes 240 + 10 = 250 points in every deal.',
        ],
      },
      {
        title: 'Scoring',
        text: [
          { table: [
            ['The declarer’s team makes its bid', 'It scores all its meld and trick points, even above the bid.'],
            ['The declarer’s team falls short', 'It scores nothing, and loses the amount of its bid. This is called going set.'],
            ['The other team', 'It scores its meld and its trick points. But if it wins no points at all in the tricks, its meld is lost too.'],
          ] },
          'Scores can go below zero.',
          { box: 'An example', text: ['Your team bid 320 and has 220 in meld. It needs 100 more. With 130 points in tricks, you score 220 + 130 = 350. With 90, you have only 310: you lose 320 points. The other team, with 40 in meld and 160 in tricks, scores 200.'] },
          { h: 'Winning' },
          'The first team to reach <b>1500 points</b> at the end of a deal wins. If both teams get there in the same deal, the declarer’s team wins, whatever the scores.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        newPage: true,
        text: [
          'Nobody plays pinochle quite like their neighbors. These are common, but they only count if everyone agrees first:',
          { ul: [
            '<b>Passing:</b> three cards, two, or none. Without passing, the lowest bid goes down to 150 or so.',
            '<b>Everyone passes:</b> deal again, instead of leaving the bid to the dealer.',
            '<b>Extra king or queen of trumps:</b> 40 points for each one added to a run.',
            '<b>No big doubles:</b> two of the same combination are worth just twice as much.',
            '<b>Easier tricks:</b> you only have to beat the winning card when trumps are led.',
            '<b>Trick points:</b> aces and 10s for 10, kings and queens for 5. The total is still 250.',
            '<b>Saving the nine:</b> a team with no points in tricks keeps the points for its nines of trumps.',
            '<b>Five nines:</b> a player dealt five nines may ask for a new deal.',
            '<b>Small numbers:</b> divide everything by 10, and play to 150.',
            '<b>A mistake in the tricks:</b> agree on its price. For instance, the team at fault goes set.',
          ] },
        ],
      },
    ],
  },
  fr: {
    title: 'Le pinochle',
    subtitle: 'Pour quatre joueurs, tout en double, et un drôle de couple.',
    lead: 'Le drôle de couple, c’est le valet de carreau et la dame de pique : ensemble, ils font un pinochle. Misez, montrez vos combinaisons, puis gagnez les levées qui paieront votre enchère. Voici le jeu aux enchères par équipes, à un seul paquet.',
    players: '4, en deux équipes',
    cards: '48 cartes : du 9 à l’as, en double',
    goal: '1500 points, en plusieurs donnes',
    sections: [
      {
        title: 'Pour commencer',
        text: [
          'Les partenaires sont face à face. Tout se fait vers la gauche, dans le sens des aiguilles d’une montre.',
          { h: 'Les cartes' },
          'Un jeu de pinochle contient deux exemplaires de chaque 9, 10, valet, dame, roi et as. Vous pouvez le composer avec deux jeux de 52 cartes : retirez les cartes de 2 à 8 et les jokers.',
          { cards: ['Ah', '10h', 'Kh', 'Qh', 'Jh', '9h'], caption: 'De la plus forte à la plus faible : le 10 vient juste après l’as' },
          { h: 'La donne' },
          'Choisissez le premier donneur comme vous voulez. Il mélange, le joueur à sa droite coupe, et il distribue toutes les cartes, trois par trois. Chacun en a 12. Après chaque donne, le joueur à la gauche du donneur donne à son tour.',
        ],
      },
      {
        title: 'Les enchères',
        text: [
          'Votre enchère est le nombre de points que votre équipe fera dans cette donne, avec ses combinaisons (les <b>annonces</b>) et ses levées. Les levées contiennent 250 points en tout.',
          { ul: [
            'Le joueur à la gauche du donneur parle le premier. On enchérit ou on passe.',
            'La première enchère est d’au moins <b>250</b>. Chaque enchère dépasse la précédente, de 10 ou d’un multiple de 10.',
            'Une fois que vous avez passé, vous ne pouvez plus enchérir. On continue jusqu’à ce qu’il ne reste qu’un joueur.',
            'Si les trois premiers joueurs passent, le donneur doit prendre à 250.',
          ] },
          'On ne nomme aucune couleur pendant les enchères. C’est ensuite que le gagnant, le <b>preneur</b>, choisit l’atout.',
          { h: 'L’échange' },
          { ol: [
            'Le partenaire du preneur choisit 4 cartes et les lui passe, face cachée.',
            'Le preneur les regarde, puis rend 4 cartes. Il peut rendre certaines de celles qu’il vient de recevoir.',
          ] },
          'L’autre équipe n’échange pas de cartes.',
        ],
      },
      {
        title: 'Les annonces',
        text: [
          'Les quatre joueurs étalent alors leurs combinaisons sur la table, face visible. Chaque équipe additionne les points des deux partenaires.',
          { h: 'Dans une couleur' },
          { table: [
            ['Suite : as, 10, roi, dame et valet d’atout', '150', '1500'],
            ['Mariage royal : roi et dame d’atout', '40', '80'],
            ['Mariage : roi et dame d’une autre couleur', '20', '40'],
            ['Neuf d’atout (appelé le « dix »)', '10', '20'],
          ], heads: ['Combinaison', 'Simple', 'Double'] },
          { h: 'Carré : une carte dans chacune des quatre couleurs' },
          { table: [
            ['As', '100', '1000'],
            ['Rois', '80', '800'],
            ['Dames', '60', '600'],
            ['Valets', '40', '400'],
          ], heads: ['Combinaison', 'Simple', 'Double'] },
          { h: 'Pinochle' },
          { table: [
            ['Valet de carreau et dame de pique', '40', '300'],
          ], heads: ['Combinaison', 'Simple', 'Double'] },
          '« Double » veut dire les deux exemplaires de chaque carte, dans la main d’un seul joueur. Un carré de 10 ne vaut rien.',
          { h: 'Une carte qui sert plusieurs fois' },
          'Il y a trois groupes : dans une couleur, carré, et pinochle. Une carte peut compter une fois dans chaque groupe, jamais deux fois dans le même. Une dame de pique peut donc servir à un mariage, à un carré de dames et à un pinochle.',
          { ul: [
            'Le roi et la dame d’une suite ne font pas en plus un mariage royal.',
            'Une suite avec un roi et une dame d’atout de plus vaut 150 + 40 = 190. Avec un seul roi, ou une seule dame en plus, elle vaut 150.',
            'Un roi et deux dames d’une même couleur font un mariage, pas deux.',
          ] },
          { cards: ['Ah', '10h', 'Kh', 'Qh', 'Jh', '9h', '|', 'Ks', 'Qs', '|', 'Jd'], caption: 'Atout cœur : suite 150, neuf 10, mariage 20, pinochle 40. En tout, 220' },
          { h: 'Est-ce encore possible ?' },
          'S’il manque plus de 250 points à l’équipe du preneur pour atteindre son enchère, elle ne peut plus y arriver. La donne n’est pas jouée. Même si c’est encore possible, le preneur peut abandonner avant la première levée. Dans les deux cas, son équipe perd son enchère, et l’autre équipe marque ses annonces.',
          'Sinon, chacun reprend ses cartes en main.',
        ],
      },
      {
        title: 'Les levées',
        text: [
          'Le preneur entame la première levée, avec la carte qu’il veut. Celui qui gagne une levée entame la suivante. Ici, les règles sont strictes :',
          { ol: [
            '<b>Fournissez la couleur demandée si vous le pouvez.</b> Vous devez aussi battre la carte qui gagne la levée, si vous le pouvez, même si c’est celle de votre partenaire.',
            '<b>Pas cette couleur ? Jouez atout,</b> si vous en avez. S’il y a déjà un atout dans la levée, vous devez le battre si vous le pouvez. Sinon, vous devez quand même jouer un atout.',
            '<b>Ni l’un ni l’autre ?</b> Jouez la carte que vous voulez.',
          ] },
          'Si l’on a demandé une autre couleur que l’atout et que quelqu’un a déjà coupé, vous ne pouvez pas battre cet atout en fournissant. Jouez alors n’importe quelle carte de la couleur demandée.',
          'L’atout le plus fort gagne la levée. Sans atout, c’est la carte la plus forte de la couleur demandée. De deux cartes identiques, c’est la <b>première jouée</b> qui gagne.',
          { cards: ['Kd', '10d', 'Ad!', 'Ad'], caption: 'Carreau demandé, et ce n’est pas l’atout : le premier as gagne' },
          { h: 'Les points des levées' },
          'Chaque <b>as, 10 et roi</b> gagné vaut 10 points. Les dames, les valets et les neuf ne valent rien. La dernière levée vaut 10 de plus. Cela fait 240 + 10 = 250 points à chaque donne.',
        ],
      },
      {
        title: 'Le décompte',
        text: [
          { table: [
            ['L’équipe du preneur atteint son enchère', 'Elle marque tous les points de ses annonces et de ses levées, même au-delà de l’enchère.'],
            ['L’équipe du preneur n’y arrive pas', 'Elle ne marque rien, et perd le montant de son enchère. On dit qu’elle chute.'],
            ['L’autre équipe', 'Elle marque ses annonces et ses levées. Mais si elle n’a fait aucun point dans les levées, ses annonces sont perdues aussi.'],
          ] },
          'Un score peut descendre sous zéro.',
          { box: 'Un exemple', text: ['Votre équipe a enchéri à 320 et a 220 points d’annonces. Il lui en faut encore 100. Avec 130 points de levées, vous marquez 220 + 130 = 350. Avec 90, vous n’avez que 310 : vous perdez 320 points. L’autre équipe, avec 40 points d’annonces et 160 de levées, marque 200.'] },
          { h: 'Gagner' },
          'La première équipe à <b>1500 points</b> à la fin d’une donne gagne. Si les deux y arrivent dans la même donne, c’est l’équipe du preneur qui gagne, quels que soient les scores.',
        ],
      },
      {
        title: 'À décider avant de donner',
        newPage: true,
        text: [
          'Personne ne joue au pinochle tout à fait comme son voisin. Ces règles sont courantes, mais ne comptent que si tout le monde est d’accord avant :',
          { ul: [
            '<b>L’échange :</b> trois cartes, deux, ou aucune. Sans échange, l’enchère la plus basse descend vers 150.',
            '<b>Tout le monde passe :</b> on redonne, au lieu d’obliger le donneur à prendre.',
            '<b>Un roi ou une dame d’atout en plus :</b> 40 points pour chacun de ceux qui s’ajoutent à une suite.',
            '<b>Pas de gros doubles :</b> deux fois la même combinaison vaut seulement deux fois plus.',
            '<b>Des levées plus libres :</b> on n’est obligé de monter que lorsque l’atout est demandé.',
            '<b>Les points des levées :</b> 10 pour les as et les 10, 5 pour les rois et les dames. Le total reste de 250.',
            '<b>Sauver le neuf :</b> une équipe sans aucun point de levées garde les points de ses neuf d’atout.',
            '<b>Cinq neuf :</b> un joueur qui reçoit cinq neuf peut demander une nouvelle donne.',
            '<b>De petits nombres :</b> on divise tout par 10, et l’on joue en 150 points.',
            '<b>Une erreur dans les levées :</b> fixez son prix. Par exemple, l’équipe fautive chute.',
          ] },
        ],
      },
    ],
  },
}
