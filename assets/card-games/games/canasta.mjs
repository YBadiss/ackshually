// Checked against: https://www.pagat.com/rummy/canasta.html (Classic Canasta, two and three players),
//   https://loisirs.savoir.fr/la-canasta/, https://www.jnv.ch/index.php?cat=passions%2Fjeux%2Fcarte&page=canasta,
//   https://fr.wikipedia.org/wiki/Canasta, https://en.wikipedia.org/wiki/Canasta,
//   https://www.makersofplayingcards.org/wp-content/uploads/2026/01/Canasta.pdf (the 500 for a hidden red three, one-card pile)
// They differ on:
// - canastas needed to go out with four: one (all of the above); two (regles-du-jeu.net). We say one.
// - adding the top discard to a finished canasta: allowed (pagat's main text, jnv), refused (makersofplayingcards). We allow it.
// - a red three found in the discard pile: not replaced (pagat, makersofplayingcards), replaced (jnv). We don't replace it.
// - a finished canasta: may grow (pagat, jnv, savoir), may not (fr.wikipedia). It may.
// - above 5,000: fr.wikipedia asks for a canasta to open; elsewhere the game is over by then. Left out.
// - three players: one against two (pagat, en.wikipedia), each for themselves (jnv). We follow pagat.
// - 50 and 100 point penalties: en.wikipedia, which cites Britannica (not readable by us); 50 also on canasta.net.
export default {
  game: 'Canasta',
  cover: ['Kh', '*', 'Ks', '2d', 'Kd'],
  fr: {
    title: 'La canasta',
    subtitle: 'Sept cartes pareilles, un partenaire, et un tas de défausse que tout le monde surveille.',
    lead: 'Réunissez des cartes de même rang avec votre partenaire. Sept ensemble font une canasta, et sans canasta, personne ne sort. Voici la canasta classique.',
    players: '4 en deux équipes ; aussi à 2 ou 3',
    cards: '108 : deux jeux de 52 et 4 jokers',
    goal: '5 000 points, en plusieurs donnes',
    sections: [
      {
        title: 'Pour commencer',
        text: [
          { h: 'Les cartes' },
          'Mélangez ensemble deux jeux de 52 cartes et quatre jokers. Les couleurs ne comptent que pour les 3, rouges ou noirs. Il n’y a pas de suites.',
          { table: [
            ['Joker', '50', 'Passe-partout'],
            ['2', '20', 'Passe-partout'],
            ['As', '20', 'Carte ordinaire'],
            ['Roi, dame, valet, 10, 9, 8', '10', 'Cartes ordinaires'],
            ['7, 6, 5, 4', '5', 'Cartes ordinaires'],
            ['3 noir', '5', 'Carte d’arrêt'],
            ['3 rouge', 'Prime', '100 points à part, jamais dans une combinaison'],
          ], heads: ['Carte', 'Points', 'Rôle'] },
          'Un <b>passe-partout</b>, joker ou 2, remplace n’importe quelle carte ordinaire dans une combinaison.',
          { h: 'La donne' },
          { ol: [
            'Les partenaires s’assoient face à face. Le premier donneur est tiré au sort ; ensuite, la donne passe au joueur de gauche.',
            'Le donneur mélange et le joueur à sa droite coupe. Chacun reçoit <b>11 cartes</b>, une par une, face cachée.',
            'Le reste forme le talon. Sa première carte, retournée à côté, commence la défausse.',
            'Si cette carte est un joker, un 2 ou un 3 rouge, posez-la en travers et retournez-en une autre par-dessus, jusqu’à une carte ordinaire ou un 3 noir. La défausse est alors gelée (voir plus loin).',
            'Un joueur qui a reçu un 3 rouge le pose devant lui, face visible, et le remplace par une carte du talon.',
          ] },
          'Le joueur à la gauche du donneur commence. On joue dans le sens des aiguilles d’une montre.',
        ],
      },
      {
        title: 'Les combinaisons',
        text: [
          'Une combinaison, c’est <b>au moins trois cartes de même rang</b>, de 4 à as, étalées face visible.',
          { ul: [
            'Il y faut au moins <b>deux cartes ordinaires</b>.',
            'Il y a au plus <b>trois passe-partout</b>.',
            'Elle appartient à l’équipe : vous et votre partenaire pouvez l’allonger, jamais les adversaires.',
            'Une équipe n’a qu’une combinaison par rang. Les deux équipes peuvent avoir chacune la leur dans le même rang.',
            'Une carte étalée ne revient pas en main et ne change pas de combinaison.',
          ] },
          { cards: ['8s', '8d', '2c', '|', '8s', '2d', '2c'], caption: 'À gauche, permis ; à droite, interdit : une seule carte ordinaire' },
          { h: 'La canasta' },
          'Une combinaison de <b>sept cartes ou plus</b> est une canasta. Une canasta de sept cartes contient donc au moins quatre cartes ordinaires.',
          { table: [
            ['Canasta pure', '500', 'Aucun passe-partout. Mettez une carte rouge dessus.'],
            ['Canasta mixte', '300', 'De un à trois passe-partout. Mettez une carte noire dessus.'],
          ], heads: ['', 'Prime', ''] },
          { cards: ['6h', '6s', '6c', '6d', '6h', '2s', '*'], caption: 'Une canasta mixte' },
          'On peut encore l’allonger, sans dépasser trois passe-partout. La prime ne change pas. Mais un passe-partout ajouté à une canasta pure la rend mixte.',
        ],
      },
      {
        title: 'Votre tour',
        text: [
          { ol: [
            '<b>Prenez</b> la première carte du talon, ou toute la défausse si vous y avez droit.',
            '<b>Étalez</b> des combinaisons ou allongez celles de votre équipe, si vous voulez.',
            '<b>Défaussez</b> une carte, face visible, sur la défausse.',
          ] },
          { h: 'L’ouverture' },
          'La première fois que votre équipe étale des cartes dans une donne, leur valeur doit atteindre un minimum. Il dépend du total de votre équipe au début de la donne :',
          { table: [
            ['Moins de 0', '15'],
            ['De 0 à 1 495', '50'],
            ['De 1 500 à 2 995', '90'],
            ['3 000 ou plus', '120'],
          ], heads: ['Total de l’équipe', 'Minimum pour ouvrir'] },
          'Un seul joueur doit l’atteindre, en un seul tour, avec autant de combinaisons qu’il veut. Seule la valeur des cartes compte : ni les primes de canasta, ni les 3 rouges. Ensuite, son partenaire et lui étalent librement jusqu’à la fin de la donne.',
          { cards: ['Ah', 'As', 'Ac', '|', '9d', '9s', '2h'], caption: '60 + 40 = 100 : assez pour ouvrir à 50 ou à 90, pas à 120' },
          { h: 'Prendre la défausse' },
          'Vous devez utiliser tout de suite la carte du dessus, et montrer comment <b>avant</b> de ramasser le reste. Si la défausse n’est pas gelée, trois façons sont permises :',
          { ul: [
            'avec <b>deux cartes ordinaires du même rang</b>, prises dans votre main ;',
            'avec <b>une carte ordinaire du même rang et un passe-partout</b>, pris dans votre main ;',
            'en l’ajoutant à <b>une combinaison ou une canasta de votre équipe</b>.',
          ] },
          'Ensuite, prenez tout le tas en main. Vous pouvez alors étaler d’autres cartes, puis vous défaussez. On ne fouille jamais dans la défausse : seule la carte du dessus se voit.',
          'On ne prend jamais la défausse quand la carte du dessus est un joker, un 2 ou un 3 noir. Et si vous n’avez plus qu’une carte en main, vous ne pouvez pas prendre une défausse d’une seule carte.',
          { box: 'La défausse gelée', text: [
            'Elle est gelée <b>pour tout le monde</b> si elle contient un joker, un 2 ou un 3 rouge, posé en travers pour qu’on le voie. Elle est gelée <b>pour votre équipe</b> tant que vous n’avez pas ouvert.',
            'On ne la prend alors que d’une façon : avec <b>deux cartes ordinaires de votre main</b>, du même rang que celle du dessus. Un passe-partout ne remplace aucune des deux, et une combinaison déjà étalée ne suffit pas.',
            'Une fois le tas ramassé, le suivant repart à zéro : il n’est plus gelé, sauf pour une équipe qui n’a pas ouvert.',
          ] },
          { cards: ['10h!', '|', '10s', '10c', '|', 'As', 'Ad', '2c'], caption: 'Ouvrir avec la défausse : le 10 du dessus, puis cinq cartes de la main' },
          'Dans cet exemple, les trois 10 font 30 et les as avec le 2 font 60. Cela donne 90. La carte du dessus compte pour l’ouverture ; les autres cartes de la défausse, jamais.',
        ],
      },
      {
        title: 'Les 3',
        text: [
          { h: 'Les 3 rouges' },
          'Dès que vous piochez un 3 rouge, posez-le devant vous, face visible, et prenez une autre carte au talon. Il ne compte pas pour l’ouverture, et ce n’est pas une combinaison.',
          'Un 3 rouge retourné au début de la donne reste dans la défausse. Celui qui la ramasse le pose devant lui, sans piocher pour le remplacer.',
          { h: 'Les 3 noirs' },
          'Un 3 noir défaussé empêche <b>le joueur suivant</b> de prendre la défausse. Il ne la gèle pas : dès qu’une autre carte le recouvre, son effet est fini.',
          'On n’étale pas de 3 noirs, sauf au moment de sortir : on peut alors en poser trois ou quatre ensemble, sans passe-partout.',
        ],
      },
      {
        title: 'La fin de la donne',
        text: [
          { h: 'Sortir' },
          'Vous sortez en vous débarrassant de votre dernière carte : vous étalez tout, ou tout sauf une carte que vous défaussez. Votre équipe doit avoir <b>au moins une canasta</b>, qui peut être terminée dans ce même tour. La donne s’arrête aussitôt.',
          'Sans canasta, il doit vous rester au moins une carte en main après la défausse. Vous n’avez donc pas le droit d’étaler toutes vos cartes sauf une.',
          { box: '« Je peux sortir ? »', text: ['Vous pouvez le demander à votre partenaire, juste après avoir pris une carte ou la défausse, et avant d’étaler autre chose. La réponse, oui ou non, vous engage : oui, vous devez sortir ; non, vous ne sortez pas à ce tour. Rien ne vous oblige à demander.'] },
          { h: 'La sortie surprise' },
          'Vous n’avez encore rien étalé, et vous posez toute votre main en un seul tour, avec au moins une canasta complète, sans rien ajouter aux combinaisons de votre partenaire. La sortie vaut alors 200 points au lieu de 100. Les 3 rouges déjà posés ne l’empêchent pas.',
          'Si vous avez pris une carte au talon, aucun minimum d’ouverture n’est demandé. Si vous avez pris la défausse et que votre équipe n’a pas ouvert, il faut l’atteindre.',
          { h: 'Le talon est vide' },
          'On continue tant que chacun prend la défausse laissée par le joueur précédent. Si elle n’est pas gelée et que la carte du dessus va dans une combinaison de votre équipe, vous devez la prendre. La donne s’arrête dès qu’un joueur ne peut pas, ou ne veut pas, prendre la défausse. Personne ne touche alors la prime de sortie.',
          'Si la toute dernière carte du talon est un 3 rouge, celui qui la pioche le pose, et la donne s’arrête là : il n’étale rien et ne défausse pas.',
        ],
      },
      {
        title: 'Le décompte',
        text: [
          'Chaque équipe additionne ses primes et la valeur de toutes ses cartes étalées, canastas comprises. Elle retire ensuite la valeur des cartes qui restent dans les mains des deux partenaires.',
          { table: [
            ['Sortie', '100'],
            ['Sortie surprise', '200'],
            ['Chaque canasta pure', '500'],
            ['Chaque canasta mixte', '300'],
            ['Chaque 3 rouge', '100'],
            ['Les quatre 3 rouges', '800 en tout'],
          ], heads: ['Primes', 'Points'] },
          'Si l’équipe n’a <b>rien étalé</b> de la donne, ses 3 rouges se retirent au lieu de s’ajouter : 100 points chacun, 800 pour les quatre. Un total peut être négatif.',
          { box: 'Un exemple', text: [
            'Votre équipe sort. Elle a deux 3 rouges, sept dames, une canasta mixte de cinq 6 et deux 2, et trois as. Votre partenaire garde un roi et un 5.',
            { table: [
              ['Primes', '100 (sortie) + 200 (3 rouges) + 500 + 300', '1 100'],
              ['Cartes étalées', '70 (dames) + 65 (6 et 2) + 60 (as)', '195'],
              ['Cartes en main', '10 (roi) + 5', '− 15'],
              ['Total', '', '1 280'],
            ] },
          ] },
          { h: 'Gagner' },
          'La partie s’arrête à la fin de la donne où une équipe atteint <b>5 000 points</b>. Si les deux y arrivent, le total le plus élevé gagne.',
          { h: 'Les erreurs' },
          { ul: [
            '<b>Un 3 rouge resté en main</b> à la fin de la donne : 500 points de moins.',
            '<b>Votre partenaire a dit oui, et vous ne pouvez pas sortir :</b> 100 points de moins.',
            '<b>Vous prenez la défausse sans pouvoir utiliser la carte du dessus :</b> vous la reposez, et c’est 50 points de moins.',
          ] },
        ],
      },
      {
        title: 'À deux ou à trois',
        text: [
          'Tout le reste est comme à quatre.',
          { table: [
            ['Cartes distribuées', '15 chacun', '13 chacun'],
            ['Au talon, on prend', '2 cartes', '2 cartes'],
            ['On défausse', '1 carte', '1 carte'],
            ['Canastas pour sortir', '2', '1'],
            ['La partie', '5 000 points', '7 500 points'],
          ], heads: ['', 'À deux', 'À trois'] },
          { h: 'À deux' },
          'S’il ne reste qu’une carte au talon, la prendre compte comme une pioche complète : vous jouez votre tour normalement. C’est pareil si l’une des deux dernières cartes est un 3 rouge : il n’est pas remplacé. Mais si vous ne piochez que des 3 rouges, la donne s’arrête aussitôt.',
          { h: 'À trois' },
          'Chacun a son propre total. Dans chaque donne, <b>le premier qui prend la défausse joue seul</b>, et les deux autres deviennent partenaires contre lui jusqu’à la fin de la donne.',
          { ul: [
            'Les deux partenaires mettent leurs combinaisons en commun. Chacun ajoute à son total les points de l’équipe, mais garde pour lui ses propres 3 rouges.',
            'Si leurs minimums d’ouverture sont différents, celui qui ouvre doit atteindre le sien.',
            'Si quelqu’un sort avant que la défausse ait été prise, c’est lui le joueur seul.',
            'Si le talon s’épuise sans que personne l’ait prise, chacun compte ses propres points.',
          ] },
        ],
      },
      {
        title: 'À décider avant de donner',
        text: [
          'La canasta a beaucoup de variantes. Celles-ci sont courantes, mais ne comptent que si tout le monde est d’accord avant :',
          { ul: [
            '<b>Deux canastas pour sortir,</b> même à quatre.',
            '<b>Défausse plus difficile :</b> on ne la prend pas avec une carte ordinaire et un passe-partout, ou pas pour allonger une canasta terminée.',
            '<b>Défausse toujours gelée :</b> il faut toujours deux cartes ordinaires de sa main.',
            '<b>Canasta de passe-partout :</b> sept jokers et 2 font une canasta, souvent à 2 000 points.',
            '<b>3 rouges plus sévères :</b> ils comptent en négatif tant que l’équipe n’a pas de canasta.',
            '<b>Chacun pour soi à trois,</b> sans partenaires.',
            '<b>Ouverture ratée :</b> décidez si l’on reprend simplement ses cartes, ou si le minimum monte de 10 points pour cette équipe.',
            '<b>Égalité au-dessus de 5 000 :</b> une donne de plus est le plus simple.',
          ] },
        ],
      },
    ],
  },
}
