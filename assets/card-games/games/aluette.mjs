// Checked against: https://www.pagat.com/put/aluette.html, https://fr.wikipedia.org/wiki/Aluette,
//   Bienvenue en Vendée (https://web.archive.org/web/20080207091256/http://www.bienvenue-vendee.com/savoir/luette.cfm),
//   the rules of jeux-de-cartes.com as given on https://entrepornicetnoirmoutier.fr (Bouin), https://jeuxdecartes.ca, https://mitaw.over-blog.com
// They differ on:
// - the length: first to 5 points (all the French sources), five deals (pagat). We say 5 points.
// - who "sings": the two players after the dealer (fr.wikipedia, Vendée, Bouin), the next player and the dealer (pagat). We follow the first.
// - who leads after a spoiled trick: the same leader (pagat, fr.wikipedia, Bouin); jeuxdecartes.ca alone says the first of the tied cards.
// - mordienne: 2 points, said aloud or not (pagat, fr.wikipedia); only if announced, in a game to 10 (Vendée, Rebour). Ours needs no announcement.
// - jeuxdecartes.ca alone counts tricks by team. Everyone else counts them by player.
// - the answer to a surrender (play on for mordienne) is only in pagat.
// - first dealer: Madame (pagat), the highest card (Vendée).
export default {
  game: 'Aluette',
  cover: ['9o', '2u', '3o', '3u', '2o'],
  en: {
    title: 'Aluette',
    subtitle: 'The Cow Game: winking at your partner isn’t cheating, it’s the rules.',
    lead: 'A game from France’s Atlantic coast, above all the Vendée, where it is also called la Vache, the Cow. Win more tricks than anyone else, and tell your partner what you hold by pulling faces.',
    players: '4 in two teams',
    cards: '48 Aluette (Spanish) cards',
    goal: '5 points, over several deals',
    sections: [
      {
        title: 'Setting Up',
        text: [
          { h: 'The cards' },
          'An Aluette deck has four suits, coins, cups, swords and clubs, with twelve cards each: ace, 2 to 9, jack, horsewoman and king. There is no 10. <b>Suits don’t matter</b>, except for eight special cards, and there are no trumps.',
          'No Aluette deck? Take a standard deck without the 10s and jokers. Diamonds are the coins, hearts the cups, spades the swords, clubs stay clubs, and the queen stands in for the horsewoman.',
          { h: 'The eight special cards' },
          'The four strongest are the <b>luettes</b>, the next four the <b>doubles</b>. From strongest to weakest:',
          { cards: ['3o', '3u', '2o', '2u', '|', '9u', '9o', '2b', '2w'], caption: 'Left, the four luettes; right, the four doubles' },
          { table: [
            ['1', 'Monsieur (Mister)', '3 of coins'],
            ['2', 'Madame (Madam)', '3 of cups'],
            ['3', 'Le borgne (the one-eyed man)', '2 of coins'],
            ['4', 'La vache (the cow)', '2 of cups'],
            ['5', 'Grand-neuf (big nine)', '9 of cups'],
            ['6', 'Petit-neuf (little nine)', '9 of coins'],
            ['7', 'Deux de chêne (two of oak)', '2 of clubs'],
            ['8', 'Deux d’écrit (two of writing)', '2 of swords'],
          ], heads: ['', 'Name', 'Card'] },
          { h: 'All the others' },
          'Then come, from strongest to weakest: <b>aces, kings, horsewomen, jacks</b>, the two other 9s, 8s, 7s, 6s, 5s, 4s, and the two other 3s. Cards of the same rank are equal: no ace beats another ace.',
        ],
      },
      {
        title: 'Teams and Deal',
        text: [
          'For the first deal, turn cards up one at a time in front of each player until the four luettes have appeared. A player who gets one receives no more cards. <b>Monsieur and Madame play together</b> against the borgne and the cow. Partners sit opposite each other, and Madame deals first.',
          { ol: [
            'The dealer shuffles and the player on their right cuts.',
            'Each player gets <b>9 cards</b>, three at a time. The 12 cards left over are put aside, face down.',
            'After each deal, the player on the dealer’s left becomes the dealer. Play goes clockwise too.',
          ] },
          { h: 'Singing' },
          'Before play, someone may offer to <b>sing</b> (chanter). If all four players agree, the 12 cards left over are shared between the two players after the dealer: the one on the dealer’s left and the dealer’s partner, 6 each. Each of them then puts 6 cards of their choice aside, face down, and is back to 9. If one player refuses, nobody sings and the 12 cards stay hidden.',
        ],
      },
      {
        title: 'Playing',
        text: [
          'The player on the dealer’s left starts. Each player in turn plays <b>any card they like</b>: you never have to follow suit or play higher. The strongest card wins the trick. Its player keeps the trick in front of them, apart from their partner’s, and leads to the next one.',
          { cards: ['6b', 'Ao', '9u!', '9b'], caption: 'The grand-neuf wins. The 9 of clubs is only an ordinary 9' },
          { h: 'Spoiled tricks' },
          'If the strongest card of the trick was played by two or more players, the trick is <b>spoiled</b> (pourri). Nobody wins it, even if the equal cards come from two partners. Put it aside. The player who led it leads again.',
          { cards: ['8b', 'Ao!', '5w', 'Ab!'], caption: 'Two aces are strongest: the trick is spoiled' },
          'A tie lower down changes nothing: two aces under the cow, and the cow wins.',
          { h: 'Who wins the deal' },
          'Nine tricks are played. Count them <b>player by player</b>, not by team. The player with the most tricks wins 1 point for their team. If several players have the most, the point goes to <b>the first of them who reached that number</b>.',
          { box: 'An example', text: [
            'Anna and Chloé play against Basile and David.',
            { table: [['Basile', 'David', 'Chloé', 'spoiled', 'Chloé', 'David', 'Basile', 'Chloé', 'Basile']], heads: ['1', '2', '3', '4', '5', '6', '7', '8', '9'] },
            'Basile and Chloé have three tricks each, but Chloé had her third one first, at trick 8. She scores the point for her team, even though Basile and David have five tricks between them.',
          ] },
          'To remember who was first, the first player to win a second trick turns one of its cards face up. The first to win a third trick turns two up.',
        ],
      },
      {
        title: 'Mordienne and Giving Up',
        text: [
          { h: 'Mordienne' },
          'A player who has won no trick at all, then wins every trick from some point to the very end, and wins the deal that way, makes <b>mordienne</b>. It is worth <b>2 points</b> instead of 1. None of those last tricks may be spoiled. You don’t have to announce it.',
          { table: [['Basile', 'Chloé', 'spoiled', 'David', 'Basile', 'David', 'Anna', 'Anna', 'Anna']], heads: ['1', '2', '3', '4', '5', '6', '7', '8', '9'] },
          'Here Anna had nothing after six tricks, and takes the last three. Nobody else has more than two: mordienne, 2 points.',
          { h: 'Giving up' },
          'A team with a poor hand may offer to give up the deal. If the other team accepts, it scores 1 point and the cards are dealt again. If it refuses, it has to make mordienne: it scores 2 points if it does, and the team that offered scores 2 points if it doesn’t.',
          { h: 'Winning' },
          'The first team to have <b>5 points</b> wins the game.',
        ],
      },
      {
        title: 'Faces and Talk',
        text: [
          'You may tell your partner what you hold with the signs below, at any time, even while the cards are being dealt. Try not to be seen: your opponents are allowed to look. Everybody uses the same signs. Secret ones are forbidden.',
          { table: [
            ['Monsieur', 'Look up at the sky'],
            ['Madame', 'Tilt your head, or lift one corner of your mouth'],
            ['Le borgne', 'Wink'],
            ['La vache', 'Pout'],
            ['Grand-neuf', 'Show your thumb'],
            ['Petit-neuf', 'Show your little finger'],
            ['Deux de chêne', 'Show your index and middle fingers'],
            ['Deux d’écrit', 'Show your ring finger, or pretend to write'],
            ['An ace', 'Open your mouth, once for each ace'],
            ['A bad hand', 'Shrug'],
            ['I’m trying for mordienne', 'Bite your lip'],
          ], heads: ['You have', 'The sign'] },
          'Talking is allowed too. You may tell your partner to play low, to leave the trick to you, or to spoil it. After a sign, you may say “and the one above” or “the one below”: a pout and “the one above” means the cow and the borgne. But you may <b>never name a card</b>, unless you are playing it.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        text: [
          'Aluette changes from one village to the next. These are common, but they only count if everyone agrees first:',
          { ul: [
            '<b>Length:</b> exactly five deals instead of 5 points, so the first dealer also deals last; or a game to 7 or 9.',
            '<b>Who sings:</b> the dealer and the player on their left, instead of the two players after the dealer. Or no singing at all.',
            '<b>Announced mordienne:</b> a player says it aloud before the first trick. If the other team refuses, the deal isn’t played and the announcer’s team scores 1 point. If it accepts, the game goes to 10 points, and the deal is worth 2. Some only count a mordienne if it was announced.',
            '<b>First dealer:</b> whoever draws the highest card.',
            '<b>Three players:</b> 12 cards each, everyone alone.',
            '<b>Six players:</b> agree on the teams, two of three or three of two, and on the number of cards, 7 or 8 each.',
            '<b>The signs:</b> go through them together first. They change too.',
          ] },
        ],
      },
    ],
  },
  fr: {
    title: 'L’aluette',
    subtitle: 'Le jeu de la vache : faire un clin d’œil à son partenaire, ce n’est pas tricher, c’est la règle.',
    lead: 'Un jeu de la côte atlantique, surtout vendéenne, où on l’appelle aussi la vache. Faites plus de plis que tous les autres, et dites votre jeu à votre partenaire en faisant des grimaces.',
    players: '4 en deux équipes',
    cards: '48 cartes d’aluette (espagnoles)',
    goal: '5 points, en plusieurs donnes',
    sections: [
      {
        title: 'Pour commencer',
        text: [
          { h: 'Les cartes' },
          'Un jeu d’aluette a quatre couleurs, deniers, coupes, épées et bâtons, de douze cartes chacune : as, 2 à 9, valet, cavalière et roi. Il n’y a pas de 10. <b>Les couleurs ne comptent pas</b>, sauf pour huit cartes spéciales, et il n’y a pas d’atout.',
          'Pas de jeu d’aluette ? Prenez un jeu de 52 cartes sans les 10 ni les jokers. Les carreaux sont les deniers, les cœurs les coupes, les piques les épées, les trèfles les bâtons, et la dame remplace la cavalière.',
          { h: 'Les huit cartes spéciales' },
          'Les quatre plus fortes sont les <b>luettes</b>, les quatre suivantes les <b>doubles</b>. De la plus forte à la plus faible :',
          { cards: ['3o', '3u', '2o', '2u', '|', '9u', '9o', '2b', '2w'], caption: 'À gauche, les quatre luettes ; à droite, les quatre doubles' },
          { table: [
            ['1', 'Monsieur', '3 de deniers'],
            ['2', 'Madame', '3 de coupes'],
            ['3', 'Le borgne', '2 de deniers'],
            ['4', 'La vache', '2 de coupes'],
            ['5', 'Grand-neuf', '9 de coupes'],
            ['6', 'Petit-neuf', '9 de deniers'],
            ['7', 'Deux de chêne', '2 de bâtons'],
            ['8', 'Deux d’écrit', '2 d’épées'],
          ], heads: ['', 'Nom', 'Carte'] },
          { h: 'Toutes les autres' },
          'Viennent ensuite, de la plus forte à la plus faible : <b>as, rois, cavalières, valets</b>, les deux autres 9, les 8, 7, 6, 5, 4, et les deux autres 3. Deux cartes de même rang sont égales : aucun as ne bat un autre as.',
        ],
      },
      {
        title: 'Les équipes et la donne',
        text: [
          'Pour la première donne, retournez des cartes une par une devant chaque joueur, jusqu’à ce que les quatre luettes soient sorties. Celui qui en a reçu une n’a plus d’autre carte. <b>Monsieur et Madame jouent ensemble</b> contre le borgne et la vache. Les partenaires s’assoient face à face, et Madame donne en premier.',
          { ol: [
            'Le donneur mélange et le joueur à sa droite coupe.',
            'Chacun reçoit <b>9 cartes</b>, trois par trois. Les 12 cartes qui restent, le talon, sont mises de côté, face cachée.',
            'Après chaque donne, le joueur à la gauche du donneur devient donneur. On joue aussi dans le sens des aiguilles d’une montre.',
          ] },
          { h: 'Le chant' },
          'Avant de jouer, quelqu’un peut proposer de <b>chanter</b>. Si les quatre joueurs sont d’accord, les 12 cartes du talon sont partagées entre les deux joueurs qui suivent le donneur : son voisin de gauche et son partenaire, 6 chacun. Chacun des deux écarte ensuite 6 cartes de son choix, face cachée, et revient à 9. Si un seul joueur refuse, on ne chante pas et le talon reste caché.',
        ],
      },
      {
        title: 'Le jeu',
        text: [
          'Le joueur à la gauche du donneur commence. Chacun à son tour joue <b>la carte qu’il veut</b> : on n’est jamais obligé de fournir la couleur ni de monter. La carte la plus forte remporte le pli. Son joueur garde le pli devant lui, à part de ceux de son partenaire, et entame le suivant.',
          { cards: ['6b', 'Ao', '9u!', '9b'], caption: 'Le grand-neuf gagne. Le 9 de bâtons n’est qu’un 9 ordinaire' },
          { h: 'Les plis pourris' },
          'Si la carte la plus forte du pli a été jouée par deux joueurs ou plus, le pli est <b>pourri</b>. Personne ne le gagne, même si les cartes égales viennent de deux partenaires. On le met de côté. Celui qui l’avait entamé entame encore.',
          { cards: ['8b', 'Ao!', '5w', 'Ab!'], caption: 'Deux as sont les plus forts : le pli est pourri' },
          'Une égalité plus bas ne change rien : deux as sous la vache, et c’est la vache qui gagne.',
          { h: 'Qui gagne la donne' },
          'On joue neuf plis. On les compte <b>joueur par joueur</b>, et non par équipe. Celui qui en a le plus rapporte 1 point à son équipe. Si plusieurs joueurs en ont autant, le point va <b>au premier qui a atteint ce nombre</b>.',
          { box: 'Un exemple', text: [
            'Anna et Chloé jouent contre Basile et David.',
            { table: [['Basile', 'David', 'Chloé', 'pourri', 'Chloé', 'David', 'Basile', 'Chloé', 'Basile']], heads: ['1', '2', '3', '4', '5', '6', '7', '8', '9'] },
            'Basile et Chloé ont trois plis chacun, mais Chloé a eu son troisième avant lui, au pli 8. Elle marque le point pour son équipe, même si Basile et David ont cinq plis à eux deux.',
          ] },
          'Pour s’en souvenir, le premier qui gagne un deuxième pli en retourne une carte, face visible. Le premier qui en gagne un troisième en retourne deux.',
        ],
      },
      {
        title: 'La mordienne et l’abandon',
        text: [
          { h: 'La mordienne' },
          'Un joueur qui n’a fait aucun pli, puis les gagne tous à partir d’un moment jusqu’au tout dernier, et remporte ainsi la donne, fait <b>mordienne</b>. Cela vaut <b>2 points</b> au lieu de 1. Aucun de ces derniers plis ne doit être pourri. Il n’est pas nécessaire de l’annoncer.',
          { table: [['Basile', 'Chloé', 'pourri', 'David', 'Basile', 'David', 'Anna', 'Anna', 'Anna']], heads: ['1', '2', '3', '4', '5', '6', '7', '8', '9'] },
          'Ici, Anna n’a rien après six plis, et prend les trois derniers. Personne d’autre n’en a plus de deux : mordienne, 2 points.',
          { h: 'L’abandon' },
          'Une équipe qui a un mauvais jeu peut proposer d’abandonner la donne. Si l’autre équipe accepte, elle marque 1 point et on redonne. Si elle refuse, elle doit faire mordienne : elle marque 2 points si elle y arrive, et l’équipe qui voulait abandonner marque 2 points si elle échoue.',
          { h: 'Gagner' },
          'La première équipe qui a <b>5 points</b> gagne la partie.',
        ],
      },
      {
        title: 'Les mimiques et la parole',
        text: [
          'Vous pouvez dire votre jeu à votre partenaire avec les signes ci-dessous, à tout moment, même pendant la donne. Essayez de ne pas être vu : vos adversaires ont le droit de regarder. Tout le monde utilise les mêmes signes. Les signes secrets sont interdits.',
          { table: [
            ['Monsieur', 'Lever les yeux au ciel'],
            ['Madame', 'Pencher la tête, ou lever un coin de la bouche'],
            ['Le borgne', 'Faire un clin d’œil'],
            ['La vache', 'Faire la moue'],
            ['Grand-neuf', 'Montrer le pouce'],
            ['Petit-neuf', 'Montrer le petit doigt'],
            ['Deux de chêne', 'Montrer l’index et le majeur'],
            ['Deux d’écrit', 'Montrer l’annulaire, ou faire semblant d’écrire'],
            ['Un as', 'Ouvrir la bouche, une fois par as'],
            ['Un mauvais jeu', 'Hausser les épaules'],
            ['Je tente la mordienne', 'Se mordre la lèvre'],
          ], heads: ['Vous avez', 'Le signe'] },
          'On a aussi le droit de parler. Vous pouvez dire à votre partenaire de jouer petit, de vous laisser le pli ou de le pourrir. Après un signe, vous pouvez dire « et au-dessus » ou « au-dessous » : une moue et « au-dessus », c’est la vache et le borgne. Mais on ne <b>nomme jamais une carte</b>, sauf en la jouant.',
        ],
      },
      {
        title: 'À décider avant de donner',
        text: [
          'L’aluette change d’un village à l’autre. Ces règles sont courantes, mais ne comptent que si tout le monde est d’accord avant :',
          { ul: [
            '<b>La longueur :</b> cinq donnes tout juste au lieu de 5 points, si bien que le premier donneur donne aussi en dernier ; ou une partie en 7 ou 9 points.',
            '<b>Qui chante :</b> le donneur et son voisin de gauche, au lieu des deux joueurs qui suivent le donneur. Ou pas de chant du tout.',
            '<b>La mordienne annoncée :</b> un joueur la dit à voix haute avant le premier pli. Si l’autre équipe refuse, la donne n’est pas jouée et l’équipe de l’annonceur marque 1 point. Si elle accepte, la partie passe en 10 points, et la donne en vaut 2. Certains ne comptent la mordienne que si elle a été annoncée.',
            '<b>Le premier donneur :</b> celui qui tire la plus forte carte.',
            '<b>À trois :</b> 12 cartes chacun, chacun pour soi.',
            '<b>À six :</b> mettez-vous d’accord sur les équipes, deux de trois ou trois de deux, et sur le nombre de cartes, 7 ou 8 chacun.',
            '<b>Les signes :</b> passez-les en revue ensemble. Eux aussi changent.',
          ] },
        ],
      },
    ],
  },
}
