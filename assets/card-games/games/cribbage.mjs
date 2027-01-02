// French only: the English book is an official file.
// Checked against: https://www.pagat.com/adders/crib6.html, https://fr.wikipedia.org/wiki/Cribbage,
// the American Cribbage Congress rules (cribbage.org, rulebook_2020.pdf) and the FADOQ's crib rules (Québec, "Jeux en tête", 2017).
// They differ on: who deals the next game (the loser: ACC; alternating: pagat; the winner: fr.wikipedia), missed points (muggins: an option,
// but FADOQ always plays it), and a skunk (a win by 31 or more: ACC and fr.wikipedia; pagat gives it as an option). Penalties: ACC. With four, who cuts for the start card (the left: pagat; the right: FADOQ).
export default {
  game: 'Cribbage',
  cover: ['5h', '5c', 'Js', '5d', '5s'],
  fr: {
    title: 'Le cribbage',
    subtitle: 'Pour deux joueurs, une planche à trous, et des quinze partout.',
    lead: 'Faites des paires, des suites et des quinze, et avancez vos fiches sur la planche. Le crib, lui, est une petite main de plus, que le donneur attend avec gourmandise.',
    players: '2, ou 3, ou 4 en deux équipes',
    cards: '52 cartes, sans joker',
    goal: '121 points, en plusieurs donnes',
    sections: [
      {
        title: 'Pour commencer',
        text: [
          { h: 'Les cartes' },
          'De la plus basse à la plus haute : as, 2, 3, 4, 5, 6, 7, 8, 9, 10, valet, dame, roi. L’as est toujours bas.',
          { table: [['As', '1'], ['2 à 10', 'Leur nombre'], ['Valet, dame, roi', '10']], heads: ['Carte', 'Valeur pour compter'] },
          { h: 'La planche' },
          'La planche de crib a une piste de 120 trous par joueur, plus un trou d’arrivée. Chacun a deux fiches. Pour marquer, prenez la fiche de derrière et plantez-la devant l’autre, d’autant de trous que de points : l’écart entre les deux montre votre dernier gain. Sans planche, un papier et un crayon suffisent.',
          { h: 'La donne' },
          { ol: [
            'Chacun coupe le paquet et montre sa carte. La plus basse donne en premier. Deux cartes de même rang : on recommence.',
            'Le donneur mélange, l’adversaire coupe.',
            'Le donneur distribue 6 cartes à chacun, une par une, face cachée, en commençant par l’adversaire.',
          ] },
          'Ensuite, on donne chacun son tour.',
          { h: 'Le crib' },
          'Chacun écarte <b>2 cartes</b>, face cachée. Ces 4 cartes forment le <b>crib</b>. Il appartient au donneur, mais personne ne le regarde avant le décompte. Il vous reste 4 cartes en main.',
          { h: 'La carte de départ' },
          'L’adversaire du donneur coupe le reste du paquet. Le donneur retourne la carte du dessus de la partie du bas et la pose, face visible, sur le paquet reformé : c’est la carte de départ. Elle ne se joue pas ; elle servira au décompte.',
          'Si c’est un <b>valet</b>, le donneur marque tout de suite 2 points (« deux pour ses talons »).',
        ],
      },
      {
        title: 'Le jeu',
        text: [
          'L’adversaire du donneur commence. À tour de rôle, chacun pose une carte face visible devant soi et annonce le <b>total</b> de toutes les cartes jouées par les deux joueurs. Ce total ne dépasse jamais <b>31</b>.',
          { h: 'Marquer en jouant' },
          'Les points vont à celui qui vient de poser la carte, et se marquent aussitôt.',
          { table: [
            ['Quinze', '2', 'Votre carte amène le total à 15 exactement.'],
            ['Trente et un', '2', 'Votre carte amène le total à 31 exactement.'],
            ['Paire', '2', 'Votre carte est du même rang que la précédente.'],
            ['Brelan', '6', 'La troisième carte du même rang à la suite.'],
            ['Carré', '12', 'La quatrième carte du même rang à la suite.'],
            ['Suite', '1 par carte', 'Les 3 dernières cartes, ou plus, se suivent, dans n’importe quel ordre et de n’importe quelles couleurs.'],
            ['Dernière carte', '1', 'Personne ne peut plus jouer, et le total n’est pas 31.'],
          ], heads: ['', 'Points', ''] },
          'Une paire demande deux cartes du même rang : un 10 et une dame valent tous deux 10, mais ne font pas une paire. Une seule carte peut rapporter plusieurs fois, par exemple un quinze et une paire.',
          { cards: ['4h', '2s', '3c!', '5d!'], caption: '4, 2, 3 : le 3 fait une suite de trois, 3 points. Puis le 5 fait une suite de quatre, 4 points' },
          'Aucune carte étrangère ne doit se glisser dans la suite, la paire, le brelan ou le carré. Après 4, 2, 3, 4, le dernier 4 fait encore une suite de trois (2, 3, 4), pas de quatre.',
          { h: '« Go »' },
          'Si vous ne pouvez pas jouer sans dépasser 31, dites <b>« go »</b>. Si vous pouvez jouer, vous le devez. Après un « go », l’autre continue seul tant qu’il le peut, et marque ce qu’il forme. Quand plus personne ne peut jouer :',
          { ul: [
            'à 31 juste, celui qui a posé la dernière carte marque <b>2 points</b>, et rien de plus ;',
            'sinon, celui qui a posé la dernière carte marque <b>1 point</b>.',
          ] },
          'On repart alors de zéro avec les cartes qui restent. C’est l’adversaire de celui qui a posé la dernière carte qui reprend. Les cartes d’avant ne comptent plus pour les paires ni les suites. Quand l’un n’a plus de cartes, l’autre finit seul. La toute dernière carte rapporte aussi 1 point, ou 2 si elle fait 31.',
          { box: 'Un exemple', text: [
            { table: [
              ['Anne', '7', '7', ''],
              ['Bruno', '8', '15', '2 points : quinze'],
              ['Anne', '6', '21', '3 points : suite 6, 7, 8'],
              ['Bruno', '6', '27', '2 points : paire'],
              ['Anne', '4', '31', '2 points : trente et un'],
            ], heads: ['', 'Carte', 'Total', 'Marque'] },
            'Bruno joue ensuite le premier, à partir de zéro.',
          ] },
        ],
      },
      {
        title: 'Le décompte',
        text: [
          'Chacun reprend ses 4 cartes. La <b>carte de départ</b> compte comme cinquième carte de chaque main et du crib. On compte toujours dans cet ordre, car la partie peut s’arrêter en route :',
          { ol: ['la main de l’adversaire du donneur ;', 'la main du donneur ;', 'le crib, pour le donneur.'] },
          { table: [
            ['Quinze', '2', 'Chaque groupe de cartes, de n’importe quelle taille, dont la somme fait 15.'],
            ['Paire', '2', 'Un brelan contient trois paires : 6. Un carré en contient six : 12.'],
            ['Suite', '1 par carte', 'Trois cartes ou plus qui se suivent, de n’importe quelles couleurs.'],
            ['Couleur', '4 ou 5', 'Les 4 cartes de la main sont de la même couleur : 4. La carte de départ aussi : 5.'],
            ['Valet de la couleur', '1', 'Votre main contient le valet de la même couleur que la carte de départ.'],
          ], heads: ['', 'Points', ''] },
          'Une même carte sert autant de fois que vous voulez, dans des combinaisons différentes. Mais une suite de quatre compte pour 4, et non pour deux suites de trois.',
          { box: 'La couleur dans le crib', text: ['Dans le crib, une couleur ne compte que si les <b>cinq</b> cartes, carte de départ comprise, sont de la même couleur. Elle vaut 5 points. Quatre cartes ne donnent rien.'] },
          { h: 'Compter une main' },
          { cards: ['4c', '5h', '6s', '6d', '|', 'Kh!'], caption: 'Votre main, et un roi comme carte de départ : 14 points' },
          { table: [
            ['Quinze', '4, 5 et un 6, deux fois ; 5 et le roi', '6'],
            ['Suites', '4, 5, 6, deux fois', '6'],
            ['Paire', 'Les deux 6', '2'],
          ], heads: ['', '', 'Points'] },
          { h: 'La main parfaite' },
          { cards: ['5h', '5c', '5d', 'Js', '|', '5s!'], caption: '29 points, le maximum' },
          'Le valet fait quinze avec chacun des quatre 5 : 8 points. Trois 5 font quinze, de quatre façons : 8 points. Le carré de 5 vaut 12, et le valet de la couleur de la carte de départ, 1.',
          'Aucune main ne vaut 19, 25, 26 ni 27 points. « J’ai dix-neuf » veut donc dire : je n’ai rien.',
        ],
      },
      {
        title: 'Gagner, et se tromper',
        text: [
          { h: 'La fin de la partie' },
          'Le premier à <b>121 points ou plus</b> gagne aussitôt, même au milieu du jeu ou du décompte. Ce qui reste à compter ne compte plus. Il n’est pas nécessaire de tomber juste. Le perdant donne en premier à la partie suivante.',
          { h: 'En cas d’erreur' },
          { ul: [
            '<b>Le donneur découvre une carte en donnant :</b> on mélange et on redonne.',
            '<b>Vous marquez trop de points :</b> si l’adversaire le voit avant la suite du jeu, vous reculez au bon trou et il marque la différence. Si vous le voyez le premier, vous corrigez sans pénalité.',
            '<b>Vous marquez trop peu :</b> une fois la fiche lâchée, c’est perdu.',
            '<b>Vous dites « go » alors que vous pouviez jouer :</b> corrigez-vous avant que quelqu’un joue ou marque. Après, l’adversaire marque 2 points pour chaque carte que vous auriez pu jouer.',
          ] },
        ],
      },
      {
        title: 'À trois ou à quatre',
        text: [
          'Les points se comptent de la même façon. On joue et on donne vers la gauche.',
          { ul: [
            '<b>À trois,</b> chacun pour soi. Le donneur donne 5 cartes à chacun et 1 carte au crib. Chacun écarte 1 carte.',
            '<b>À quatre,</b> en deux équipes, partenaires face à face, avec une seule marque par équipe. Le donneur donne 5 cartes à chacun. Chacun écarte 1 carte.',
          ] },
          'Dans les deux cas, chacun garde 4 cartes et le crib en a 4. Le joueur à la gauche du donneur coupe pour la carte de départ, puis joue le premier. Après un « go », les autres continuent, chacun son tour, tant qu’ils le peuvent. Quand plus personne ne peut jouer, le joueur à la gauche de celui qui a posé la dernière carte repart de zéro. Au décompte, on commence à la gauche du donneur et on finit par sa main, puis le crib.',
        ],
      },
      {
        title: 'À décider avant de donner',
        newPage: true,
        text: [
          'Ces règles sont courantes, mais ne comptent que si tout le monde est d’accord avant :',
          { ul: [
            '<b>Muggins :</b> si vous oubliez des points, l’adversaire les annonce et les marque pour lui.',
            '<b>Skunk, ou la moufette :</b> si le perdant n’a pas atteint 91 points, la victoire compte double. S’il n’a pas atteint 61 points, certains comptent triple ou quadruple.',
            '<b>Qui donne ensuite :</b> le gagnant, ou chacun son tour, au lieu du perdant.',
            '<b>Une partie plus courte :</b> en 91 points.',
          ] },
        ],
      },
    ],
  },
}
