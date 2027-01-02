// Checked against: https://fr.wikipedia.org/wiki/Belote (« Variante à 2 joueurs (dite "découverte") », and the general rules),
//   https://regles2jeux.fr/la-regle-de-la-belote-a-deux/ (read on web.archive.org), https://www.pagat.com/jass/belote.html
//   (Belote, and Belote Découverte), the Cartamundi France leaflet (https://cartamundi.fr/app/uploads/2018/06/729710_notice_belote-1.pdf)
// They differ on:
//   - the deal: 6 in hand and 10 on the table (Wikipedia's first version, regles2jeux: taken); 8 in hand and 8 on the table (Cartamundi,
//     Wikipedia's second version); all 16 on the table (pagat). The last two are in the last section.
//   - when the covered card is turned over: when the card on it is played (Wikipedia, regles2jeux: taken), or after the trick (pagat).
//   - the contract: 82 points without the belote (regles2jeux, Cartamundi, one part of Wikipedia: taken); with it (another part of Wikipedia).
//   - a failed contract: 162 for the defender (Wikipedia, pagat, Cartamundi: taken); regles2jeux only gives the points of the cards won.
//   - a capot: 252 (Wikipedia, pagat: taken), 250 (Cartamundi), 100 (regles2jeux).
//   - the belote at two: it counts (regles2jeux: taken); not unless agreed (pagat). regles2jeux wants both cards in the hand; Wikipedia
//     says the cards on the table are played as if they were in it, so we count face-up ones. In the last section too.
// The second round of bidding isn't described for two by regles2jeux; it's the classic one, which pagat uses for two as well.
export default {
  game: 'Two-Player Belote',
  cover: ['Jh', '9h', 'As', '?', '10c'],
  en: {
    title: 'Two-Player Belote',
    subtitle: 'France’s favourite card game, for the evening when only one friend turns up.',
    lead: 'Choose the trump suit, then win more than half the points. Part of your cards lie on the table, where your opponent can see them, and some are hidden even from you.',
    players: '2',
    cards: '32 cards, from 7 to ace',
    goal: '1,000 points, over several deals',
    sections: [
      {
        title: 'The Cards',
        text: [
          'Take a standard deck and remove the jokers and every card from 2 to 6. That leaves eight cards in each suit: 7, 8, 9, 10, jack, queen, king and ace.',
          'In each deal one suit is <b>trump</b>. A trump beats any card of the other three suits. The trump suit also has its own order and its own points, so learn the two lists below.',
          { h: 'In the trump suit' },
          { cards: ['Jh', '9h', 'Ah', '10h', 'Kh', 'Qh', '8h', '7h'], caption: 'From strongest to weakest, when hearts are trump' },
          { table: [['20', '14', '11', '10', '4', '3', '0', '0']], heads: ['Jack', '9', 'Ace', '10', 'King', 'Queen', '8', '7'] },
          { h: 'In the other three suits' },
          { cards: ['As', '10s', 'Ks', 'Qs', 'Js', '9s', '8s', '7s'], caption: 'From strongest to weakest, when spades aren’t trump' },
          { table: [['11', '10', '4', '3', '2', '0', '0', '0']], heads: ['Ace', '10', 'King', 'Queen', 'Jack', '9', '8', '7'] },
          'Note the 10: it comes just below the ace, above the king. And the jack and the 9, weak elsewhere, are the two best trumps.',
          'All the cards together are worth 152 points: 62 in the trump suit and 30 in each of the others. The last trick adds 10, which makes <b>162 points</b> in every deal.',
        ],
      },
      {
        title: 'The Deal and the Trump Suit',
        text: [
          'Each player draws a card, and the lower one deals first. After that, take turns. The dealer shuffles and the opponent cuts.',
          { ol: [
            'The dealer gives each player <b>5 cards</b> face down, in packets of three and two, starting with the opponent. You may look at these: they are your hand.',
            'The dealer turns the next card face up in the middle. This is the <b>turn-up</b>.',
            'The players choose the trump suit, as explained below. One of them becomes the <b>taker</b> and adds the turn-up to their hand. The other gets one card from the deck. Both now have <b>6 cards</b> in hand.',
            'The dealer lays <b>5 cards face down</b> in a row in front of each player. Nobody looks at them.',
            'The dealer covers each of them with <b>a card face up</b>. The deck is now used up.',
          ] },
          { cards: ['9d', 'Ks', '7c', 'Ah', '10d'] },
          { cards: ['?', '?', '?', '?', '?'], caption: 'Your row on the table: each of the five face-up cards lies on a hidden one' },
          'Everyone now has 16 cards: 6 in hand, 5 face up and 5 hidden.',
          { h: 'Choosing trump' },
          { ol: [
            'The dealer’s opponent speaks first. They <b>take</b>, and the suit of the turn-up is trump, or they <b>pass</b>. If they pass, the dealer takes or passes.',
            'If both pass, there is a second round. The opponent, then the dealer, may take by naming <b>one of the other three suits</b> as trump. The taker still gets the turn-up.',
            'If both pass again, gather the cards. The other player deals.',
          ] },
          'Taking is a promise: you have to win at least <b>82</b> of the 162 points.',
        ],
      },
      {
        title: 'Playing',
        text: [
          'The dealer’s opponent leads the first trick. A <b>trick</b> is one card from each player. Whoever wins it takes both cards, puts them face down in front of them, and leads the next one. There are 16 tricks.',
          'You may play a card from your hand or one of your face-up cards. They are all yours to play in the same way. Your opponent’s row is theirs alone.',
          'When you play a face-up card, <b>turn over the card it was covering at once</b>, before your opponent answers. You can play it from the next trick on.',
          { h: 'What you must play' },
          'The leader plays any card. The other player must follow these rules, in this order:',
          { ol: [
            '<b>Follow suit:</b> if you have a card of the suit led, play one. It doesn’t have to be a higher one.',
            '<b>If you can’t, trump:</b> with no card of that suit, you must play a trump if you have one.',
            '<b>If you can’t do that either,</b> play any card you like. It can’t win.',
          ] },
          { box: 'When trump is led, go higher', text: ['If the suit led is trump, you must play a higher trump if you have one. If all of yours are lower, you still have to play one.'] },
          'These rules cover your hand <b>and</b> your face-up cards together. A card that is still hidden doesn’t count: you can’t know what it is.',
          { h: 'Who wins the trick' },
          'The higher trump wins. If there is no trump, the higher card of the suit led wins.',
          { cards: ['As', '7h!'], caption: 'Hearts are trump. With no spade, you must trump: even the 7 beats the ace' },
          { cards: ['Ah', '9h!'], caption: 'Trump is led. If you have the 9 and the 8, you must play the 9: it beats the ace' },
          { h: 'Belote and rebelote' },
          'The king and queen of trump are the <b>belote</b>, worth 20 points. Say “belote” when you play the first of them, and “rebelote” when you play the second, in either order. When you play the first, the other one must be in your hand or face up in front of you. If you forget to say either word, you don’t get the points.',
          { cards: ['Kh!', 'Qh!'], caption: 'With hearts as trump: belote, then rebelote, 20 points' },
          { h: 'A mistake' },
          'If someone plays a card they weren’t allowed to play and it is noticed before the next trick starts, they take it back and play a correct one.',
        ],
      },
      {
        title: 'Counting the Points',
        text: [
          'Each player adds up the cards in the tricks they won. Whoever won the last trick adds <b>10 points</b>, called the “dix de der”. The two totals always make 162, so you need to count only one pile.',
          { table: [
            ['The taker has 82 or more', 'Each player scores their own points.'],
            ['The taker has 81 or fewer', 'The taker scores 0. The opponent scores all 162.'],
            ['One player won all 16 tricks', 'This is a capot: 252 points for that player, 0 for the other.'],
            ['Belote and rebelote', '20 more for the player who announced it, whatever happens.'],
          ], heads: ['', 'Score'] },
          'The belote doesn’t help you reach 82. It is added afterwards, and a taker who fails still keeps it.',
          { h: 'Two examples' },
          { ul: [
            'The taker has 96 points and the belote, and the opponent has 66. The taker scores 96 + 20 = 116, and the opponent 66.',
            'The taker has 78 points and the belote, and the opponent has 84. The taker falls short: they score only the 20 of the belote, and the opponent scores 162.',
          ] },
          { h: 'Winning' },
          'Add up the scores after each deal. The first to have <b>1,000 points or more</b> at the end of a deal wins. If both get there in the same deal, the higher total wins. Still equal? Play another deal.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        text: [
          'Belote changes from one café to the next, and for two players even more. These are common, but they only count if everyone agrees first:',
          { ul: [
            '<b>Eight in hand:</b> 8 cards in hand, and on the table 4 hidden cards under 4 face-up ones.',
            '<b>No hand at all:</b> all 16 cards are on the table, 8 face up on 8 hidden.',
            '<b>Turning over later:</b> the hidden card is turned over only when the trick is finished.',
            '<b>Belote in the count:</b> its 20 points help to keep the promise. The taker must then have more points than the opponent, belotes included.',
            '<b>Belote from the hand only:</b> both the king and the queen must be in your hand when you play the first.',
            '<b>81 each:</b> instead of failing, the taker leaves their 81 points on the table. The opponent scores 81, and the winner of the next deal gets the rest.',
            '<b>Declarations:</b> extra points for three, four or five cards in a row in one suit (20, 50, 100), or for four of a kind (jacks 200, 9s 150, aces, 10s, kings and queens 100). Decide whether face-up cards count.',
            '<b>A shorter game:</b> to 500 points.',
          ] },
        ],
      },
    ],
  },
  fr: {
    title: 'La belote à deux',
    subtitle: 'Pour les soirs où un seul ami est venu.',
    lead: 'Choisissez l’atout, puis gagnez plus de la moitié des points. Une partie de vos cartes est sur la table, sous les yeux de l’adversaire, et certaines sont cachées même pour vous.',
    players: '2',
    cards: '32 cartes, du 7 à l’as',
    goal: '1 000 points, en plusieurs donnes',
    sections: [
      {
        title: 'Les cartes',
        text: [
          'Prenez un jeu de 32 cartes, ou un jeu de 52 sans les jokers ni les cartes de 2 à 6. Il y a huit cartes par couleur : 7, 8, 9, 10, valet, dame, roi et as.',
          'À chaque donne, une couleur est l’<b>atout</b>. Un atout bat n’importe quelle carte des trois autres couleurs. L’atout a aussi son propre ordre et ses propres points : il y a donc deux listes à apprendre.',
          { h: 'À l’atout' },
          { cards: ['Jh', '9h', 'Ah', '10h', 'Kh', 'Qh', '8h', '7h'], caption: 'De la plus forte à la plus faible, quand l’atout est cœur' },
          { table: [['20', '14', '11', '10', '4', '3', '0', '0']], heads: ['Valet', '9', 'As', '10', 'Roi', 'Dame', '8', '7'] },
          { h: 'Dans les trois autres couleurs' },
          { cards: ['As', '10s', 'Ks', 'Qs', 'Js', '9s', '8s', '7s'], caption: 'De la plus forte à la plus faible, quand pique n’est pas l’atout' },
          { table: [['11', '10', '4', '3', '2', '0', '0', '0']], heads: ['As', '10', 'Roi', 'Dame', 'Valet', '9', '8', '7'] },
          'Remarquez le 10 : il vient juste après l’as, devant le roi. Et le valet et le 9, faibles ailleurs, sont les deux meilleurs atouts.',
          'Toutes les cartes réunies valent 152 points : 62 à l’atout et 30 dans chacune des autres couleurs. Le dernier pli en ajoute 10, ce qui fait <b>162 points</b> à chaque donne.',
        ],
      },
      {
        title: 'La donne et l’atout',
        text: [
          'Chacun tire une carte, et la plus faible donne en premier. Ensuite, on donne à tour de rôle. Le donneur mélange, et l’adversaire coupe.',
          { ol: [
            'Le donneur distribue <b>5 cartes</b> à chacun, face cachée, par paquets de trois et de deux, en commençant par l’adversaire. Vous pouvez les regarder : c’est votre main.',
            'Il retourne la carte suivante au milieu, face visible. C’est la <b>retourne</b>.',
            'Les joueurs choisissent l’atout, comme expliqué plus bas. L’un d’eux devient le <b>preneur</b> et ajoute la retourne à sa main. L’autre reçoit une carte du paquet. Chacun a maintenant <b>6 cartes</b> en main.',
            'Le donneur aligne <b>5 cartes face cachée</b> devant chaque joueur. Personne ne les regarde.',
            'Il recouvre chacune d’elles d’<b>une carte face visible</b>. Le paquet est alors épuisé.',
          ] },
          { cards: ['9d', 'Ks', '7c', 'Ah', '10d'] },
          { cards: ['?', '?', '?', '?', '?'], caption: 'Votre rangée sur la table : chacune des cinq cartes visibles en recouvre une cachée' },
          'Chacun a maintenant 16 cartes : 6 en main, 5 visibles et 5 cachées.',
          { h: 'Choisir l’atout' },
          { ol: [
            'L’adversaire du donneur parle en premier. Il <b>prend</b>, et la couleur de la retourne devient l’atout, ou il <b>passe</b>. S’il passe, le donneur prend ou passe.',
            'Si les deux passent, on fait un deuxième tour. L’adversaire, puis le donneur, peut prendre en nommant <b>une des trois autres couleurs</b> comme atout. Le preneur reçoit quand même la retourne.',
            'Si les deux passent encore, on reprend les cartes. C’est à l’autre de donner.',
          ] },
          'Prendre est un contrat : vous devez gagner au moins <b>82</b> des 162 points.',
        ],
      },
      {
        title: 'Le jeu',
        text: [
          'L’adversaire du donneur entame le premier pli. Un <b>pli</b>, c’est une carte de chaque joueur. Celui qui le gagne prend les deux cartes, les pose face cachée devant lui, et entame le suivant. Il y a 16 plis.',
          'Vous pouvez jouer une carte de votre main ou une de vos cartes visibles. Elles se jouent toutes de la même façon. La rangée de l’adversaire n’est qu’à lui.',
          'Quand vous jouez une carte visible, <b>retournez aussitôt celle qu’elle recouvrait</b>, avant que l’adversaire réponde. Vous pourrez la jouer à partir du pli suivant.',
          { h: 'Ce que vous devez jouer' },
          'Celui qui entame joue la carte qu’il veut. L’autre doit suivre ces règles, dans cet ordre :',
          { ol: [
            '<b>Fournir :</b> si vous avez une carte de la couleur demandée, jouez-en une. Rien n’oblige à en jouer une plus forte.',
            '<b>Sinon, couper :</b> sans carte de cette couleur, vous devez jouer un atout si vous en avez un.',
            '<b>Sinon, se défausser :</b> jouez n’importe quelle carte. Elle ne peut pas gagner.',
          ] },
          { box: 'À l’atout, il faut monter', text: ['Si la couleur demandée est l’atout, vous devez jouer un atout plus fort si vous en avez un. Si tous les vôtres sont plus faibles, vous devez quand même en jouer un.'] },
          'Ces règles valent pour votre main <b>et</b> vos cartes visibles, prises ensemble. Une carte encore cachée ne compte pas : vous ne pouvez pas savoir ce que c’est.',
          { h: 'Qui gagne le pli' },
          'L’atout le plus fort gagne. S’il n’y a pas d’atout, c’est la carte la plus forte de la couleur demandée.',
          { cards: ['As', '7h!'], caption: 'L’atout est cœur. Sans pique, vous devez couper : même le 7 bat l’as' },
          { cards: ['Ah', '9h!'], caption: 'On demande l’atout. Si vous avez le 9 et le 8, vous devez jouer le 9 : il bat l’as' },
          { h: 'Belote et rebelote' },
          'Le roi et la dame d’atout forment la <b>belote</b>, qui vaut 20 points. Dites « belote » en jouant la première des deux cartes, et « rebelote » en jouant la seconde, dans l’ordre que vous voulez. Quand vous jouez la première, l’autre doit être dans votre main ou visible devant vous. Si vous oubliez l’une des deux annonces, vous n’avez pas les points.',
          { cards: ['Kh!', 'Qh!'], caption: 'Quand l’atout est cœur : belote, puis rebelote, 20 points' },
          { h: 'Une erreur' },
          'Si quelqu’un joue une carte qu’il n’avait pas le droit de jouer et qu’on s’en aperçoit avant le pli suivant, il la reprend et en joue une bonne.',
        ],
      },
      {
        title: 'Le décompte',
        text: [
          'Chacun additionne les cartes des plis qu’il a gagnés. Celui qui a fait le dernier pli ajoute <b>10 points</b> : c’est le « dix de der ». Les deux totaux font toujours 162 : il suffit donc de compter un seul tas.',
          { table: [
            ['Le preneur a 82 points ou plus', 'Chacun marque ses points.'],
            ['Le preneur a 81 points ou moins', 'Il est « dedans » : il marque 0, et l’adversaire marque les 162 points.'],
            ['Un joueur a fait les 16 plis', 'C’est un capot : 252 points pour lui, 0 pour l’autre.'],
            ['Belote et rebelote', '20 points de plus pour celui qui l’a annoncée, quoi qu’il arrive.'],
          ], heads: ['', 'Score'] },
          'La belote n’aide pas à atteindre 82. Elle s’ajoute après, et un preneur qui est dedans la garde.',
          { h: 'Deux exemples' },
          { ul: [
            'Le preneur a 96 points et la belote, et l’adversaire 66. Le preneur marque 96 + 20 = 116, et l’adversaire 66.',
            'Le preneur a 78 points et la belote, et l’adversaire 84. Le preneur est dedans : il ne marque que les 20 points de la belote, et l’adversaire en marque 162.',
          ] },
          { h: 'Gagner' },
          'Additionnez les scores après chaque donne. Le premier à avoir <b>1 000 points ou plus</b> à la fin d’une donne gagne. Si les deux y arrivent dans la même donne, le total le plus élevé gagne. Encore égalité ? On rejoue une donne.',
        ],
      },
      {
        title: 'À décider avant de donner',
        newPage: true,
        text: [
          'La belote change d’un café à l’autre, et à deux encore plus. Ces règles sont courantes, mais ne comptent que si tout le monde est d’accord avant :',
          { ul: [
            '<b>Huit cartes en main :</b> 8 cartes en main et, sur la table, 4 cartes cachées sous 4 cartes visibles.',
            '<b>Sans main :</b> les 16 cartes sont sur la table, 8 visibles sur 8 cachées.',
            '<b>Retourner plus tard :</b> la carte cachée n’est retournée qu’une fois le pli terminé.',
            '<b>La belote dans le contrat :</b> ses 20 points aident à le réussir. Le preneur doit alors avoir plus de points que l’adversaire, belote comprise.',
            '<b>La belote en main seulement :</b> le roi et la dame doivent être tous les deux dans votre main quand vous jouez le premier.',
            '<b>Le litige :</b> à 81 partout, le preneur n’est pas dedans. L’adversaire marque ses 81 points, et les 81 autres vont au gagnant de la donne suivante.',
            '<b>Les annonces :</b> des points en plus pour trois, quatre ou cinq cartes qui se suivent dans une couleur (20, 50, 100), ou pour un carré (valets 200, 9 150, as, 10, rois et dames 100). Décidez si les cartes visibles comptent.',
            '<b>Une partie plus courte :</b> en 500 points.',
          ] },
        ],
      },
    ],
  },
}
