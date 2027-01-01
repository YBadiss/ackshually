// Checked against: https://www.pagat.com/aceten/briscola.html, https://it.wikipedia.org/wiki/Briscola, https://fr.wikipedia.org/wiki/Briscola
// They differ on: how long a game is (pagat: best of three or five deals; fr: two deals won; some: first to 120 points; here: two deals won),
// talking and signals between partners (fr: none in the first trick; pagat: most groups allow some; here: none unless agreed first),
// and, by region, queen and jack swapped, or the 3 and the 7 swapped (it).
export default {
  game: 'Briscola',
  cover: ['2u', 'Cb', 'Ro', '3w', 'Ao'],
  en: {
    title: 'Briscola',
    subtitle: 'The ace is strong, the 3 is nearly as strong, and the 2 of trumps can beat them both.',
    lead: 'Win tricks with valuable cards in them. You never have to follow suit, so nobody can tell what you are hiding.',
    players: '2, or 4 in two teams; 3 also works',
    cards: '40 Italian cards, or 40 from a standard deck',
    goal: 'Over 60 points in a deal; win two deals',
    sections: [
      {
        title: 'Setting Up',
        text: [
          { h: 'The cards' },
          'An Italian deck has four suits, coins, cups, swords and clubs, with ten cards each: ace, 2 to 7, jack, horse and king. On our drawings, F is the jack (fante), C the horse (cavallo) and R the king (re).',
          'No Italian deck? Take a standard deck without the 8s, 9s, 10s and jokers. The queen stands in for the horse; everything else is the same.',
          { h: 'Order and points' },
          'In every suit the cards rank in this order, the strongest first. Watch the 3: it comes second, just under the ace.',
          { cards: ['Ao', '3o', 'Ro', 'Co', 'Fo', '7o', '6o', '5o', '4o', '2o'], caption: 'With an Italian deck, from strongest to weakest' },
          { cards: ['Ad', '3d', 'Kd', 'Qd', 'Jd', '7d', '6d', '5d', '4d', '2d'], caption: 'With a standard deck, from strongest to weakest' },
          { table: [
            ['Ace', 'Ace', '11'],
            ['3', '3', '10'],
            ['King', 'King', '4'],
            ['Horse', 'Queen', '3'],
            ['Jack', 'Jack', '2'],
            ['7, 6, 5, 4, 2', '7, 6, 5, 4, 2', '0'],
          ], heads: ['Italian deck', 'Standard deck', 'Points'] },
          'That makes 30 points in each suit and <b>120 points</b> in the deck.',
          { h: 'The deal' },
          { ol: [
            'Choose a dealer in any way you like. The dealer shuffles and gives each player 3 cards, face down.',
            'The dealer turns the next card face up on the table. Its suit is the <b>briscola</b>: the trump suit for this deal.',
            'The rest of the deck goes face down across that card, so that it can still be seen. This is the stock. The face-up card is its last card.',
          ] },
        ],
      },
      {
        title: 'Two Players',
        text: [
          'The dealer’s opponent leads: they play any card from their hand, face up. The other player answers with any card from theirs. Those two cards are a <b>trick</b>.',
          { box: 'Play what you like', text: ['You never have to follow suit, you never have to trump, and you never have to win a trick, even if you can.'] },
          { h: 'Who wins the trick' },
          { ul: [
            '<b>Two cards of the same suit:</b> the stronger one wins.',
            '<b>Two different suits, one of them trumps:</b> the trump wins, however small.',
            '<b>Two different suits, no trump:</b> the card that was led wins, however small.',
          ] },
          { cards: ['7b', 'Fb!', '|', 'Aw', '2o!', '|', '4u!', '3b'], caption: 'Coins are trumps; in each pair, the left card was led. The jack beats the 7; the 2 of coins beats the ace; the 4 of cups beats the 3 of clubs, which is another suit.' },
          { h: 'After each trick' },
          { ol: [
            'The winner puts both cards face down on their pile. Piles stay closed until the end of the deal.',
            'The winner draws a card from the stock, then the loser draws one. Everybody has 3 cards again.',
            'The winner leads to the next trick.',
          ] },
          { h: 'The end of the stock' },
          'When one face-down card is left, the winner of the trick takes it and the loser takes the face-up trump. From then on nobody draws. Play the last 3 cards of each hand in the same way; you still don’t have to follow suit.',
        ],
      },
      {
        title: 'Counting and Winning',
        text: [
          'When all the cards have been played, each side adds up the points in its pile. Having more cards is worth nothing.',
          { cards: ['Ao', '3u', 'Rw', 'Fb', '7o'], caption: '11 + 10 + 4 + 2 + 0 = 27 points' },
          'The side with more points wins the deal. There are 120 points, so <b>61 is enough</b>. At 60 each, the deal is a draw and counts for nobody.',
          'The deal then passes to the next player. The first side to win <b>two deals</b> wins the game.',
        ],
      },
      {
        title: 'Four Players',
        text: [
          'Partners sit opposite each other and put the tricks they win in one pile. Deal, play and draw all go <b>to the right</b>.',
          'The player on the dealer’s right leads. Each player in turn plays any card they like: there is still no suit to follow. Then look at the four cards:',
          { ul: [
            'If there are trumps, the strongest trump wins.',
            'If not, the strongest card <b>of the suit that was led</b> wins. Cards of other suits can’t win.',
          ] },
          { cards: ['Rw', '3w', '2o!', 'Ab'], caption: 'Coins are trumps and the king of swords was led. The little 2 of coins takes the trick: 4 + 10 + 0 + 11 = 25 points.' },
          'The winner of the trick draws first, then the others in turn, to the right. The winner leads to the next trick. In the last draw, the fourth player takes the face-up trump.',
          'Partners don’t tell or show each other what they hold, unless you agreed on signals before the deal (see the last section). More than 60 points wins the deal, as with two.',
        ],
      },
      {
        title: 'Three Players',
        text: [
          'Take out one 2 that isn’t needed: the 2 of cups, or the 2 of clubs in a standard deck. With 39 cards, everyone draws the same number. All 120 points are still there.',
          'Everyone plays alone, to the right, with the rules for four: 3 cards each, a trump turned up, the strongest trump or the strongest card of the suit led wins. The player with the most points wins the deal, even with fewer than 61. If two players share the highest total, nobody wins the deal.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        text: [
          'Every Italian café has its own briscola. These are common, but they only count if everyone agrees first:',
          { ul: [
            '<b>A longer game:</b> win three deals instead of two, or add up the points and play until one side reaches 120.',
            '<b>Signals:</b> with four, partners may show their best trumps with their faces. Common ones: lips pressed tight for the ace, mouth to one side for the 3, eyes up for the king. Nobody signals during the first trick.',
            '<b>Talking:</b> from the second trick on, the player about to lead may ask their partner a question, such as “Have you got a small trump?”',
            '<b>The last three cards:</b> with four, partners may look at each other’s hands once the stock is empty.',
            '<b>No big trump on the table:</b> if the card turned up is an ace or a 3, it goes back into the deck and another is turned.',
            '<b>Jack above queen:</b> with a standard deck, in southern Italy, the jack is worth 3 and beats the queen, worth 2.',
            '<b>7 instead of 3:</b> in parts of northern Italy and Sardinia, the 7 is worth 10 and comes second, and the 3 is worth nothing and ranks between the 4 and the 2.',
          ] },
        ],
      },
    ],
  },
  fr: {
    title: 'La briscola',
    subtitle: 'L’as est fort, le 3 l’est presque autant, et le 2 d’atout peut les battre tous les deux.',
    lead: 'Gagnez les plis où il y a des cartes qui comptent. On n’est jamais obligé de fournir la couleur : personne ne sait donc ce que vous cachez.',
    players: '2, ou 4 en deux équipes ; possible à 3',
    cards: '40 cartes italiennes, ou 40 cartes d’un jeu de 52',
    goal: 'Plus de 60 points dans une donne ; gagner deux donnes',
    sections: [
      {
        title: 'Pour commencer',
        text: [
          { h: 'Les cartes' },
          'Un jeu italien a quatre couleurs, deniers, coupes, épées et bâtons, de dix cartes chacune : as, 2 à 7, valet, cavalier et roi. Sur nos dessins, F est le valet (fante), C le cavalier (cavallo) et R le roi (re).',
          'Pas de jeu italien ? Prenez un jeu de 52 cartes sans les 8, les 9, les 10 ni les jokers. La dame remplace le cavalier ; rien d’autre ne change.',
          { h: 'L’ordre et les points' },
          'Dans chaque couleur, voici l’ordre des cartes, la plus forte d’abord. Attention au 3 : il est deuxième, juste derrière l’as.',
          { cards: ['Ao', '3o', 'Ro', 'Co', 'Fo', '7o', '6o', '5o', '4o', '2o'], caption: 'Avec un jeu italien, de la plus forte à la plus faible' },
          { cards: ['Ad', '3d', 'Kd', 'Qd', 'Jd', '7d', '6d', '5d', '4d', '2d'], caption: 'Avec un jeu de 52 cartes, de la plus forte à la plus faible' },
          { table: [
            ['As', 'As', '11'],
            ['3', '3', '10'],
            ['Roi', 'Roi', '4'],
            ['Cavalier', 'Dame', '3'],
            ['Valet', 'Valet', '2'],
            ['7, 6, 5, 4, 2', '7, 6, 5, 4, 2', '0'],
          ], heads: ['Jeu italien', 'Jeu de 52 cartes', 'Points'] },
          'Cela fait 30 points par couleur et <b>120 points</b> dans le jeu.',
          { h: 'La donne' },
          { ol: [
            'Choisissez le donneur comme vous voulez. Il mélange et distribue 3 cartes à chacun, face cachée.',
            'Il retourne la carte suivante sur la table. Sa couleur est la <b>briscola</b> : l’atout de cette donne.',
            'Il pose le reste du paquet face cachée en travers de cette carte, pour qu’on la voie toujours. C’est la pioche ; la carte retournée en est la dernière.',
          ] },
        ],
      },
      {
        title: 'À deux',
        text: [
          'L’adversaire du donneur entame : il joue une carte de sa main, au choix, face visible. L’autre répond avec n’importe quelle carte de la sienne. Ces deux cartes forment un <b>pli</b>.',
          { box: 'Jouez ce que vous voulez', text: ['On n’est jamais obligé de fournir la couleur, ni de couper, ni de gagner le pli, même quand on le peut.'] },
          { h: 'Qui gagne le pli' },
          { ul: [
            '<b>Deux cartes de la même couleur :</b> la plus forte gagne.',
            '<b>Deux couleurs différentes, dont l’atout :</b> l’atout gagne, même tout petit.',
            '<b>Deux couleurs différentes, sans atout :</b> la carte d’entame gagne, même toute petite.',
          ] },
          { cards: ['7b', 'Fb!', '|', 'Aw', '2o!', '|', '4u!', '3b'], caption: 'Atout deniers ; dans chaque paire, la carte de gauche a été jouée en premier. Le valet bat le 7 ; le 2 de deniers bat l’as ; le 4 de coupes bat le 3 de bâtons, qui est d’une autre couleur.' },
          { h: 'Après chaque pli' },
          { ol: [
            'Le gagnant pose les deux cartes face cachée sur son tas. On ne regarde plus les tas avant la fin de la donne.',
            'Le gagnant pioche une carte, puis le perdant en pioche une. Chacun a de nouveau 3 cartes.',
            'Le gagnant entame le pli suivant.',
          ] },
          { h: 'La fin de la pioche' },
          'Quand il ne reste qu’une carte cachée, le gagnant du pli la prend, et le perdant prend l’atout retourné. Ensuite, on ne pioche plus. On joue les 3 dernières cartes de chaque main de la même façon, toujours sans obligation de fournir.',
        ],
      },
      {
        title: 'Compter et gagner',
        text: [
          'Quand toutes les cartes sont jouées, chaque camp additionne les points de son tas. Le nombre de cartes ne compte pas.',
          { cards: ['Ao', '3u', 'Rw', 'Fb', '7o'], caption: '11 + 10 + 4 + 2 + 0 = 27 points' },
          'Le camp qui a le plus de points gagne la donne. Il y a 120 points : <b>61 suffisent</b>. À 60 partout, la donne est nulle et ne compte pour personne.',
          'Le joueur suivant devient donneur. Le premier camp à gagner <b>deux donnes</b> gagne la partie.',
        ],
      },
      {
        title: 'À quatre',
        text: [
          'Les partenaires sont face à face et réunissent leurs plis dans un même tas. On donne, on joue et on pioche <b>vers la droite</b>.',
          'Le joueur à la droite du donneur entame. Chacun à son tour joue la carte qu’il veut : là non plus, on n’a pas à fournir la couleur. On regarde ensuite les quatre cartes :',
          { ul: [
            'S’il y a des atouts, le plus fort gagne.',
            'Sinon, la plus forte carte <b>de la couleur d’entame</b> gagne. Une carte d’une autre couleur ne peut pas gagner.',
          ] },
          { cards: ['Rw', '3w', '2o!', 'Ab'], caption: 'Atout deniers, entame du roi d’épées. Le petit 2 de deniers ramasse le pli : 4 + 10 + 0 + 11 = 25 points.' },
          'Le gagnant du pli pioche en premier, puis les autres à leur tour, vers la droite. Il entame ensuite le pli suivant. À la dernière pioche, le quatrième joueur prend l’atout retourné.',
          'Les partenaires ne se disent et ne se montrent rien de leur jeu, sauf si vous avez convenu de signes avant la donne (voir la dernière partie). Comme à deux, il faut plus de 60 points pour gagner la donne.',
        ],
      },
      {
        title: 'À trois',
        text: [
          'Retirez un 2 : celui de coupes, ou celui de trèfle dans un jeu de 52 cartes. Avec 39 cartes, chacun pioche autant que les autres. Les 120 points sont toujours là.',
          'Chacun joue pour soi, vers la droite, avec les règles à quatre : 3 cartes chacun, un atout retourné, et le pli au plus fort atout ou, à défaut, à la plus forte carte de la couleur d’entame. Le joueur qui a le plus de points gagne la donne, même avec moins de 61. Si deux joueurs sont à égalité en tête, personne ne la gagne.',
        ],
      },
      {
        title: 'À décider avant de donner',
        text: [
          'Chaque café d’Italie a sa briscola. Ces règles sont courantes, mais ne comptent que si tout le monde est d’accord avant :',
          { ul: [
            '<b>Une partie plus longue :</b> trois donnes gagnées au lieu de deux, ou le total des points, jusqu’à ce qu’un camp atteigne 120.',
            '<b>Les signes :</b> à quatre, les partenaires peuvent se signaler leurs meilleurs atouts par des mimiques. Les plus courantes : les lèvres serrées pour l’as, la bouche de côté pour le 3, les yeux au ciel pour le roi. Aucun signe pendant le premier pli.',
            '<b>La parole :</b> à partir du deuxième pli, celui qui va entamer peut poser une question à son partenaire, par exemple « As-tu un petit atout ? »',
            '<b>Les trois dernières cartes :</b> à quatre, les partenaires peuvent se montrer leur main quand la pioche est vide.',
            '<b>Pas de gros atout sur la table :</b> si la carte retournée est un as ou un 3, on la remet dans le paquet et on en retourne une autre.',
            '<b>Le valet avant la dame :</b> avec un jeu de 52 cartes, dans le sud de l’Italie, le valet vaut 3 points et bat la dame, qui en vaut 2.',
            '<b>Le 7 à la place du 3 :</b> dans certains coins du nord de l’Italie et de Sardaigne, le 7 vaut 10 points et prend la deuxième place ; le 3 ne vaut rien et se range entre le 4 et le 2.',
          ] },
        ],
      },
    ],
  },
}
