// Checked against: https://www.pagat.com/tressette/tressette.html, https://www.pagat.com/tressette/spizzichino.html (two players),
// https://it.wikipedia.org/wiki/Tressette, https://en.wikipedia.org/wiki/Tressette, and the basic rules in "La Bibbia del Tressette Incrociato"
// (https://www.pagat.com/docs/bibbia_del_tressette.pdf).
// They differ on: the target (21: pagat, en; 21, 31 or 41: it, Bibbia), declarations (part of the game: pagat; a way to play that you agree on:
// it, en, Bibbia; here: part of the game), when to declare (after the first trick: pagat; on your turn in it: it, Bibbia; here: on your turn),
// what winning every trick brings (pagat: two games and more; it: 11 or 17 points; here: only if agreed), and the leftover thirds
// (dropped: pagat, it, Bibbia; to the last trick: en; here: dropped).
// Ours: if nobody claimed and both teams are at 21 or more after the count, the higher total wins.
export default {
  game: 'Tressette',
  cover: ['Ab', '2u', '3o', '2w', 'Cb'],
  en: {
    title: 'Tressette',
    subtitle: 'No trumps, no mercy, and points that come in thirds.',
    lead: 'The 3 is the strongest card, but the ace is the one worth having. Win aces, keep yours safe, and take the last trick.',
    players: '4 in two teams, or 2',
    cards: '40 Italian cards, or 40 from a standard deck',
    goal: '21 points, over several deals',
    sections: [
      {
        title: 'Setting Up',
        text: [
          { h: 'The cards' },
          'An Italian deck has four suits, coins, cups, swords and clubs, with ten cards each: ace, 2 to 7, jack, horse and king. On our drawings, F is the jack (fante), C the horse (cavallo) and R the king (re).',
          'No Italian deck? Take a standard deck without the 8s, 9s, 10s and jokers. The queen stands in for the horse.',
          { h: 'Order' },
          'All four suits are equal: there are <b>no trumps</b>. In each suit the cards rank like this:',
          { cards: ['3w', '2w', 'Aw', 'Rw', 'Cw', 'Fw', '7w', '6w', '5w', '4w'], caption: 'From strongest to weakest: 3, 2, ace, king, horse, jack, 7, 6, 5, 4' },
          { h: 'What the cards are worth' },
          { table: [
            ['Each ace', '1 point'],
            ['Each 3, 2, king, horse (or queen) and jack', '1/3 of a point'],
            ['7, 6, 5, 4', 'Nothing'],
            ['The last trick of the deal', '1 point'],
          ], heads: ['', 'Worth'] },
          { h: 'The deal' },
          'Partners sit opposite each other. Choose the first dealer in any way you like. Deal all the cards to the right, face down, five at a time: each player gets <b>10 cards</b>. After each deal, the player on the dealer’s right becomes the dealer.',
        ],
      },
      {
        title: 'Playing',
        text: [
          'The player on the dealer’s right leads any card. The others follow in turn, to the right, with one card each. These four cards are a <b>trick</b>.',
          { ul: [
            '<b>You must follow suit:</b> if you have a card of the suit that was led, play one. It doesn’t have to be a stronger one.',
            'If you have none, play any card. It can’t win the trick.',
            'The strongest card of the suit led wins. The winner puts the trick face down on the team’s pile and leads to the next one.',
          ] },
          { cards: ['Cw', '3w!', '7w', 'Aw'], caption: 'The horse of swords was led. The 3 wins, and its owner’s partner adds the ace: 1/3 + 1/3 + 0 + 1 = 1 and 2/3 points.' },
          'A deal is ten tricks.',
          { h: 'Declarations' },
          'Some cards score just for being in your hand at the start:',
          { table: [
            ['Napoletana', '3', 'The 3, 2 and ace of one suit'],
            ['Three of a kind', '3', 'Three 3s, three 2s or three aces'],
            ['Four of a kind', '4', 'All four 3s, all four 2s or all four aces'],
          ], heads: ['', 'Points', ''] },
          { cards: ['3u', '2u', 'Au', '|', '2o', '2w'], caption: 'A napoletana in cups and three 2s: 3 + 3 = 6 points. The 2 of cups counts in both.' },
          'Declare <b>when you play your first card</b> of the deal. Later is too late. Say which suit your napoletana is in, or which suit is missing from your three of a kind. The points go to your team at once, whoever wins the trick. Only 3s, 2s and aces count: three kings are worth nothing here.',
          { h: 'Three things you may say' },
          'Partners may not talk about their cards. But the player <b>who leads to a trick</b> may make one of these signals, and everyone may see it:',
          { ul: [
            '<b>Busso</b> (knock on the table): “Play your best card of this suit, and if it wins, lead the suit back to me.”',
            '<b>Volo</b> (let the card fall onto the table): “That was my last card of this suit.”',
            '<b>Striscio</b> (slide the card along the table): “I have more small cards of this suit.”',
          ] },
        ],
      },
      {
        title: 'Counting the Points',
        text: [
          'After the tenth trick, each team counts its pile. Three cards worth 1/3 make a point. Add 1 point to the team that won the last trick. Then <b>drop the thirds that are left over</b>.',
          { table: [
            ['2 aces', '2', '2 aces', '2'],
            ['11 cards at 1/3', '3 and 2/3', '9 cards at 1/3', '3'],
            ['Last trick', '1', 'No last trick', '0'],
            ['Total', '6 and 2/3: 6 points', 'Total', '5 points'],
          ], heads: ['Team A', '', 'Team B', ''] },
          'The two teams’ points always make <b>11</b>, without the declarations. If yours don’t, count again.',
          { h: 'Winning' },
          'The first team to reach <b>21 points</b> wins. You don’t have to wait for the end of the deal: any player who thinks their team has got there may stop the game and say so. Count the tricks won so far, with whole points only.',
          { ul: [
            'The claim is right: that team wins, whatever the others have.',
            'The claim is wrong: that team loses the game.',
          ] },
          'If nobody claimed and both teams have 21 or more after the count, the higher total wins. If they are equal, play another deal.',
        ],
      },
      {
        title: 'Two Players',
        text: [
          'Same order, same values, same 21 points. What changes:',
          { ol: [
            'Deal 10 cards each, five at a time. The other 20 form a face-down stock.',
            'The dealer’s opponent leads. You must follow suit if you can, from the first trick on.',
            'After each trick, the winner draws the top card of the stock and the loser the next one. <b>Both show the card they drew</b> before taking it in hand.',
            'The winner leads to the next trick. When the stock is empty, play the last 10 cards without drawing. The 20th trick is the last one, worth 1 point.',
          ] },
          'Declare the combinations of your first hand before you play your first card. Later, if a card you draw completes one, declare it at once. It must be made of cards you still hold, and it must include the card you just drew. Cards already declared may be used again: three aces earlier and the fourth one now make 3 points, then 4.',
          'There are no knocks or slides: you have no partner to tell.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        newPage: true,
        text: [
          'Tressette has no single rulebook, and every region is sure of its own. These are common, but they only count if everyone agrees first:',
          { ul: [
            '<b>No declarations:</b> only the tricks count, to 21.',
            '<b>A longer game:</b> to 31 or 41 points, often with declarations.',
            '<b>Declaring after the first trick</b> instead of during it.',
            '<b>Cappotto:</b> a team that wins all ten tricks wins two games at once. Some also cancel the declarations of a team that scores nothing in tricks.',
            '<b>A hopeless hand:</b> a player with almost nothing of value may ask for a new deal. Decide exactly what “almost nothing” is.',
            '<b>No sliding:</b> only busso and volo are allowed. Or no signals at all.',
            '<b>Jack above queen:</b> in southern Italy, with a standard deck, the jack beats the queen.',
          ] },
        ],
      },
    ],
  },
  fr: {
    title: 'Le tressette',
    subtitle: 'Pas d’atout, pas de pitié, et des points qui se comptent par tiers.',
    lead: 'Le 3 est la carte la plus forte, mais c’est l’as qui rapporte. Prenez des as, protégez les vôtres et gagnez le dernier pli.',
    players: '4 en deux équipes, ou 2',
    cards: '40 cartes italiennes, ou 40 cartes d’un jeu de 52',
    goal: '21 points, en plusieurs donnes',
    sections: [
      {
        title: 'Pour commencer',
        text: [
          { h: 'Les cartes' },
          'Un jeu italien a quatre couleurs, deniers, coupes, épées et bâtons, de dix cartes chacune : as, 2 à 7, valet, cavalier et roi. Sur nos dessins, F est le valet (fante), C le cavalier (cavallo) et R le roi (re).',
          'Pas de jeu italien ? Prenez un jeu de 52 cartes sans les 8, les 9, les 10 ni les jokers. La dame remplace le cavalier.',
          { h: 'L’ordre' },
          'Les quatre couleurs se valent : il n’y a <b>pas d’atout</b>. Dans chaque couleur, l’ordre est le suivant :',
          { cards: ['3w', '2w', 'Aw', 'Rw', 'Cw', 'Fw', '7w', '6w', '5w', '4w'], caption: 'De la plus forte à la plus faible : 3, 2, as, roi, cavalier, valet, 7, 6, 5, 4' },
          { h: 'Ce que valent les cartes' },
          { table: [
            ['Chaque as', '1 point'],
            ['Chaque 3, 2, roi, cavalier (ou dame) et valet', '1/3 de point'],
            ['7, 6, 5, 4', 'Rien'],
            ['Le dernier pli de la donne', '1 point'],
          ], heads: ['', 'Valeur'] },
          { h: 'La donne' },
          'Les partenaires sont face à face. Choisissez le premier donneur comme vous voulez. Distribuez toutes les cartes vers la droite, face cachée, cinq par cinq : chacun en reçoit <b>10</b>. Après chaque donne, le joueur à la droite du donneur devient donneur.',
        ],
      },
      {
        title: 'Le jeu',
        text: [
          'Le joueur à la droite du donneur entame avec la carte de son choix. Les autres jouent à leur tour une carte chacun, vers la droite. Ces quatre cartes forment un <b>pli</b>.',
          { ul: [
            '<b>Il faut fournir la couleur :</b> si vous avez une carte de la couleur d’entame, jouez-en une. Vous n’êtes pas obligé de monter.',
            'Si vous n’en avez pas, jouez n’importe quelle carte. Elle ne peut pas gagner le pli.',
            'La plus forte carte de la couleur d’entame gagne. Le gagnant pose le pli face cachée sur le tas de son équipe et entame le suivant.',
          ] },
          { cards: ['Cw', '3w!', '7w', 'Aw'], caption: 'Entame du cavalier d’épées. Le 3 gagne, et le partenaire de celui qui l’a joué y ajoute l’as : 1/3 + 1/3 + 0 + 1 = 1 point et 2/3.' },
          'Une donne compte dix plis.',
          { h: 'Les annonces' },
          'Certaines cartes rapportent des points du seul fait d’être dans votre main au départ :',
          { table: [
            ['Napoletana', '3', 'Le 3, le 2 et l’as d’une même couleur'],
            ['Brelan', '3', 'Trois 3, trois 2 ou trois as'],
            ['Carré', '4', 'Les quatre 3, les quatre 2 ou les quatre as'],
          ], heads: ['', 'Points', ''] },
          { cards: ['3u', '2u', 'Au', '|', '2o', '2w'], caption: 'Une napoletana à coupes et trois 2 : 3 + 3 = 6 points. Le 2 de coupes sert deux fois.' },
          'Annoncez <b>en jouant votre première carte</b> de la donne. Après, c’est trop tard. Dites la couleur de votre napoletana, ou la couleur qui manque à votre brelan. Votre équipe marque les points tout de suite, quel que soit le gagnant du pli. Seuls les 3, les 2 et les as comptent : trois rois ne valent rien ici.',
          { h: 'Trois choses qu’on peut dire' },
          'Les partenaires n’ont pas le droit de parler de leur jeu. Mais le joueur <b>qui entame un pli</b> peut faire l’un de ces signes, au vu de tous :',
          { ul: [
            '<b>Busso</b> (frapper la table) : « Joue ta meilleure carte de cette couleur et, si elle gagne, rejoue la couleur. »',
            '<b>Volo</b> (laisser tomber la carte sur la table) : « C’était ma dernière carte de cette couleur. »',
            '<b>Striscio</b> (faire glisser la carte sur la table) : « J’ai encore des petites cartes dans cette couleur. »',
          ] },
        ],
      },
      {
        title: 'Le décompte',
        text: [
          'Après le dixième pli, chaque équipe compte son tas. Trois cartes à 1/3 font un point. Ajoutez 1 point à l’équipe qui a gagné le dernier pli. Puis <b>oubliez les tiers qui restent</b>.',
          { table: [
            ['2 as', '2', '2 as', '2'],
            ['11 cartes à 1/3', '3 et 2/3', '9 cartes à 1/3', '3'],
            ['Dernier pli', '1', 'Pas le dernier pli', '0'],
            ['Total', '6 et 2/3 : 6 points', 'Total', '5 points'],
          ], heads: ['Équipe A', '', 'Équipe B', ''] },
          'Les points des deux équipes font toujours <b>11</b>, sans les annonces. Sinon, recomptez.',
          { h: 'Gagner' },
          'La première équipe à atteindre <b>21 points</b> gagne. Inutile d’attendre la fin de la donne : un joueur qui pense que son équipe y est peut arrêter le jeu et le dire. On compte alors les plis déjà gagnés, en points entiers seulement.',
          { ul: [
            'Il a raison : son équipe gagne, quel que soit le score des autres.',
            'Il a tort : son équipe perd la partie.',
          ] },
          'Si personne n’a rien dit et que les deux équipes ont 21 points ou plus après le décompte, le total le plus élevé gagne. En cas d’égalité, on rejoue une donne.',
        ],
      },
      {
        title: 'À deux',
        text: [
          'Même ordre, mêmes valeurs, mêmes 21 points. Ce qui change :',
          { ol: [
            'Distribuez 10 cartes chacun, cinq par cinq. Les 20 autres forment une pioche, face cachée.',
            'L’adversaire du donneur entame. Il faut fournir la couleur si on le peut, dès le premier pli.',
            'Après chaque pli, le gagnant pioche la carte du dessus, et le perdant la suivante. <b>Chacun montre la carte piochée</b> avant de la prendre en main.',
            'Le gagnant entame le pli suivant. Quand la pioche est vide, on joue les 10 dernières cartes sans piocher. Le 20e pli est le dernier, celui qui vaut 1 point.',
          ] },
          'Faites les annonces de votre première main avant de jouer votre première carte. Ensuite, si une carte piochée complète une combinaison, annoncez-la aussitôt. Toutes ses cartes doivent être encore dans votre main, et elle doit contenir la carte que vous venez de piocher. Une carte déjà annoncée peut resservir : trois as au début, puis le quatrième, cela fait 3 points, puis 4.',
          'On ne frappe pas et on ne fait pas glisser les cartes : vous n’avez pas de partenaire à prévenir.',
        ],
      },
      {
        title: 'À décider avant de donner',
        newPage: true,
        text: [
          'Le tressette n’a pas de règlement unique, et chaque région est sûre du sien. Ces règles sont courantes, mais ne comptent que si tout le monde est d’accord avant :',
          { ul: [
            '<b>Sans annonces :</b> seuls les plis comptent, en 21 points.',
            '<b>Une partie plus longue :</b> en 31 ou 41 points, souvent avec les annonces.',
            '<b>Les annonces après le premier pli,</b> et non pendant.',
            '<b>Cappotto :</b> l’équipe qui gagne les dix plis gagne deux parties d’un coup. Certains annulent aussi les annonces d’une équipe qui ne marque rien dans les plis.',
            '<b>La main sans espoir :</b> un joueur qui n’a presque rien de valeur peut demander une nouvelle donne. Décidez précisément ce que veut dire « presque rien ».',
            '<b>Pas de glissade :</b> seuls busso et volo sont permis. Ou aucun signe du tout.',
            '<b>Le valet avant la dame :</b> dans le sud de l’Italie, avec un jeu de 52 cartes, le valet bat la dame.',
          ] },
        ],
      },
    ],
  },
}
