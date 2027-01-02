// Checked against: https://fr.wikipedia.org/wiki/Trut, https://gamerules.com/rules/trut/, https://www.regles-du-jeu.net/regles-du-jeu-du-trut/,
//   jeuxdecartes.net (https://web.archive.org/web/20250114054913/https://www.jeuxdecartes.net/jeux-cartes/trut/),
//   and for Gâtine the Confrérie des joueurs de trut, after Guy Fourré (https://web.archive.org/web/20050205122809/http://www.trut.org/Vie/Vie5.htm)
// The main text is the version most of them give (7 highest, 7 longs, the fortial). Gâtine, in Deux-Sèvres, has its own section.
// They differ on:
// - who leads after a spoiled trick: the one who made the tie (fr.wikipedia, jeuxdecartes.net, gamerules); the first of the two equal
//   cards (regles-du-jeu.net, Fourré). Main text: the former; Gâtine: the latter.
// - the next dealer: the next player to the left (fr.wikipedia, gamerules); a trick's winner (regles-du-jeu.net, unclear). The left.
// - at the fortial: opponents don't look at their cards until the team has spoken (jeuxdecartes.net, regles-du-jeu.net, fr.wikipedia).
// - Gâtine: 5 truts (Fourré, regles-du-jeu.net) or 7 (fr.wikipedia); the 10 after the jack (Fourré) or after the ace (fr.wikipedia);
//   a trut wipes both teams' points (Fourré) or only the winner's (fr.wikipedia). We follow Fourré.
// - editionsdelatour.com and jeuxdecartes.ca give other games under this name (sur-trut, 12 points). Not used.
// Ours, from no source: with three or more equal cards, the one who leads next is the first to have equalled the other team's card.
export default {
  game: 'Trut',
  cover: ['As', '8h', '7d', '7s', '8c'],
  en: {
    title: 'Trut',
    subtitle: 'Three cards in your hand, one fist on the table, and not always the cards to back it up.',
    lead: 'A bluffing game from western France: Poitou, Anjou, the Sarthe. Win two tricks out of three, or bang on the table and make the others believe you will. In the Gâtine, in Deux-Sèvres, the count is different: see its own section.',
    players: '2, or 4 in two teams',
    cards: '32 cards, 7 to ace, and counters',
    goal: '7 longs, over many short deals',
    sections: [
      {
        title: 'Setting Up',
        text: [
          { h: 'The cards' },
          'Take a 32-card deck: 7, 8, 9, 10, jack, queen, king and ace in each suit. <b>Suits don’t matter.</b> The 7 is the strongest card and the 9 the weakest. Two cards of the same rank are equal.',
          { cards: ['7s', '8h', 'Ac', 'Kd', 'Qs', 'Jh', '10c', '9d'], caption: 'From strongest to weakest' },
                    { h: 'The counters' },
          'You score with two kinds of counters: <b>smalls</b> (petits) and <b>longs</b> (also called truts). Coins and matches will do. A long is worth three smalls, and only longs win the game.',
          { h: 'The deal' },
          { ol: [
            'With four players, partners sit opposite each other. Everyone draws a card, and the strongest deals first.',
            'The dealer shuffles and the player on their right cuts.',
            'Each player gets <b>3 cards</b>, one at a time, starting on the dealer’s left. The rest of the deck is put aside.',
            'After each deal, the player on the dealer’s left becomes the dealer. Play goes the same way.',
          ] },
        ],
      },
      {
        title: 'Playing',
        text: [
          'Don’t show your cards to anyone, not even your partner. The player on the dealer’s left starts. Each player in turn plays <b>any card they like</b>, face up: you never have to follow suit or play higher. The strongest card wins the trick for its team, and its player leads to the next one.',
          { cards: ['8c', '7d!', 'As', '9h'], caption: 'The 7 wins the trick' },
          { h: 'Spoiled tricks' },
          'If the strongest cards are equal and come from <b>both teams</b>, the trick is <b>spoiled</b> (pourri), and nobody wins it for now. The player who spoiled it, by matching the other team’s card, leads to the next one: “qui pourrit dépourrit”, who spoils, unspoils.',
          { cards: ['9h', 'Kd!', 'Ks!', '10c'], caption: 'Two kings from two teams: spoiled. The king of spades came second, so its player leads' },
          { h: 'Who wins the deal' },
          'The team that wins <b>two of the three tricks</b> wins the deal. Stop as soon as the winner is known. With spoiled tricks:',
          { table: [
            ['First trick spoiled', 'The team that wins the second trick'],
            ['First two tricks spoiled', 'The team that wins the third trick'],
            ['Second trick spoiled', 'The team that won the first trick'],
            ['One trick each, third spoiled', 'The team that won the first trick'],
            ['All three spoiled', 'Nobody: no counters, next deal'],
          ], heads: ['What happened', 'Who wins the deal'] },
        ],
      },
      {
        title: 'Trut!',
        text: [
          'At any moment in the deal, as long as you still have a card in your hand, you may <b>trut</b>: say “je trute”, or bang your fist on the table. It means: I say we win this deal. It may be a bluff.',
          'The opponents answer in turn, starting with the one who comes first after the dealer. Each one chooses:',
          { ul: [
            '<b>Go and see</b> (aller voir): the deal is played to the end, for a long.',
            '<b>Lie down</b> (se coucher): they give up.',
          ] },
          'One opponent who goes and sees is enough for the team. If both lie down, the deal is over and the remaining cards are put away without being shown.',
          { table: [
            ['Nobody truts', 'The team that wins the deal', '1 small'],
            ['A trut, and the others lie down', 'The team that trutted', '1 small'],
            ['A trut, and the others go and see', 'The team that wins the deal', '1 long'],
          ], heads: ['What happened', 'Who scores', 'What'] },
          { box: 'Longs wipe out smalls', text: [
            '<b>Three smalls</b> are changed at once for a long.',
            'Each time a team gets a long, whether by a trut or by changing three smalls, <b>the other team loses all its smalls</b>. The team that gets the long by a trut keeps its own.',
          ] },
          'An example: your team has 4 longs and 2 smalls, the others 3 longs and 1 small. You trut, they go and see, and they win the deal. They now have 4 longs and 1 small. You still have 4 longs, but no smalls.',
        ],
      },
      {
        title: 'Winning and the Fortial',
        text: [
          'The first team to have <b>7 longs</b> wins the game.',
          { h: 'The fortial' },
          'A team with <b>6 longs and 2 smalls</b> needs only one more small. It is “at the fortial”, and as long as it is, each deal goes like this:',
          { ol: [
            'The cards are dealt. Only the first player of that team after the dealer looks at their cards. They trut, or they don’t.',
            'If they don’t, their partner looks at their own cards and decides in turn.',
            'The other team doesn’t look at its cards until this is settled.',
          ] },
          'Then:',
          { ul: [
            '<b>One of them truts:</b> the other team has to go and see, because lying down would lose the game. The deal is played for a long. If the team at the fortial wins it, it wins the game. If it loses, it also loses its 2 smalls.',
            '<b>Neither of them truts:</b> the deal isn’t played, and the other team takes 1 small.',
          ] },
          'If <b>both teams</b> are at the fortial, the deal is simply played, and whoever wins it wins the game.',
          { h: 'With two players' },
          'Everything is the same. The player who didn’t deal starts. At the fortial, you alone look at your cards and decide.',
        ],
      },
      {
        title: 'The Gâtine Way',
        text: [
          'In the Gâtine, around Parthenay in Deux-Sèvres, the tricks and the trut are the same, but these rules replace the ones above. Here a long is called a trut, and a small a point.',
          { ul: [
            '<b>The 8 beats the 7.</b> The order is 8, 7, ace, king, queen, jack, 10, 9.',
            'After a spoiled trick, the player who put down <b>the first</b> of the equal cards leads.',
            'The game is won with <b>5 truts</b>.',
            'Points are <b>never changed</b> for a trut. When a trut is won, both teams lose all their points.',
            'There is no fortial.',
          ] },
          { h: 'The forced trut' },
          'When one team has 2 points and the other has fewer, the other team <b>must trut</b>, whatever its cards. The team with 2 points goes and sees, or lies down and lets the others score 1 point.',
          { h: 'The song' },
          'When both teams have 2 points, you may <b>sing</b> (chanter), which means asking for more cards. The dealer asks each player in turn, starting on the left: “Do you sing?” One no is enough, and the deal is played as it is.',
          'If everyone sings, the first player says how many cards everyone gets: 1, 2 or 3. The dealer may then ask again, and more cards are dealt as long as all the players agree. When someone stops, each player keeps their best three cards and throws the others away, face down.',
          'In both cases, this deal is played for a trut.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        text: [
          'Trut changes from one village to the next. These are common, but they only count if everyone agrees first:',
          { ul: [
            '<b>Which count:</b> 7 longs with the fortial, or the Gâtine way.',
            '<b>Who leads after a spoiled trick:</b> the player who made the tie, or the one who played the first of the equal cards.',
            '<b>Brelan:</b> with three cards of the same rank, you trut by saying “brelan”. With two, you may say “two alike and one false”. If the others lie down, they may ask to see the equal cards.',
            '<b>In the Gâtine, other counts:</b> some play to 7 truts, or rank the 10 just below the ace. Some let the team that loses a trut keep its points.',
            '<b>Talk and signs:</b> decide whether partners may speak or signal to each other.',
          ] },
        ],
      },
    ],
  },
  fr: {
    title: 'Le trut',
    subtitle: 'Trois cartes en main, un poing sur la table, et pas toujours le jeu qui va avec.',
    lead: 'Un jeu de bluff de l’ouest de la France : Poitou, Anjou, Sarthe. Gagnez deux plis sur trois, ou tapez sur la table et faites croire que vous allez le faire. La Gâtine, dans les Deux-Sèvres, compte autrement : elle a sa propre partie.',
    players: '2, ou 4 en deux équipes',
    cards: '32 cartes, du 7 à l’as, et des jetons',
    goal: '7 longs, en beaucoup de courtes donnes',
    sections: [
      {
        title: 'Pour commencer',
        text: [
          { h: 'Les cartes' },
          'Prenez un jeu de 32 cartes : 7, 8, 9, 10, valet, dame, roi et as dans chaque couleur. <b>Les couleurs ne comptent pas.</b> Le 7 est la carte la plus forte, le 9 la plus faible. Deux cartes de même rang sont égales.',
          { cards: ['7s', '8h', 'Ac', 'Kd', 'Qs', 'Jh', '10c', '9d'], caption: 'De la plus forte à la plus faible' },
                    { h: 'Les jetons' },
          'On marque avec deux sortes de jetons : les <b>petits</b> et les <b>longs</b> (qu’on appelle aussi des truts). Des pièces et des allumettes font l’affaire. Un long vaut trois petits, et seuls les longs font gagner la partie.',
          { h: 'La donne' },
          { ol: [
            'À quatre, les partenaires s’assoient face à face. Chacun tire une carte, et la plus forte donne en premier.',
            'Le donneur mélange et le joueur à sa droite coupe.',
            'Chacun reçoit <b>3 cartes</b>, une par une, en commençant à la gauche du donneur. Le reste du paquet est mis de côté.',
            'Après chaque donne, le joueur à la gauche du donneur devient donneur. On joue dans le même sens.',
          ] },
        ],
      },
      {
        title: 'Le jeu',
        text: [
          'Ne montrez vos cartes à personne, même pas à votre partenaire. Le joueur à la gauche du donneur commence. Chacun à son tour joue <b>la carte qu’il veut</b>, face visible : on n’est jamais obligé de fournir la couleur ni de monter. La carte la plus forte gagne le pli pour son équipe, et son joueur entame le suivant.',
          { cards: ['8c', '7d!', 'As', '9h'], caption: 'Le 7 gagne le pli' },
          { h: 'Les plis pourris' },
          'Si les cartes les plus fortes sont égales et viennent <b>des deux équipes</b>, le pli est <b>pourri</b>, et personne ne le gagne pour l’instant. Celui qui l’a pourri, en égalant la carte de l’autre équipe, entame le suivant : « qui pourrit dépourrit ».',
          { cards: ['9h', 'Kd!', 'Ks!', '10c'], caption: 'Deux rois, un par équipe : pourri. Le roi de pique est venu en second, il entame' },
          { h: 'Qui gagne la donne' },
          'L’équipe qui gagne <b>deux plis sur trois</b> gagne la donne. On s’arrête dès que le gagnant est connu. Avec des plis pourris :',
          { table: [
            ['Premier pli pourri', 'L’équipe qui gagne le deuxième pli'],
            ['Deux premiers plis pourris', 'L’équipe qui gagne le troisième pli'],
            ['Deuxième pli pourri', 'L’équipe qui a gagné le premier pli'],
            ['Un pli chacun, troisième pourri', 'L’équipe qui a gagné le premier pli'],
            ['Trois plis pourris', 'Personne : aucun jeton, donne suivante'],
          ], heads: ['Ce qui s’est passé', 'Qui gagne la donne'] },
        ],
      },
      {
        title: 'Trut !',
        text: [
          'À tout moment de la donne, tant qu’il vous reste une carte en main, vous pouvez <b>truter</b> : dites « je trute », ou tapez du poing sur la table. Cela veut dire : cette donne est pour nous. C’est peut-être du bluff.',
          'Les adversaires répondent à tour de rôle, en commençant par le premier après le donneur. Chacun choisit :',
          { ul: [
            '<b>Aller voir :</b> la donne se joue jusqu’au bout, pour un long.',
            '<b>Se coucher :</b> il renonce.',
          ] },
          'Un seul adversaire qui va voir suffit pour son équipe. Si les deux se couchent, la donne est finie et les cartes qui restent sont rangées sans être montrées.',
          { table: [
            ['Personne ne trute', 'L’équipe qui gagne la donne', '1 petit'],
            ['Un trut, et les autres se couchent', 'L’équipe qui a truté', '1 petit'],
            ['Un trut, et les autres vont voir', 'L’équipe qui gagne la donne', '1 long'],
          ], heads: ['Ce qui s’est passé', 'Qui marque', 'Quoi'] },
          { box: 'Les longs effacent les petits', text: [
            '<b>Trois petits</b> s’échangent aussitôt contre un long.',
            'Chaque fois qu’une équipe obtient un long, par un trut ou en échangeant trois petits, <b>l’autre équipe perd tous ses petits</b>. L’équipe qui gagne un long par un trut garde les siens.',
          ] },
          'Un exemple : votre équipe a 4 longs et 2 petits, les autres 3 longs et 1 petit. Vous trutez, ils vont voir, et ils gagnent la donne. Ils ont maintenant 4 longs et 1 petit. Vous avez toujours 4 longs, mais plus de petits.',
        ],
      },
      {
        title: 'La victoire et le fortial',
        text: [
          'La première équipe qui a <b>7 longs</b> gagne la partie.',
          { h: 'Le fortial' },
          'Une équipe qui a <b>6 longs et 2 petits</b> n’a plus besoin que d’un petit. Elle est « au fortial », et tant qu’elle y est, chaque donne se passe ainsi :',
          { ol: [
            'On distribue. Seul le premier joueur de cette équipe après le donneur regarde ses cartes. Il trute, ou non.',
            'S’il ne trute pas, son partenaire regarde les siennes et décide à son tour.',
            'L’autre équipe ne regarde pas ses cartes avant que ce soit décidé.',
          ] },
          'Ensuite :',
          { ul: [
            '<b>L’un des deux trute :</b> l’autre équipe est obligée d’aller voir, car se coucher lui ferait perdre la partie. La donne se joue pour un long. Si l’équipe au fortial la gagne, elle gagne la partie. Si elle la perd, elle perd aussi ses 2 petits.',
            '<b>Aucun des deux ne trute :</b> la donne n’est pas jouée, et l’autre équipe prend 1 petit.',
          ] },
          'Si <b>les deux équipes</b> sont au fortial, on joue simplement la donne, et qui la gagne remporte la partie.',
          { h: 'À deux joueurs' },
          'Tout est pareil. Celui qui n’a pas donné commence. Au fortial, vous êtes seul à regarder vos cartes et à décider.',
        ],
      },
      {
        title: 'À la mode de Gâtine',
        text: [
          'En Gâtine, autour de Parthenay, dans les Deux-Sèvres, on joue et on trute pareil, mais ces règles remplacent les précédentes. Un long s’y appelle un trut, et un petit un point.',
          { ul: [
            '<b>Le 8 bat le 7.</b> L’ordre : 8, 7, as, roi, dame, valet, 10, 9.',
            'Après un pli pourri, c’est le joueur qui a posé <b>la première</b> des cartes égales qui entame.',
            'La partie se gagne en <b>5 truts</b>.',
            'Les points ne s’échangent <b>jamais</b> contre un trut. Quand un trut est gagné, les deux équipes perdent tous leurs points.',
            'Il n’y a pas de fortial.',
          ] },
          { h: 'Le trut d’office' },
          'Quand une équipe a 2 points et que l’autre en a moins, l’autre équipe est <b>obligée de truter</b>, quel que soit son jeu. L’équipe qui a 2 points va voir, ou se couche et laisse les autres marquer 1 point.',
          { h: 'La chanson' },
          'Quand les deux équipes ont 2 points, on peut <b>chanter</b>, c’est-à-dire demander d’autres cartes. Le donneur interroge chaque joueur à son tour, en commençant à sa gauche : « Est-ce que tu chantes ? » Un seul non suffit, et la donne se joue telle quelle.',
          'Si tout le monde chante, le premier joueur dit combien de cartes chacun reçoit : 1, 2 ou 3. Le donneur peut alors redemander, et on redonne des cartes tant que tous les joueurs sont d’accord. Quand quelqu’un arrête, chacun garde ses trois meilleures cartes et jette les autres, face cachée.',
          'Dans les deux cas, cette donne se joue pour un trut.',
        ],
      },
      {
        title: 'À décider avant de donner',
        text: [
          'Le trut change d’un village à l’autre. Ces règles sont courantes, mais ne comptent que si tout le monde est d’accord avant :',
          { ul: [
            '<b>Quel décompte :</b> 7 longs avec le fortial, ou à la mode de Gâtine.',
            '<b>Qui entame après un pli pourri :</b> celui qui a fait l’égalité, ou celui qui a posé la première des cartes égales.',
            '<b>Le brelan :</b> avec trois cartes de même rang, on trute en disant « brelan ». Avec deux, on peut dire « deux pareilles et une fausse ». Si les autres se couchent, ils peuvent demander à voir les cartes égales.',
            '<b>En Gâtine, d’autres décomptes :</b> certains jouent en 7 truts, ou placent le 10 juste sous l’as. Certains laissent ses points à l’équipe qui perd un trut.',
            '<b>La parole et les signes :</b> décidez si les partenaires ont le droit de se parler ou de se faire des signes.',
          ] },
        ],
      },
    ],
  },
}
