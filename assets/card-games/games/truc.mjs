// Two games share this name in southern France. The main text is the Catalan one (40 cards, 3 highest, truc and retruc), still
// played in Roussillon; section "The Old Game of the Midi" is the other (32 cards, 7 highest, "mon reste").
// Checked against, for the Catalan game: https://www.pagat.com/put/truc.html (Enric Capo), https://www.denexa.com/blog/truc,
//   https://joalvolo.over-blog.com/page-regle-du-jeu-el-truc-5977005.html, https://playculturalgames.com/pages/games/truc.html;
//   the ties and the truc/retruc ladder also in https://ca.wikipedia.org/wiki/Joc_del_truc (the Valencian game).
// For the Midi game: https://www.adpoker.fr/truc.html (an old French text, two and four players), https://en.wikipedia.org/wiki/Truc
//   (after Lanes 1912 and Sackson 1969), pagat, https://gamerules.com/rules/le-truc/.
// They differ on:
// - Catalan, one trick each and a draw: the winner of the first trick won (pagat, playculturalgames, ca.wikipedia); the non-dealers (denexa). We follow pagat.
// - Midi, size of a raise: two more each time (en.wikipedia, gamerules), any amount (pagat). We say two more.
// - Midi, three spoiled tricks: nobody scores (adpoker, en.wikipedia), the non-dealer wins (pagat, by reference). Nobody scores.
export default {
  game: 'Truc',
  cover: ['Ab', '2u', '3o', '3w', '2b'],
  en: {
    title: 'Truc',
    subtitle: 'Three cards, three tricks, and a partner who keeps winking at you.',
    lead: 'A bluffing game from Catalonia and the south of France. This is the Catalan game, with 40 cards, as played in Catalonia and Roussillon. The old French game with 32 cards has its own section further on.',
    players: '4 in two teams, or 2',
    cards: '40 Spanish cards',
    goal: '12 points, over many short deals',
    sections: [
      {
        title: 'Setting Up',
        text: [
          { h: 'The cards' },
          'A Spanish deck of 40 cards has four suits, coins, cups, swords and clubs, with ten cards each: ace, 2 to 7, jack (sota), horse (cavall) and king (rei). On many decks these three are numbered 10, 11 and 12.',
          'No Spanish deck? Take a standard deck without the 8s, 9s, 10s and jokers. The queen stands in for the horse.',
          { h: 'What beats what' },
          '<b>Suits don’t matter.</b> The 3 is the strongest card and the 4 the weakest:',
          { table: [['3', '2', 'Ace', 'King', 'Horse', 'Jack', '7', '6', '5', '4']], heads: ['Best', '', '', '', '', '', '', '', '', 'Worst'] },
          { cards: ['3o', '2u', 'Aw', '|', '6o', '5u', '4w'], caption: 'The three strongest, and the three weakest' },
          'Two cards of the same rank are equal, whatever their suits.',
          { h: 'The deal' },
          { ol: [
            'Partners sit opposite each other. Choose the first dealer by chance. After each deal, the player on the dealer’s right becomes the dealer.',
            'The dealer shuffles and the player on their left cuts.',
            'Each player gets <b>3 cards</b>, one at a time, starting on the dealer’s right.',
          ] },
          'Deal and play go to the right, counterclockwise.',
          { box: 'A tap instead of a cut', text: ['The player on the dealer’s left may tap the deck instead of cutting it. The dealer may then give everyone <b>a single card</b>, and the whole deal is one trick. The dealer may also deal three as usual, and must do so if a team already has 11 points.'] },
        ],
      },
      {
        title: 'Playing',
        text: [
          'The player on the dealer’s right starts. Each player in turn plays <b>any card they like</b>, face up: you never have to follow suit or play higher. The strongest card wins the trick for its team, and its player leads to the next one.',
          { cards: ['7b', '2o', 'Au', '3w!'], caption: 'The 3 wins the trick' },
          { h: 'Drawn tricks' },
          'If the strongest cards are equal and come from <b>both teams</b>, the trick is a draw: nobody wins it, and the same player leads again. Two 3s from one team don’t beat a single 3 from the other.',
          'If the equal cards come from two partners, their team wins the trick, and the one who played first leads.',
          { h: 'Who wins the deal' },
          'The team that wins <b>two of the three tricks</b> wins the deal. Stop as soon as the winner is known. With draws:',
          { table: [
            ['First trick drawn', 'The team that wins the second trick'],
            ['First two tricks drawn', 'The team that wins the third trick'],
            ['Second trick drawn', 'The team that won the first trick'],
            ['One trick each, third drawn', 'The team that won the first trick'],
            ['All three drawn', 'The team that didn’t deal'],
          ], heads: ['What happened', 'Who wins the deal'] },
          'In a deal with a single card each, whoever wins the trick wins the deal. If it is drawn, the team that didn’t deal wins.',
          'Cards that weren’t played are never shown.',
        ],
      },
      {
        title: 'Truc and Retruc',
        text: [
          'A deal is worth <b>1 point</b>. Saying “truc” or “retruc” makes it worth more:',
          { table: [
            ['Nobody raises', '1', ''],
            ['Truc', '2', '1'],
            ['Retruc', '3', '2'],
          ], heads: ['Call', 'If accepted, the deal is worth', 'If refused, the caller’s team scores'] },
          'When, and who:',
          { ul: [
            'You may call on <b>your turn to play</b>, before or after playing your card. Once the next player has played, it is too late, and a call out of turn doesn’t count.',
            'Either team may say <b>truc</b>.',
            'Only the team that accepted the truc may say <b>retruc</b>, at once or later in the deal. There is nothing above it.',
          ] },
          { h: 'Answering' },
          'The other team <b>accepts</b> by saying so, or simply by playing a card. Careful: playing without a word is accepting. It <b>refuses</b> by saying no, or by putting its cards face down on the table. Then the deal is over and the team that called scores.',
          { box: 'An example', text: ['Your team says truc. Your opponents accept, and the deal is worth 2. After the first trick, they say retruc. If you accept, whoever wins the deal scores 3. If you refuse, they score 2 at once.'] },
        ],
      },
      {
        title: 'Signs and Talk',
        text: [
          'You may talk as much as you like, as long as all four players can hear: advise your partner, boast, lie. You may also make signs to your partner, when your opponents aren’t looking. These are the common ones:',
          { table: [
            ['A 3', 'Wink'],
            ['A 2', 'Pout'],
            ['An ace', 'Show the tip of your tongue'],
          ], heads: ['You have', 'The sign'] },
          'A sign doesn’t have to be true. You may fool your opponents that way, and your partner too.',
        ],
      },
      {
        title: 'The End of the Game',
        text: [
          'The first team to have <b>12 points</b> wins the game. Near the end, the rules change:',
          { ul: [
            '<b>One team has 11 points.</b> It looks at its cards and decides whether to play. If it doesn’t, the other team scores 1 point. If it does, the deal is worth 3 points, and nobody may raise.',
            '<b>Both teams have 11 points.</b> The deal is played without raising, and its winner wins the game.',
          ] },
          { h: 'With two players' },
          'Everything is the same, except that there is no partner. The player who didn’t deal starts, and wins the deal if all three tricks are drawn.',
        ],
      },
      {
        title: 'The Old Game of the Midi',
        text: [
          'This is a <b>different game</b> with the same name, described in old French card books and better known to English speakers as Le Truc. Choose one or the other before you deal. It is for two players, or four in two teams.',
          { h: 'Cards and deal' },
          'It takes 32 cards, 7 to ace. Here the 7 is the strongest card:',
          { table: [['7', '8', 'Ace', 'King', 'Queen', 'Jack', '10', '9']], heads: ['Best', '', '', '', '', '', '', 'Worst'] },
          'Each player gets 3 cards, one at a time. Before playing, the player who leads may ask for new cards. If the dealer agrees, all the hands are thrown away unseen and everyone gets 3 new cards from the rest of the deck. This happens once at most in a deal.',
          { h: 'The tricks' },
          'They are played as in the Catalan game, with the same winners when there is a draw, here called a spoiled trick. One thing changes: if all three tricks are spoiled, <b>nobody scores</b>.',
          { h: 'Raising' },
          'A deal is worth 1 point. On your turn, <b>before</b> playing your card, you may ask for “two more”. The first raise makes the deal worth 2, the next ones 4, 6, and so on. The same side can’t raise twice in a row. If the other side refuses, you score what the deal was worth before you asked.',
          'You may also bet <b>“my remainder”</b> (mon reste). If the other side accepts, whoever wins this deal wins the game. If it refuses, you score what the deal was worth before.',
          { h: 'Winning' },
          'A game is 12 points, and the first side to win two games wins the match.',
          'With four players, one player in each team decides for both. Their partner tells them about their cards with signs: a grin for a 7, a wink for an 8, a shrug for an ace.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        text: [
          'These are common, but they only count if everyone agrees first:',
          { ul: [
            '<b>Which truc:</b> the Catalan game with 40 cards, or the game of the Midi with 32.',
            '<b>Always cut:</b> no deals with a single card.',
            '<b>In the Midi game, the 8:</b> in some places it is the weakest card, below the 9. In others, it beats the 7.',
            '<b>In the Midi game, the raises:</b> any amount you like instead of two more, or doubling each time in a game to 16 points.',
          ] },
          'Around Valencia and in the Balearic Islands, truc is a third game: a different order of cards, and a second bet, the envit, on cards of the same suit. This book doesn’t cover it.',
        ],
      },
    ],
  },
  fr: {
    title: 'Le truc',
    subtitle: 'Trois cartes, trois plis, et un partenaire qui n’arrête pas de vous faire des clins d’œil.',
    lead: 'Un jeu de bluff de la Catalogne et du sud de la France. Voici le jeu catalan, à 40 cartes, tel qu’on le joue en Catalogne et en Roussillon. L’ancien jeu français à 32 cartes a sa propre partie plus loin.',
    players: '4 en deux équipes, ou 2',
    cards: '40 cartes espagnoles',
    goal: '12 points, en beaucoup de courtes donnes',
    sections: [
      {
        title: 'Pour commencer',
        text: [
          { h: 'Les cartes' },
          'Un jeu espagnol de 40 cartes a quatre couleurs, deniers, coupes, épées et bâtons, de dix cartes chacune : as, 2 à 7, valet (sota), cavalier (cavall) et roi (rei). Sur beaucoup de jeux, ces trois figures portent les numéros 10, 11 et 12.',
          'Pas de jeu espagnol ? Prenez un jeu de 52 cartes sans les 8, les 9, les 10 ni les jokers. La dame remplace le cavalier.',
          { h: 'Ce qui bat quoi' },
          '<b>Les couleurs ne comptent pas.</b> Le 3 est la carte la plus forte, le 4 la plus faible :',
          { table: [['3', '2', 'As', 'Roi', 'Cavalier', 'Valet', '7', '6', '5', '4']], heads: ['Forte', '', '', '', '', '', '', '', '', 'Faible'] },
          { cards: ['3o', '2u', 'Aw', '|', '6o', '5u', '4w'], caption: 'Les trois plus fortes, et les trois plus faibles' },
          'Deux cartes de même rang sont égales, quelle que soit leur couleur.',
          { h: 'La donne' },
          { ol: [
            'Les partenaires s’assoient face à face. Tirez au sort le premier donneur. Après chaque donne, le joueur à sa droite devient donneur.',
            'Le donneur mélange et le joueur à sa gauche coupe.',
            'Chacun reçoit <b>3 cartes</b>, une par une, en commençant à la droite du donneur.',
          ] },
          'On donne et on joue vers la droite, dans le sens inverse des aiguilles d’une montre.',
          { box: 'Taper au lieu de couper', text: ['Le joueur à la gauche du donneur peut taper sur le paquet au lieu de le couper. Le donneur a alors le droit de ne donner qu’<b>une seule carte</b> à chacun, et toute la donne se joue en un pli. Il peut aussi en donner trois comme d’habitude, et il y est obligé si une équipe a déjà 11 points.'] },
        ],
      },
      {
        title: 'Le jeu',
        text: [
          'Le joueur à la droite du donneur commence. Chacun à son tour joue <b>la carte qu’il veut</b>, face visible : on n’est jamais obligé de fournir la couleur ni de monter. La carte la plus forte gagne le pli pour son équipe, et son joueur entame le suivant.',
          { cards: ['7b', '2o', 'Au', '3w!'], caption: 'Le 3 gagne le pli' },
          { h: 'Les plis nuls' },
          'Si les cartes les plus fortes sont égales et viennent <b>des deux équipes</b>, le pli est nul : personne ne le gagne, et le même joueur entame encore. Deux 3 d’une équipe ne battent pas le 3 de l’autre.',
          'Si les cartes égales viennent de deux partenaires, leur équipe gagne le pli, et celui qui a joué le premier entame.',
          { h: 'Qui gagne la donne' },
          'L’équipe qui gagne <b>deux plis sur trois</b> gagne la donne. On s’arrête dès que le gagnant est connu. Avec des plis nuls :',
          { table: [
            ['Premier pli nul', 'L’équipe qui gagne le deuxième pli'],
            ['Deux premiers plis nuls', 'L’équipe qui gagne le troisième pli'],
            ['Deuxième pli nul', 'L’équipe qui a gagné le premier pli'],
            ['Un pli chacun, troisième nul', 'L’équipe qui a gagné le premier pli'],
            ['Trois plis nuls', 'L’équipe qui n’a pas donné'],
          ], heads: ['Ce qui s’est passé', 'Qui gagne la donne'] },
          'Dans une donne à une seule carte, qui gagne le pli gagne la donne. S’il est nul, c’est l’équipe qui n’a pas donné.',
          'On ne montre jamais les cartes qui n’ont pas été jouées.',
        ],
      },
      {
        title: 'Truc et retruc',
        text: [
          'Une donne vaut <b>1 point</b>. En disant « truc » ou « retruc », on fait monter sa valeur :',
          { table: [
            ['Personne ne relance', '1', ''],
            ['Truc', '2', '1'],
            ['Retruc', '3', '2'],
          ], heads: ['Annonce', 'Acceptée, la donne vaut', 'Refusée, l’équipe qui annonce marque'] },
          'Quand, et qui :',
          { ul: [
            'On annonce <b>à son tour de jouer</b>, avant ou après avoir posé sa carte. Dès que le joueur suivant a joué, c’est trop tard, et une annonce hors de son tour ne compte pas.',
            'N’importe quelle équipe peut dire <b>truc</b>.',
            'Seule l’équipe qui a accepté le truc peut dire <b>retruc</b>, tout de suite ou plus tard dans la donne. Il n’y a rien au-dessus.',
          ] },
          { h: 'Répondre' },
          'L’autre équipe <b>accepte</b> en le disant, ou simplement en jouant une carte. Attention : jouer sans rien dire, c’est accepter. Elle <b>refuse</b> en disant non, ou en posant ses cartes face cachée sur la table. La donne est alors finie, et l’équipe qui a annoncé marque.',
          { box: 'Un exemple', text: ['Votre équipe dit truc. Vos adversaires acceptent, et la donne vaut 2. Après le premier pli, ils disent retruc. Si vous acceptez, qui gagne la donne marque 3. Si vous refusez, ils marquent 2 tout de suite.'] },
        ],
      },
      {
        title: 'Les signes et la parole',
        text: [
          'Vous pouvez parler autant que vous voulez, si les quatre joueurs peuvent entendre : conseiller votre partenaire, vous vanter, mentir. Vous pouvez aussi lui faire des signes, quand vos adversaires ne regardent pas. Voici les plus courants :',
          { table: [
            ['Un 3', 'Faire un clin d’œil'],
            ['Un 2', 'Faire la moue'],
            ['Un as', 'Montrer le bout de la langue'],
          ], heads: ['Vous avez', 'Le signe'] },
          'Un signe n’est pas forcément vrai. Vous pouvez tromper ainsi vos adversaires, et votre partenaire avec.',
        ],
      },
      {
        title: 'La fin de la partie',
        text: [
          'La première équipe qui a <b>12 points</b> gagne la partie. Près du but, les règles changent :',
          { ul: [
            '<b>Une équipe a 11 points.</b> Elle regarde ses cartes et décide si elle joue. Si elle ne joue pas, l’autre équipe marque 1 point. Si elle joue, la donne vaut 3 points, et personne ne peut relancer.',
            '<b>Les deux équipes ont 11 points.</b> On joue la donne sans relancer, et qui la gagne remporte la partie.',
          ] },
          { h: 'À deux joueurs' },
          'Tout est pareil, sauf qu’il n’y a pas de partenaire. Celui qui n’a pas donné commence, et gagne la donne si les trois plis sont nuls.',
        ],
      },
      {
        title: 'L’ancien jeu du Midi',
        text: [
          'C’est <b>un autre jeu</b> du même nom, décrit dans de vieux livres français et connu des anglophones sous le nom de « Le Truc ». Choisissez l’un ou l’autre avant de donner. Il se joue à deux, ou à quatre en deux équipes.',
          { h: 'Les cartes et la donne' },
          'Il faut 32 cartes, du 7 à l’as. Ici, le 7 est la carte la plus forte :',
          { table: [['7', '8', 'As', 'Roi', 'Dame', 'Valet', '10', '9']], heads: ['Forte', '', '', '', '', '', '', 'Faible'] },
          'Chacun reçoit 3 cartes, une par une. Avant de jouer, celui qui entame peut demander de nouvelles cartes. Si le donneur est d’accord, toutes les mains sont jetées sans être montrées et chacun reçoit 3 autres cartes du reste du paquet. Cela n’arrive qu’une fois par donne au plus.',
          { h: 'Les plis' },
          'Ils se jouent comme dans le jeu catalan, avec les mêmes gagnants en cas de pli nul, qu’on appelle ici un pli pourri. Une seule chose change : si les trois plis sont pourris, <b>personne ne marque</b>.',
          { h: 'Relancer' },
          'Une donne vaut 1 point. À votre tour, <b>avant</b> de jouer votre carte, vous pouvez demander « deux de plus ». La première relance porte la donne à 2, les suivantes à 4, à 6, et ainsi de suite. Le même camp ne relance pas deux fois de suite. Si l’autre camp refuse, vous marquez ce que la donne valait avant votre demande.',
          'Vous pouvez aussi jouer <b>« mon reste »</b>. Si l’autre camp accepte, qui gagne cette donne gagne la partie. S’il refuse, vous marquez ce que la donne valait avant.',
          { h: 'Gagner' },
          'Une partie se joue en 12 points, et le premier camp qui gagne deux parties remporte le match.',
          'À quatre, un seul joueur par équipe décide pour les deux. Son partenaire lui dit son jeu par signes : un rictus pour un 7, un clin d’œil pour un 8, un haussement d’épaules pour un as.',
        ],
      },
      {
        title: 'À décider avant de donner',
        text: [
          'Ces règles sont courantes, mais ne comptent que si tout le monde est d’accord avant :',
          { ul: [
            '<b>Quel truc :</b> le jeu catalan à 40 cartes, ou le jeu du Midi à 32.',
            '<b>On coupe toujours :</b> pas de donne à une seule carte.',
            '<b>Au jeu du Midi, le 8 :</b> à certains endroits, c’est la carte la plus faible, sous le 9. À d’autres, il bat le 7.',
            '<b>Au jeu du Midi, les relances :</b> du montant qu’on veut au lieu de deux de plus, ou en doublant chaque fois, dans une partie en 16 points.',
          ] },
          'Autour de Valence et aux Baléares, le truc est un troisième jeu : un autre ordre des cartes, et un second pari, l’envit, sur les cartes de même couleur. Ce livret n’en parle pas.',
        ],
      },
    ],
  },
}
