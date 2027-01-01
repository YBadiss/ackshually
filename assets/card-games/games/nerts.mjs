// Checked against: https://www.pagat.com/patience/nerts.html, https://en.wikipedia.org/wiki/Nerts,
//   the National Nertz Association's terms and rules (https://national-nertz-association.blogspot.com/2010/12)
//   No French source gives the full rules: the French is ours, from the same three.
// They differ on: a bonus for calling Nerts (none: pagat; 10 points: the Association, and "fairly common" in Wikipedia), the target (100:
//   pagat, Wikipedia; 150: the Association), sliding a card under a column (allowed with an empty space: pagat, and the Association too),
//   playing several cards at once to the middle (one at a time: pagat; allowed: the Association), and holding back the top Nerts card
//   (allowed: pagat; not allowed: the Association). We took pagat's; the bonus, the target and the penalty for a false call (the
//   Association's) are in the last section.
export default {
  game: 'Nerts',
  cover: ['Ah', '2h', '3h', '?', 'Ks'],
  en: {
    title: 'Nerts',
    subtitle: 'Solitaire, except that everyone is playing it at once, and shouting.',
    lead: 'Everybody plays at the same time, with no turns. Send your cards to the middle before the others do, and empty your Nerts pile.',
    players: '2 to 5, or 6 and more in pairs',
    cards: 'One 52-card deck each, with different backs',
    goal: '100 points, over several rounds',
    sections: [
      {
        title: 'Setting Up',
        text: [
          'Each player needs their own deck, without jokers. <b>Every deck must have a different back,</b> because the cards get mixed and you sort them by their backs at the end.',
          'The ace is the lowest card, then 2, 3 and so on up to the jack, queen and king. Sit around a table with room in the middle for everybody.',
          { ol: [
            'Shuffle your deck.',
            'Deal yourself a pile of <b>13 cards</b>: 12 face down, then one face up on top. This is your <b>Nerts pile</b>.',
            'Next to it, lay <b>4 cards face up</b>, side by side. Each one starts a <b>column</b>.',
            'Hold your other 35 cards face down. They are your <b>stock</b>.',
          ] },
          { cards: ['8d', '|', 'Js', '5h', '10c', 'Ad'], caption: 'The top of your Nerts pile, then your four columns' },
          'The middle of the table is empty for now. It belongs to everyone. When all are ready, someone says “go”, and everybody starts at once.',
        ],
      },
      {
        title: 'Playing',
        text: [
          'There are no turns. Play as fast as you like, or wait if you prefer: you never have to play a card.',
          { h: 'The middle: up from the ace' },
          'Any ace you can play starts a new pile in the middle. Then anyone can add to any pile, <b>in the same suit and in order</b>: the 2, the 3, and so on to the king. The cards come from all the players’ decks. When a king completes a pile, turn it over and set it aside.',
          { cards: ['Ad', '2d', '3d'], caption: 'A pile of diamonds in the middle. Next comes the 4 of diamonds, from anyone' },
          { h: 'Your columns: down, in alternating colors' },
          'On your own four columns, build <b>downwards</b>, a red card on a black one and a black card on a red one. Overlap the cards so that you can see them all.',
          { cards: ['10c', '9h', '8s'], caption: 'A column. A red 7 can go on it next' },
          { ul: [
            'You can move a card from one of your columns to another, with all the cards that lie on it, if it fits there.',
            'Any card you can play may fill an empty column: the top card of your Nerts pile, the top card of your waste pile, or cards from another column.',
            'If you have an empty column, you may also slip a card <b>under</b> a column instead, if it is one higher than the first card there and of the other color.',
          ] },
          { h: 'Your Nerts pile' },
          'Its top card can go to the middle or onto one of your columns. Then turn up the next one. Emptying this pile is your main task.',
          { h: 'Your stock' },
          'Turn over <b>three cards at a time</b> from your stock, as one packet, onto a face-up waste pile. Don’t change their order. Only the top card of the waste pile can be played, and when it’s gone, the one below it.',
          'With only one or two cards left in your stock, turn those over. Then turn your whole waste pile face down, without shuffling, and begin again.',
        ],
      },
      {
        title: 'Fair Play',
        text: [
          { table: [
            ['To the middle', 'Top card of your Nerts pile, top card of your waste pile, last card of a column'],
            ['To a column', 'The same cards, or part of another of your columns'],
            ['Onto your Nerts pile', 'Nothing, ever'],
          ], heads: ['Where', 'Which cards'] },
          'And three rules for everyone:',
          { ul: [
            'Move cards with <b>one hand</b> only. The other may hold your stock.',
            'Move <b>one card at a time</b>, except when you move part of a column to another column.',
            'Never touch another player’s cards, and never take a card back out of the middle.',
          ] },
          { h: 'Two cards for the same place' },
          'The card that got there first stays. That is the lower one. The other player puts theirs back where it came from. If you really can’t tell, both cards stay, and the pile goes on from there.',
          { h: 'Everybody is stuck' },
          'If you are stuck but others can still play, you wait. If nobody can play, or wants to, everyone turns their waste pile back into a stock, moves its <b>top card to the bottom</b>, and play starts again. If nobody can play whatever they do, the round ends and you count as usual.',
        ],
      },
      {
        title: 'Nerts! And the Points',
        text: [
          'When your Nerts pile is empty, you may shout <b>“Nerts!”</b> The round stops at once. A card already on its way may still land, but nothing else moves.',
          'You don’t have to call straight away. You can go on playing to score more, if you dare: someone else may call first.',
          { h: 'The count' },
          'Gather the cards in the middle and sort them by their backs.',
          { table: [
            ['Each of your cards in the middle', 'Plus 1'],
            ['Each card left in your Nerts pile', 'Minus 2'],
          ], heads: ['', 'Points'] },
          'Cards in your columns, your stock and your waste pile count for nothing.',
          { table: [
            ['Ana, who called', '14', '0', '14'],
            ['Ben', '21', '3', '21 − 6 = 15'],
            ['Chloe', '9', '6', '9 − 12 = −3'],
          ], heads: ['', 'In the middle', 'In the Nerts pile', 'Score'] },
          'Ana stopped the round, but Ben scored the most. Calling doesn’t win by itself, and a score can be below zero.',
          { h: 'Winning' },
          'Take back your own cards, shuffle, and play another round. The game ends after the round in which someone reaches <b>100 points</b>. The highest total wins. If it’s a tie, play another round.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        text: [
          'Nerts is also called Nertz, Pounce or Racing Demon, and each name comes with its own habits. These are common, but they only count if everyone agrees first:',
          { ul: [
            '<b>A bonus for calling:</b> 10 points for the player who calls Nerts. Some give 25.',
            '<b>A false call:</b> 10 points off for calling with cards still in your Nerts pile. The round goes on.',
            '<b>A longer game:</b> to 150 points.',
            '<b>A shorter pile:</b> 11 or 12 cards in the Nerts pile, instead of 13.',
            '<b>One by one:</b> turn over the stock one card at a time, not three.',
            '<b>Jokers:</b> two per deck, for any card you like. Say which card it is before you play it to the middle.',
          ] },
          { h: 'In pairs' },
          'From six players up, form pairs. Partners sit next to each other and share one deck, one Nerts pile, four columns and one score. Often one of them turns over the stock while the other watches the Nerts pile.',
        ],
      },
    ],
  },
  fr: {
    title: 'Nerts',
    subtitle: 'Une réussite, sauf que tout le monde la fait en même temps, et en criant.',
    lead: 'Tout le monde joue en même temps, sans attendre son tour. Envoyez vos cartes au milieu avant les autres, et videz votre pile Nerts.',
    players: '2 à 5, ou 6 et plus par paires',
    cards: 'Un jeu de 52 cartes chacun, à dos différents',
    goal: '100 points, en plusieurs manches',
    sections: [
      {
        title: 'Pour commencer',
        text: [
          'Chaque joueur a son propre jeu de 52 cartes, sans les jokers. <b>Tous les jeux doivent avoir des dos différents :</b> les cartes se mélangent, et c’est au dos qu’on les trie à la fin.',
          'L’as est la plus petite carte, puis viennent le 2, le 3, et ainsi de suite jusqu’au valet, à la dame et au roi. Installez-vous autour d’une table, avec de la place au milieu pour tout le monde.',
          { ol: [
            'Mélangez votre jeu.',
            'Faites devant vous une pile de <b>13 cartes</b> : 12 face cachée, puis une face visible sur le dessus. C’est votre <b>pile Nerts</b>.',
            'À côté, posez <b>4 cartes face visible</b>, l’une à côté de l’autre. Chacune commence une <b>colonne</b>.',
            'Gardez en main vos 35 autres cartes, face cachée. C’est votre <b>talon</b>.',
          ] },
          { cards: ['8d', '|', 'Js', '5h', '10c', 'Ad'], caption: 'Le dessus de votre pile Nerts, puis vos quatre colonnes' },
          'Le milieu de la table est vide pour l’instant. Il est à tout le monde. Quand chacun est prêt, quelqu’un dit « partez », et tous commencent en même temps.',
        ],
      },
      {
        title: 'Le jeu',
        text: [
          'Il n’y a pas de tours. Jouez aussi vite que vous voulez, ou attendez si vous préférez : on n’est jamais obligé de jouer une carte.',
          { h: 'Au milieu : en montant, à partir de l’as' },
          'Chaque as que vous pouvez jouer commence une nouvelle pile au milieu. Ensuite, n’importe qui peut compléter n’importe quelle pile, <b>dans la même couleur et dans l’ordre</b> : le 2, le 3, et ainsi de suite jusqu’au roi. Les cartes viennent des jeux de tous les joueurs. Quand un roi termine une pile, retournez-la et mettez-la de côté.',
          { cards: ['Ad', '2d', '3d'], caption: 'Une pile de carreaux au milieu. Il faut maintenant le 4 de carreau, de n’importe qui' },
          { h: 'Vos colonnes : en descendant, rouge sur noir' },
          'Sur vos quatre colonnes, posez les cartes <b>en descendant</b>, une rouge sur une noire et une noire sur une rouge. Faites-les se chevaucher pour qu’on les voie toutes.',
          { cards: ['10c', '9h', '8s'], caption: 'Une colonne. On peut maintenant y poser un 7 rouge' },
          { ul: [
            'Vous pouvez déplacer une carte d’une de vos colonnes à une autre, avec toutes celles qui sont posées dessus, si elle y va.',
            'Une colonne vide peut recevoir n’importe quelle carte jouable : celle du dessus de la pile Nerts, celle du dessus de la défausse, ou des cartes d’une autre colonne.',
            'Si vous avez une colonne vide, vous pouvez aussi glisser une carte <b>sous</b> une autre colonne, si elle vaut un de plus que la première carte et qu’elle est de l’autre teinte, rouge ou noire.',
          ] },
          { h: 'Votre pile Nerts' },
          'La carte du dessus peut aller au milieu ou sur une de vos colonnes. Retournez alors la suivante. Vider cette pile est votre premier objectif.',
          { h: 'Votre talon' },
          'Retournez les cartes du talon <b>trois par trois</b>, en un seul paquet, sur une défausse face visible. Ne changez pas leur ordre. Seule la carte du dessus de la défausse est jouable, puis, quand elle est partie, celle d’en dessous.',
          'S’il ne reste qu’une ou deux cartes dans le talon, retournez-les. Puis retournez toute la défausse face cachée, sans mélanger, et recommencez.',
        ],
      },
      {
        title: 'Ce qui est permis',
        text: [
          { table: [
            ['Au milieu', 'Le dessus de la pile Nerts, le dessus de la défausse, la dernière carte d’une colonne'],
            ['Sur une colonne', 'Les mêmes cartes, ou une partie d’une autre de vos colonnes'],
            ['Sur la pile Nerts', 'Rien, jamais'],
          ], heads: ['Où', 'Quelles cartes'] },
          'Et trois règles pour tous :',
          { ul: [
            'Déplacez les cartes d’<b>une seule main</b>. L’autre peut tenir le talon.',
            'Déplacez <b>une carte à la fois</b>, sauf quand vous passez une partie d’une colonne sur une autre.',
            'Ne touchez jamais aux cartes d’un autre joueur, et ne reprenez jamais une carte du milieu.',
          ] },
          { h: 'Deux cartes pour la même place' },
          'La première arrivée reste : c’est celle du dessous. L’autre joueur remet la sienne d’où elle vient. Si l’on ne peut vraiment pas savoir, les deux cartes restent, et la pile continue à partir de là.',
          { h: 'Tout le monde est bloqué' },
          'Si vous êtes bloqué mais que d’autres peuvent encore jouer, vous attendez. Si personne ne peut ou ne veut plus jouer, chacun refait un talon de sa défausse, met <b>la carte du dessus en dessous</b>, et l’on reprend. Si plus personne ne peut jouer quoi qu’on fasse, la manche s’arrête et l’on compte comme d’habitude.',
        ],
      },
      {
        title: 'Nerts ! Et les points',
        text: [
          'Quand votre pile Nerts est vide, vous pouvez crier <b>« Nerts ! »</b> La manche s’arrête aussitôt. Une carte déjà en route peut encore se poser, mais plus rien d’autre ne bouge.',
          'Rien ne vous oblige à crier tout de suite. Vous pouvez continuer pour marquer plus, si vous l’osez : un autre criera peut-être avant vous.',
          { h: 'Le décompte' },
          'Rassemblez les cartes du milieu et triez-les d’après leur dos.',
          { table: [
            ['Chacune de vos cartes au milieu', 'Plus 1'],
            ['Chaque carte qui reste dans votre pile Nerts', 'Moins 2'],
          ], heads: ['', 'Points'] },
          'Les cartes de vos colonnes, du talon et de la défausse ne comptent pas.',
          { table: [
            ['Ana, qui a crié', '14', '0', '14'],
            ['Ben', '21', '3', '21 − 6 = 15'],
            ['Chloé', '9', '6', '9 − 12 = −3'],
          ], heads: ['', 'Au milieu', 'Dans la pile Nerts', 'Score'] },
          'Ana a arrêté la manche, mais c’est Ben qui marque le plus. Crier ne suffit pas pour gagner, et un score peut passer sous zéro.',
          { h: 'Gagner' },
          'Reprenez vos cartes, mélangez, et jouez une autre manche. La partie se termine après la manche où quelqu’un atteint <b>100 points</b>. Le total le plus élevé gagne. En cas d’égalité, on joue une manche de plus.',
        ],
      },
      {
        title: 'À décider avant de donner',
        newPage: true,
        text: [
          'Le Nerts s’appelle aussi Nertz, Pounce ou Racing Demon, et chaque nom a ses habitudes. Ces règles sont courantes, mais ne comptent que si tout le monde est d’accord avant :',
          { ul: [
            '<b>Une prime pour le cri :</b> 10 points pour celui qui crie « Nerts ! ». Certains en donnent 25.',
            '<b>Le faux cri :</b> 10 points de moins pour qui crie alors que sa pile Nerts n’est pas vide. La manche continue.',
            '<b>Une partie plus longue :</b> en 150 points.',
            '<b>Une pile plus courte :</b> 11 ou 12 cartes dans la pile Nerts, au lieu de 13.',
            '<b>Une par une :</b> retournez les cartes du talon une à une, et non trois par trois.',
            '<b>Les jokers :</b> deux par jeu, pour remplacer la carte de votre choix. Dites laquelle avant de le poser au milieu.',
          ] },
          { h: 'Par paires' },
          'À partir de six joueurs, formez des équipes de deux. Les partenaires sont côte à côte et partagent un jeu, une pile Nerts, quatre colonnes et un score. Souvent, l’un retourne le talon pendant que l’autre surveille la pile Nerts.',
        ],
      },
    ],
  },
}
