// Amsterdam rules, the ones of the Dutch federation's 1976 match rules; Rotterdam is in the last section.
// Checked against: https://www.pagat.com/jass/klaverjassen.html, https://nl.wikipedia.org/wiki/Klaverjassen, https://en.wikipedia.org/wiki/Klaverjas,
// the match rules of the Nederlandse Klaverjas Federatie (https://hquist.home.xs4all.nl/Reglementen/GoudenBoekjeAmsterdams.pdf) and
// https://www.garsthuizen.info/wp-content/uploads/2019/01/spelregels-klaverjassen-1.pdf
// They differ on: who chooses trumps (the dealer first, and the dealer must if all pass: federation, Garsthuizen, pagat as an option, so here; the player
// on the dealer's left first, or always that player, or a card turned up: pagat, nl), four jacks (200: pagat, nl, en, so here; 100: federation,
// Garsthuizen), four 9s, 8s or 7s (nothing: pagat, nl, so here; 100: federation, Garsthuizen), and 100 for all the tricks when the other team chose
// trumps (no: nl, Garsthuizen, so here; nl: yes in some places; pagat and the federation don't say).
// Ours: equal totals after 16 deals are a draw (no source says).
export default {
  game: 'Klaverjas',
  cover: ['7d', 'Kc', 'Jc', '9c', 'Ah'],
  en: {
    title: 'Klaverjas',
    subtitle: 'The Dutch café game where half the points is not enough.',
    lead: 'Name a trump suit, then win more than half of the points with your partner. Fall short, and the other team takes everything.',
    players: '4 in two teams',
    cards: '32 cards, from 7 to ace',
    goal: 'The most points after 16 deals',
    sections: [
      {
        title: 'Setting Up',
        text: [
          'The Netherlands plays klaverjas in two main ways, named after Amsterdam and Rotterdam. <b>This book follows the Amsterdam rules.</b> The Rotterdam difference is in the last section.',
          { h: 'The cards' },
          'Take a standard deck and remove the jokers and everything from 2 to 6. That leaves eight cards in each suit: ace, king, queen, jack, 10, 9, 8, 7.',
          { h: 'Order and points' },
          'In each deal one suit is trumps. In that suit the jack and the 9 jump to the top. The trump jack is called the <b>jas</b> and the trump 9 the <b>nel</b>. In every suit, the 10 beats the king.',
          { cards: ['Jc!', '9c!', 'Ac', '10c', 'Kc', 'Qc', '8c', '7c'], caption: 'The trump suit, from strongest to weakest' },
          { cards: ['Ah', '10h', 'Kh', 'Qh', 'Jh', '9h', '8h', '7h'], caption: 'The three other suits, from strongest to weakest' },
          { table: [
            ['Jack', '20', '2'],
            ['9', '14', '0'],
            ['Ace', '11', '11'],
            ['10', '10', '10'],
            ['King', '4', '4'],
            ['Queen', '3', '3'],
            ['8, 7', '0', '0'],
          ], heads: ['Card', 'Points in trumps', 'Points in other suits'] },
          'The cards make 152 points, and the last trick brings 10 more: <b>162 points</b> in every deal.',
          { h: 'The deal' },
          'Partners sit opposite each other. Choose the first dealer in any way you like. The dealer shuffles and an opponent cuts. Each player gets 8 cards, dealt to the left in threes, then twos, then threes. After each deal, the player on the dealer’s left becomes the dealer.',
        ],
      },
      {
        title: 'Choosing Trumps',
        text: [
          '<b>The dealer speaks first.</b> They look at their cards and either pass, or play and name a trump suit. If they pass, the player on their left has the same choice, and so on around the table. As soon as someone names a suit, it is trumps and can’t be changed.',
          'If all four pass, the <b>dealer must play</b> and name a suit.',
          'The player who named trumps and their partner are the <b>playing team</b>. They have to win more than half of the points.',
        ],
      },
      {
        title: 'Playing the Tricks',
        text: [
          'The player on the dealer’s left leads to the first trick, whoever chose trumps. The others each play one card in turn, to the left. The strongest trump wins. If there is no trump, the strongest card of the suit led wins. The winner leads to the next trick. There are eight tricks.',
          { h: 'If trumps weren’t led' },
          { ol: [
            '<b>Follow suit</b> if you can. Any card of the suit will do.',
            'If you can’t, and <b>an opponent is winning</b> the trick, you must trump if you can. If there is already a trump on the table, yours must be higher.',
            'If you can’t, and <b>your partner is winning</b> the trick, play any card: you don’t have to trump.',
          ] },
          '<b>Undertrumping is forbidden:</b> if the trick has been trumped and you can’t follow suit or go higher, play another suit. You may play a lower trump only if you have nothing but trumps left. This holds even when the trump on the table is your partner’s.',
          { h: 'If trumps were led' },
          'You must play a trump if you have one, and it must be <b>higher</b> than every trump already in the trick, even your partner’s. If you can’t go higher, play a lower trump. If you have no trump, play any card.',
          { cards: ['Kd', 'Ad', '8c', '10c!'], caption: 'Clubs are trumps and the king of diamonds was led. The second player takes over with the ace. The third has no diamonds and an opponent is winning, so they must trump. The fourth has none either, and must go higher if they can.' },
        ],
      },
      {
        title: 'Roem: Bonus Points',
        newPage: true,
        text: [
          'Roem (“glory”) is for cards that come together <b>in one trick</b>, whoever played them. It goes to the team that wins the trick.',
          { table: [
            ['Three in a row in one suit', '20'],
            ['Four in a row in one suit', '50'],
            ['King and queen of trumps (stuk)', '20'],
            ['Four aces, kings, queens or 10s', '100'],
            ['Four jacks', '200'],
          ], heads: ['', 'Roem'] },
          'For rows, every suit goes in the plain order, trumps too: ace, king, queen, jack, 10, 9, 8, 7. The cards may fall in any order. Four 9s, 8s or 7s are worth nothing.',
          { cards: ['Jh', 'Qh', '10h', 'Ah!'], caption: 'Hearts aren’t trumps. Queen, jack and 10 are in a row: 20 roem for the winner, the ace, on top of 2 + 3 + 10 + 11 = 26 points.' },
          'The stuk adds to a row. Three trumps in a row with the king and queen make 20 + 20 = <b>40</b>; four make 50 + 20 = <b>70</b>.',
          { cards: ['Qc', 'Kc', '9c', 'Jc!'], caption: 'Clubs are trumps. King, queen and jack make a row, with the stuk: 40 roem. Each player went higher than the one before, as they must.' },
          { box: 'Say it or lose it', text: ['The team that wins the trick must claim its roem before the trick is turned face down. After that it’s lost. You don’t have to claim: if you expect to lose the deal, keeping quiet keeps it out of the other team’s score.'] },
        ],
      },
      {
        title: 'Counting and Winning',
        text: [
          'After the eighth trick, each team adds up the cards it won, plus 10 points for the last trick, plus its roem. Then compare.',
          { ul: [
            '<b>The playing team has more</b> than the other team: each team writes down its own total. Without roem, that takes at least 82 points.',
            '<b>The playing team has the same or less:</b> it is <b>nat</b> (“wet”). It scores 0, and the other team scores 162 plus the roem of <b>both</b> teams.',
          ] },
          { table: [
            ['Cards and last trick', '88', '74'],
            ['Roem', '0', '20'],
            ['Together', '88', '94'],
            ['Written down', '0', '182'],
          ], heads: ['', 'Playing team', 'Other team'] },
          'Here the playing team won more than half of the 162 points, but the roem turned it around: 88 is less than 94. They are nat, and the others score 162 + 20 = 182.',
          { h: 'Pit' },
          'If the playing team wins <b>all eight tricks</b>, that’s a <b>pit</b>: 100 extra points, so 262 plus roem. All the points aren’t enough; it takes all the tricks. If the other team wins all eight, the playing team is simply nat, without the extra 100.',
          { h: 'The end of the game' },
          'A game is <b>16 deals</b>: each player deals four times. The team with the higher total wins. Equal totals are a draw.',
          { h: 'A card against the rules' },
          'Not following suit, not trumping or not going higher when you had to is called <b>verzaken</b>. An opponent who notices says so, and the play stops at once. The team at fault scores 0. The other team scores 162, plus 100, plus all the roem made so far.',
          { ul: [
            'It can’t be taken back once the card has been shown.',
            'It can’t be claimed any more once the last trick has been turned face down.',
            'If the accusation is wrong, the accusers’ team gets that same penalty.',
          ] },
        ],
      },
      {
        title: 'Settle It Before You Deal',
        text: [
          { h: 'Rotterdam rules' },
          'There is one difference, and it’s a big one: if you can’t follow suit, you must trump and go higher if you can, <b>even when your partner is winning the trick</b>. If you can’t go higher, you must still play a lower trump before any other suit. Everything else stays the same.',
          { h: 'Other ways to choose trumps' },
          { ul: [
            '<b>Utrecht, or compulsory:</b> the player on the dealer’s left always names trumps. Nobody passes.',
            '<b>Left of the dealer first:</b> as in this book, but that player speaks first, and must play if all four pass.',
            '<b>Turning a card:</b> a card from the unused ones gives the trump suit, and each player in turn plays or passes on it. Agree on what happens when all four pass.',
          ] },
          { h: 'Other changes' },
          'These only count if everyone agrees first:',
          { ul: [
            '<b>Every four of a kind is 100,</b> jacks as well, and 9s, 8s and 7s too. These are the federation’s values.',
            '<b>Counter-pit:</b> the other team also gets 100 extra for winning all eight tricks.',
            '<b>To 1500 points</b> instead of 16 deals.',
            '<b>Kraken:</b> an opponent may doubt the playing team and double the deal, and the playing team may double it again.',
          ] },
        ],
      },
    ],
  },
  fr: {
    title: 'Le klaverjas',
    subtitle: 'Le jeu des cafés néerlandais, où la moitié des points ne suffit pas.',
    lead: 'Nommez un atout, puis gagnez plus de la moitié des points avec votre partenaire. Sinon, l’autre équipe prend tout.',
    players: '4 en deux équipes',
    cards: '32 cartes, du 7 à l’as',
    goal: 'Le plus de points après 16 donnes',
    sections: [
      {
        title: 'Pour commencer',
        text: [
          'Aux Pays-Bas, on joue au klaverjas de deux grandes façons, celle d’Amsterdam et celle de Rotterdam. <b>Ce livret suit les règles d’Amsterdam.</b> La différence de Rotterdam est dans la dernière partie.',
          { h: 'Les cartes' },
          'Prenez un jeu de 32 cartes, ou un jeu de 52 sans les jokers ni les cartes du 2 au 6. Chaque couleur a huit cartes : as, roi, dame, valet, 10, 9, 8, 7.',
          { h: 'L’ordre et les points' },
          'À chaque donne, une couleur est atout. Dans cette couleur, le valet et le 9 passent en tête. Le valet d’atout s’appelle le <b>jas</b>, et le 9 d’atout le <b>nel</b>. Dans toutes les couleurs, le 10 bat le roi. Si vous jouez à la belote, vous êtes en terrain connu.',
          { cards: ['Jc!', '9c!', 'Ac', '10c', 'Kc', 'Qc', '8c', '7c'], caption: 'La couleur d’atout, de la plus forte à la plus faible' },
          { cards: ['Ah', '10h', 'Kh', 'Qh', 'Jh', '9h', '8h', '7h'], caption: 'Les trois autres couleurs, de la plus forte à la plus faible' },
          { table: [
            ['Valet', '20', '2'],
            ['9', '14', '0'],
            ['As', '11', '11'],
            ['10', '10', '10'],
            ['Roi', '4', '4'],
            ['Dame', '3', '3'],
            ['8, 7', '0', '0'],
          ], heads: ['Carte', 'Points à l’atout', 'Points ailleurs'] },
          'Les cartes font 152 points, et le dernier pli en rapporte 10 : <b>162 points</b> par donne.',
          { h: 'La donne' },
          'Les partenaires sont face à face. Choisissez le premier donneur comme vous voulez. Il mélange, et un adversaire coupe. Chacun reçoit 8 cartes, distribuées vers la gauche par trois, puis par deux, puis par trois. Après chaque donne, le joueur à la gauche du donneur devient donneur.',
        ],
      },
      {
        title: 'Choisir l’atout',
        text: [
          '<b>Le donneur parle en premier.</b> Il regarde ses cartes, puis passe, ou prend en nommant une couleur d’atout. S’il passe, le joueur à sa gauche a le même choix, et ainsi de suite autour de la table. Dès que quelqu’un nomme une couleur, elle est atout et on ne peut plus en changer.',
          'Si les quatre joueurs passent, le <b>donneur est obligé de prendre</b> et de nommer une couleur.',
          'Celui qui a nommé l’atout et son partenaire forment l’<b>équipe preneuse</b>. Elle doit gagner plus de la moitié des points.',
        ],
      },
      {
        title: 'Jouer les plis',
        text: [
          'Le joueur à la gauche du donneur entame le premier pli, quel que soit le preneur. Les autres jouent à leur tour une carte chacun, vers la gauche. Le plus fort atout gagne. Sans atout, c’est la plus forte carte de la couleur d’entame. Le gagnant entame le pli suivant. Il y a huit plis.',
          { h: 'Si l’entame n’est pas atout' },
          { ol: [
            '<b>Fournissez la couleur</b> si vous le pouvez. N’importe quelle carte de la couleur convient.',
            'Si vous ne le pouvez pas et qu’<b>un adversaire est maître</b> du pli, il faut couper si vous le pouvez. S’il y a déjà un atout sur la table, le vôtre doit être plus fort.',
            'Si vous ne le pouvez pas et que <b>votre partenaire est maître</b> du pli, jouez n’importe quelle carte : vous n’êtes pas obligé de couper.',
          ] },
          '<b>Interdit de sous-couper :</b> si le pli est déjà coupé et que vous ne pouvez ni fournir ni monter, jouez une autre couleur. On ne joue un atout plus faible que s’il ne reste que des atouts en main. Cela vaut même quand l’atout sur la table est celui de votre partenaire.',
          { h: 'Si l’entame est atout' },
          'Il faut jouer atout si vous en avez, et <b>monter</b> sur tous les atouts déjà joués dans le pli, même celui de votre partenaire. Si vous ne pouvez pas monter, jouez un atout plus faible. Si vous n’avez pas d’atout, jouez n’importe quelle carte.',
          { cards: ['Kd', 'Ad', '8c', '10c!'], caption: 'Atout trèfle, entame du roi de carreau. Le deuxième joueur prend avec l’as. Le troisième n’a pas de carreau et un adversaire est maître : il doit couper. Le quatrième n’a pas de carreau non plus : il doit monter s’il le peut.' },
        ],
      },
      {
        title: 'Le roem : des points en plus',
        text: [
          'Le roem (« gloire ») récompense des cartes réunies <b>dans un même pli</b>, peu importe qui les a jouées. Il revient à l’équipe qui gagne le pli.',
          { table: [
            ['Trois cartes qui se suivent dans une couleur', '20'],
            ['Quatre cartes qui se suivent dans une couleur', '50'],
            ['Roi et dame d’atout (stuk)', '20'],
            ['Quatre as, rois, dames ou 10', '100'],
            ['Quatre valets', '200'],
          ], heads: ['', 'Roem'] },
          'Pour les suites, toutes les couleurs gardent l’ordre ordinaire, même l’atout : as, roi, dame, valet, 10, 9, 8, 7. Les cartes peuvent tomber dans n’importe quel ordre. Quatre 9, quatre 8 ou quatre 7 ne valent rien.',
          { cards: ['Jh', 'Qh', '10h', 'Ah!'], caption: 'Cœur n’est pas atout. La dame, le valet et le 10 se suivent : 20 de roem pour l’as, qui gagne le pli, en plus de 2 + 3 + 10 + 11 = 26 points.' },
          'Le stuk s’ajoute à la suite. Trois atouts qui se suivent, avec le roi et la dame, font 20 + 20 = <b>40</b> ; quatre font 50 + 20 = <b>70</b>.',
          { cards: ['Qc', 'Kc', '9c', 'Jc!'], caption: 'Atout trèfle. Le roi, la dame et le valet se suivent, avec le stuk : 40 de roem. Chacun est monté sur la carte précédente, comme il le doit.' },
          { box: 'Annoncé ou perdu', text: ['L’équipe qui gagne le pli doit annoncer son roem avant de retourner le pli. Après, il est perdu. On n’est pas obligé de l’annoncer : si vous pensez perdre la donne, vous taire évite de gonfler le score des autres.'] },
        ],
      },
      {
        title: 'Compter et gagner',
        text: [
          'Après le huitième pli, chaque équipe additionne les cartes gagnées, 10 points pour le dernier pli et son roem. Puis on compare.',
          { ul: [
            '<b>L’équipe preneuse a plus</b> que l’autre : chaque équipe marque son total. Sans roem, il lui faut au moins 82 points.',
            '<b>L’équipe preneuse a autant ou moins :</b> elle est <b>nat</b> (« mouillée »). Elle marque 0, et l’autre équipe marque 162 plus le roem des <b>deux</b> équipes.',
          ] },
          { table: [
            ['Cartes et dernier pli', '88', '74'],
            ['Roem', '0', '20'],
            ['Ensemble', '88', '94'],
            ['Points marqués', '0', '182'],
          ], heads: ['', 'Équipe preneuse', 'Autre équipe'] },
          'Ici, l’équipe preneuse a gagné plus de la moitié des 162 points, mais le roem a tout renversé : 88, c’est moins que 94. Elle est nat, et les autres marquent 162 + 20 = 182.',
          { h: 'Le pit' },
          'Si l’équipe preneuse gagne <b>les huit plis</b>, c’est un <b>pit</b> : 100 points de plus, donc 262 plus le roem. Avoir tous les points ne suffit pas, il faut tous les plis. Si c’est l’autre équipe qui gagne les huit plis, l’équipe preneuse est simplement nat, sans les 100 points de plus.',
          { h: 'La fin de la partie' },
          'Une partie compte <b>16 donnes</b> : chacun donne quatre fois. L’équipe qui a le total le plus élevé gagne. À égalité, la partie est nulle.',
          { h: 'Une carte contre les règles' },
          'Ne pas fournir, ne pas couper ou ne pas monter alors qu’on le devait s’appelle <b>verzaken</b> (renoncer). L’adversaire qui le remarque le dit, et on arrête aussitôt de jouer. L’équipe fautive marque 0. L’autre marque 162, plus 100, plus tout le roem déjà fait.',
          { ul: [
            'On ne peut plus reprendre une carte une fois qu’elle a été montrée.',
            'On ne peut plus signaler la faute une fois le dernier pli retourné.',
            'Si l’accusation est fausse, c’est l’équipe qui accuse qui subit cette même pénalité.',
          ] },
        ],
      },
      {
        title: 'À décider avant de donner',
        text: [
          { h: 'Les règles de Rotterdam' },
          'Il y a une seule différence, mais de taille : si vous ne pouvez pas fournir, vous devez couper, et monter si vous le pouvez, <b>même quand votre partenaire est maître du pli</b>. Si vous ne pouvez pas monter, il faut quand même jouer un atout plus faible avant toute autre couleur. Le reste ne change pas.',
          { h: 'D’autres façons de choisir l’atout' },
          { ul: [
            '<b>Utrecht, ou l’atout obligé :</b> le joueur à la gauche du donneur nomme toujours l’atout. Personne ne passe.',
            '<b>La gauche du donneur d’abord :</b> comme dans ce livret, mais ce joueur parle en premier, et c’est lui qui doit prendre si les quatre passent.',
            '<b>La carte retournée :</b> une des cartes inutilisées donne la couleur d’atout, et chacun à son tour prend ou passe. Mettez-vous d’accord sur la suite si les quatre passent.',
          ] },
          { h: 'D’autres changements' },
          'Ils ne comptent que si tout le monde est d’accord avant :',
          { ul: [
            '<b>Tous les carrés à 100,</b> même celui de valets, et aussi ceux de 9, de 8 et de 7. Ce sont les valeurs de la fédération.',
            '<b>Le contre-pit :</b> l’autre équipe reçoit aussi 100 points de plus si elle gagne les huit plis.',
            '<b>En 1500 points</b> au lieu de 16 donnes.',
            '<b>Kraken :</b> un adversaire peut mettre en doute l’équipe preneuse et doubler la donne, et l’équipe preneuse peut la doubler encore.',
          ] },
        ],
      },
    ],
  },
}
