// The two languages follow two different games, each the best documented one where that language is spoken.
// English: the Australian game (43 cards, one joker, a kitty of 3, misère). https://www.pagat.com/euchre/500.html, https://en.wikipedia.org/wiki/500_(card_game)
//   They differ on: the joker in no trumps (the contractor may give it a suit, and its lead is limited: pagat; led at any time as any suit:
//   Wikipedia), and bidding again after a pass. Pagat's main version is ours. The American game is in the last section.
// French: the Quebec game (46 cards, two jokers, a kitty of 6, one bid each). The FADOQ's rules ("Règlements officiels" 2014, fadoq.ca 500.pdf, and
//   "Jeux en tête" 2017), "French Canadian variation" in en.wikipedia, "Canadian Five Hundred" in pagat.
//   They differ on a failed contract: the bidders lose its value (FADOQ 2014), or the other team gains it (FADOQ 2017, Wikipedia: ours). The FADOQ
//   plays 8 deals; the 1000-point target is Wikipedia's. The FADOQ has no misère (nulot): it is in the last section. The 2014 table has 10 hearts
//   at 200, a misprint: 500 in 2017. A hand left with only jokers in no trumps isn't covered: we let them be led.
export default {
  game: 'Five Hundred',
  cover: ['*', 'Jh', 'Jd', 'Ah', 'Kh'],
  en: {
    title: 'Five Hundred',
    subtitle: 'For four players who like to promise more tricks than they have.',
    lead: 'This is the game as Australia and New Zealand play it: bid for the right to choose trumps, pick up three extra cards, then keep your promise. The jacks rule, and the joker rules the jacks.',
    players: '4, in two teams',
    cards: '43 cards, one a joker',
    goal: '500 points, on a bid of your own',
    sections: [
      {
        title: 'Setting Up',
        text: [
          'Partners sit opposite each other. Everything goes to the left (clockwise).',
          { h: 'The cards' },
          'From a standard deck, take out the 2s and 3s of every suit, and the two black 4s. Add one joker. That leaves 43 cards: the red suits go down to the 4, the black suits to the 5.',
          'In a plain suit, the order is ace (high), king, queen, jack, 10 and so on down. In the <b>trump suit</b>, three cards go to the top:',
          { ul: [
            'The <b>joker</b>, the highest of all.',
            'The <b>right bower</b>: the jack of trumps.',
            'The <b>left bower</b>: the other jack of the same color.',
          ] },
          { cards: ['*', 'Jh', 'Jd', 'Ah', 'Kh', 'Qh', '10h'], caption: 'When hearts are trumps, from the top. Then 9, 8, 7, 6, 5, 4' },
          'The joker and the left bower are trumps in every way. When hearts are trumps, the jack of diamonds is a heart: it must follow when hearts are led, and can’t follow diamonds.',
          { h: 'The deal' },
          { ol: [
            'Choose the first dealer at random. The dealer shuffles and another player cuts.',
            'The dealer gives each player 10 cards, in rounds of 3, 4 and 3. After each round, one card goes face down in the middle.',
            'Those 3 cards are the <b>kitty</b>. Nobody looks at them.',
          ] },
          'After each deal, the player on the dealer’s left becomes the dealer.',
        ],
      },
      {
        title: 'Bidding',
        text: [
          'A bid says how many of the ten tricks your team will win, at least six, and what will be trumps: “seven diamonds”, or “eight no trumps”. The player on the dealer’s left speaks first.',
          { ul: [
            'In turn, bid or pass. Once you pass, you’re out of the bidding.',
            'Each bid must be higher than the last: more tricks, or the same number in a higher suit.',
            'From lowest to highest: spades, clubs, diamonds, hearts, no trumps.',
            'The bidding goes around until all but one have passed. The last bid is the <b>contract</b>, and its bidder is the <b>contractor</b>.',
            'If all four pass at once, throw the cards in. The next dealer deals.',
          ] },
          { h: 'What each bid is worth' },
          { table: [
            ['6 tricks', '40', '60', '80', '100', '120'],
            ['7 tricks', '140', '160', '180', '200', '220'],
            ['8 tricks', '240', '260', '280', '300', '320'],
            ['9 tricks', '340', '360', '380', '400', '420'],
            ['10 tricks', '440', '460', '480', '500', '520'],
          ], heads: ['', 'Spades', 'Clubs', 'Diamonds', 'Hearts', 'No trumps'] },
          { h: 'Misère: winning nothing' },
          { table: [['Misère', '250'], ['Open misère', '500']] },
          '<b>Misère</b> is a promise to lose all ten tricks, playing alone, with no trumps. You can only bid it after someone has bid seven. It beats any bid of seven, and any bid of eight beats it.',
          '<b>Open misère</b> is the same with your cards face up on the table after the first trick. You may bid it at any time, even first. It beats ten diamonds and everything below. Only ten hearts and ten no trumps beat it.',
        ],
      },
      {
        title: 'Playing',
        text: [
          { ol: [
            'The contractor picks up the kitty without showing it, then puts any 3 cards face down. They can be cards from the kitty.',
            'In a misère, the contractor’s partner puts their cards face down and sits out.',
            'The contractor leads the first trick.',
          ] },
          'In each trick:',
          { ul: [
            'You must <b>follow suit</b> if you can. If you can’t, play any card. You never have to trump.',
            'The highest trump wins. With no trumps in the trick, the highest card of the suit led wins.',
            'The winner leads the next trick.',
          ] },
          { h: 'The joker without trumps' },
          'With a trump suit, the joker is simply the highest trump. In no trumps and in both misères, it works like this:',
          { ul: [
            '<b>A contractor who holds the joker</b> may give it a suit before leading to the first trick. It is then the highest card of that suit, for the whole deal.',
            '<b>Otherwise it has no suit.</b> It wins any trick it is played to, but you may only play it on someone else’s lead if you have no card of the suit led.',
            'In no trumps, you don’t have to play it then. In a misère, you do.',
            'To <b>lead</b> it, name a suit that has not been led yet in this deal. The others must follow that suit if they can. Once all four suits have been led, the joker can only be led to the last trick.',
          ] },
          { box: 'A misère with the joker', text: ['If you play a misère and keep the joker, give it a suit. A joker with no suit wins its trick, and your misère is lost.'] },
        ],
      },
      {
        title: 'Scoring',
        text: [
          { table: [
            ['Contract made', 'The contractor’s team scores its value. Extra tricks score nothing.'],
            ['All ten tricks won', 'If the contract was worth less than 250, the team scores 250 instead.'],
            ['Contract missed', 'The contractor’s team loses its value.'],
            ['The other team', '10 points for every trick it wins, whether the contract is made or not.'],
            ['Misère', 'Plus or minus 250. Open misère: plus or minus 500. The other team scores nothing.'],
          ] },
          'Scores can go below zero.',
          { box: 'An example', text: ['You bid eight clubs, worth 260, and your team wins seven tricks. You lose 260 points. The other team won three tricks and scores 30.'] },
          { h: 'Winning' },
          'A team wins when a contract it has <b>made</b> brings it to <b>500 points or more</b>. Reaching 500 with the 10 points for tricks is not enough: play on until a team wins with a contract.',
          'A team that falls to <b>minus 500 or lower</b> loses at once. Australians call this going out backwards.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        newPage: true,
        text: [
          'There is no official rulebook for Five Hundred. These are common, but they only count if everyone agrees first:',
          { ul: [
            '<b>The joker in no trumps:</b> the contractor can’t give it a suit, or it may be led at any time as any suit, or it can’t stand for a suit you have already failed to follow.',
            '<b>Misère:</b> not allowed at all, allowed without a bid of seven, or ranked just above eight spades. Some put open misère above ten no trumps.',
            '<b>Bidding again:</b> you may come back into the bidding after a pass, or the winner may raise their own bid.',
            '<b>No slam bonus:</b> ten tricks score only the contract.',
            '<b>Stuck at 490:</b> a team at 490 scores nothing more for tricks against a contract.',
            '<b>The American game:</b> one round of bidding, one bid each. Misère is called nullo and ranks between eight spades and eight clubs. The joker never takes a suit in advance. A team may reach 500 with its 10 points for tricks. If both teams get there in the same deal, the contractor’s team wins.',
            '<b>Other numbers:</b> with three, take out everything below the 7 and play each for yourself, two against the contractor. With six, you need the special 63-card deck.',
          ] },
        ],
      },
    ],
  },
  fr: {
    title: 'Le 500',
    subtitle: 'Pour quatre joueurs, deux jokers, et des promesses un peu trop grandes.',
    lead: 'Voici le 500 comme on le joue au Québec : on mise pour choisir l’atout, on ramasse six cartes de plus, puis il faut tenir parole. Les valets commandent, et les jokers commandent aux valets.',
    players: '4, en deux équipes',
    cards: '46 cartes, dont 2 jokers',
    goal: '1000 points, en plusieurs donnes',
    sections: [
      {
        title: 'Pour commencer',
        text: [
          'Les partenaires sont face à face. Tout se fait vers la gauche, dans le sens des aiguilles d’une montre.',
          { h: 'Les cartes' },
          'Prenez un jeu de 54 cartes et enlevez les 2 et les 3. Il reste 46 cartes : du 4 à l’as dans chaque couleur, et deux jokers différents, les « bonshommes ». Le blanc, <b>la blanche</b>, est le plus fort. Si vos jokers se ressemblent, faites une marque sur l’un des deux.',
          'Hors atout, l’ordre est : as (le plus fort), roi, dame, valet, 10, et ainsi de suite jusqu’au 4. À l’<b>atout</b>, quatre cartes passent en tête :',
          { ul: [
            '<b>La blanche</b>, la plus forte de toutes.',
            '<b>L’autre joker.</b>',
            '<b>Le gros bar :</b> le valet d’atout.',
            '<b>Le petit bar :</b> l’autre valet de la même teinte (rouge ou noire).',
          ] },
          { cards: ['*', '*', 'Jh', 'Jd', 'Ah', 'Kh', 'Qh', '10h'], caption: 'À l’atout cœur, en partant de la blanche. Puis 9, 8, 7, 6, 5, 4' },
          'Les jokers et le petit bar sont des atouts à part entière. À l’atout cœur, le valet de carreau est un cœur : il fournit quand on demande cœur, et ne peut pas fournir à carreau.',
          { h: 'La donne' },
          { ol: [
            'Chacun pige une carte. La plus faible donne en premier. Égalité pour la plus faible : ceux-là recommencent.',
            'Le donneur mélange et fait couper le joueur à sa droite.',
            'Il donne 3 cartes à chacun, puis 2, puis 3, puis 2. Après chacun des trois premiers tours, il pose 2 cartes face cachée au milieu.',
          ] },
          'Chacun a 10 cartes. Les 6 du milieu forment <b>la mise</b> (aussi appelée la veuve, la chatte ou le kitty). Personne ne la regarde. Si quelqu’un la voit avant les annonces, ou si une carte se retourne, le même donneur recommence.',
          'Après chaque donne, le joueur à la gauche du donneur donne à son tour.',
        ],
      },
      {
        title: 'Les annonces',
        text: [
          'Une annonce dit combien des dix levées votre équipe va faire, au moins six, et quel sera l’atout : « sept carreau », ou « huit sans atout ». Le joueur à la gauche du donneur parle le premier, le donneur le dernier.',
          { ul: [
            'Chacun parle <b>une seule fois</b> : il annonce ou il passe.',
            'Chaque annonce doit être plus haute que la précédente : plus de levées, ou autant de levées dans une couleur plus haute.',
            'De la plus basse à la plus haute : pique, trèfle, carreau, cœur, sans atout.',
            'L’annonce la plus haute devient le <b>contrat</b>, et son joueur le <b>preneur</b>.',
            'Si les quatre joueurs passent, le même donneur redonne.',
          ] },
          { h: 'Ce que vaut chaque annonce' },
          { table: [
            ['6 levées', '40', '60', '80', '100', '120'],
            ['7 levées', '140', '160', '180', '200', '220'],
            ['8 levées', '240', '260', '280', '300', '320'],
            ['9 levées', '340', '360', '380', '400', '420'],
            ['10 levées', '440', '460', '480', '500', '520'],
          ], heads: ['', 'Pique', 'Trèfle', 'Carreau', 'Cœur', 'Sans atout'] },
          { box: 'Deux jokers en main', text: ['Si vous avez les deux jokers, vous n’avez pas le droit de passer ni de rester discret : vous devez annoncer au moins huit levées.'] },
        ],
      },
      {
        title: 'Le jeu',
        text: [
          { ol: [
            'Le preneur ajoute les 6 cartes de la mise à sa main, sans les montrer.',
            'Il écarte 6 cartes, face cachée. Il peut garder toute la mise, une partie, ou rien.',
            'Il entame la première levée.',
          ] },
          'Une seule carte se montre : si le contrat est de six ou de sept, que le preneur avait un joker et qu’il trouve l’autre dans la mise, il le montre à tous. On sait ainsi qu’il n’a pas caché deux jokers pendant les annonces.',
          { ul: [
            'Vous devez <b>fournir la couleur demandée</b> si vous le pouvez. Sinon, jouez ce que vous voulez. On n’est jamais obligé de couper.',
            'L’atout le plus fort gagne la levée. Sans atout dans la levée, c’est la carte la plus forte de la couleur demandée.',
            'Celui qui gagne la levée entame la suivante. On joue toujours les dix levées.',
          ] },
          { h: 'Les jokers à sans atout' },
          'Quand il y a un atout, les jokers sont simplement les deux plus gros atouts. À sans atout, ils n’ont pas de couleur et battent toutes les autres cartes ; la blanche bat l’autre.',
          { ul: [
            'Sur l’entame d’un autre, vous ne pouvez jouer un joker que si vous n’avez pas la couleur demandée. Vous n’y êtes pas obligé.',
            'Si vous entamez d’un joker, nommez une couleur : les autres doivent la fournir s’ils le peuvent. Cette couleur doit <b>avoir déjà été entamée</b> dans la donne. La première fois, il faut partir avec une vraie carte.',
            'S’il ne vous reste que des jokers, entamez et demandez la couleur que vous voulez.',
          ] },
          { h: 'En cas d’erreur' },
          { ul: [
            '<b>Une carte montrée par erreur</b> (jouée avant son tour, tombée, ou deux cartes à la fois) reste visible sur la table. Son joueur doit la jouer dès que la règle le permet. En attendant, son partenaire ne peut pas entamer dans cette couleur.',
            '<b>Oublier de fournir</b> arrête la donne. Si c’est l’équipe du preneur, son contrat est annulé et l’autre équipe marque 100 points. Si c’est l’autre équipe, le preneur marque son contrat, plus 100 points.',
          ] },
        ],
      },
      {
        title: 'Les points',
        text: [
          { table: [
            ['Contrat réussi', 'L’équipe du preneur marque la valeur du contrat. Les levées en plus ne rapportent rien.'],
            ['Contrat chuté', 'L’équipe du preneur ne marque rien. L’autre équipe marque la valeur du contrat.'],
            ['Dans tous les cas', 'L’autre équipe marque aussi 10 points pour chaque levée qu’elle a faite.'],
          ] },
          'On ne retire jamais de points : un score ne descend pas.',
          { box: 'Un exemple', text: ['Vous annoncez huit trèfle, qui vaut 260, et votre équipe fait sept levées. Vous ne marquez rien. L’autre équipe marque 260 points, plus 30 pour ses trois levées : 290.'] },
          { h: 'Gagner' },
          'La première équipe à <b>1000 points ou plus</b> à la fin d’une donne gagne. Si les deux y arrivent dans la même donne, c’est l’équipe du preneur qui gagne.',
        ],
      },
      {
        title: 'À décider avant de donner',
        newPage: true,
        text: [
          'Le 500 change d’une famille à l’autre. Ces règles sont courantes, mais ne comptent que si tout le monde est d’accord avant :',
          { ul: [
            '<b>La longueur de la partie :</b> en 500 points, ou en 8 donnes, comme dans les tournois de la FADOQ : le plus haut total gagne.',
            '<b>Un contrat chuté se retire :</b> l’équipe du preneur perd sa valeur, et peut passer sous zéro. L’autre équipe ne marque que ses 10 points par levée.',
            '<b>Le nulot, ou la misère :</b> le preneur promet de ne faire aucune levée. Le petit nulot vaut 500 points, et il faut au moins huit sans atout pour le battre. Le gros nulot, cartes étalées sur la table, vaut 1000 points, et seul dix sans atout le bat.',
            '<b>Sans obligation :</b> deux jokers en main ne forcent pas à annoncer.',
            '<b>Une carte de la mise visible :</b> la dernière carte posée dans la mise est retournée devant tout le monde.',
            '<b>Le 500 australien :</b> 43 cartes, un seul joker, une mise de 3 cartes, et des annonces qui continuent jusqu’à ce que trois joueurs passent. La partie est en 500 points.',
          ] },
        ],
      },
    ],
  },
}
