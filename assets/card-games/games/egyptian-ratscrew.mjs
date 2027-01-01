// Checked against. English: https://en.wikipedia.org/wiki/Egyptian_Ratscrew, https://en.wikibooks.org/wiki/Card_Games/Egyptian_Ratscrew,
//   https://bicyclecards.com/rules/egyptian-rat-screw, and https://www.pagat.com/war/beggar_my_neighbour.html for paying the court cards.
// French: https://fr.wikipedia.org/wiki/Bataille_corse, the Cartamundi France leaflet
//   (https://cartamundi.fr/app/uploads/2018/06/729730_notice_BATAILLES.pdf), https://www.regles-du-jeu.net/regles-de-la-bataille-corse/,
//   https://regles2jeux.fr/regle-de-la-bataille-corse/ (read on web.archive.org)
// The two languages differ on purpose, each following its country's most played version:
//   English: 52 cards, slap doubles and sandwiches, a wrong slap costs one card (Wikibooks; Bicycle says one or two).
//   French: 54 cards, a joker asks for 5 tries (Cartamundi, Wikipedia, regles2jeux; regles-du-jeu.net plays without jokers), slap doubles
//   only (the sandwich is a variant in three of the four sources), a wrong slap costs two cards (Wikipedia says two or three,
//   regles2jeux three, regles-du-jeu.net one or two).
// Running out in the middle of a challenge: the next player plays the tries that are left (both Wikipedias); regles2jeux has the
//   player draw from their neighbour instead.
// The sources leave open what happens when a slap comes after the last try: we let the pile be slapped until it's picked up.
export default {
  game: 'Egyptian Ratscrew',
  cover: ['Jc', '7s', '7d', 'Kh', 'Ac'],
  en: {
    title: 'Egyptian Ratscrew',
    subtitle: 'No thinking, no looking, and please take off your rings.',
    lead: 'Flip cards onto a pile. When two match, slap it before anyone else does. Win every card in the deck.',
    players: '2 or more, best with 3 to 6',
    cards: '52 cards, no jokers',
    goal: 'Have all the cards',
    sections: [
      {
        title: 'Setting Up',
        text: [
          { ol: [
            'Sit where everyone can reach the middle of the table. Take off rings.',
            'The dealer shuffles and deals out the whole deck, one card at a time, face down. It doesn’t matter if some players get one card more.',
            'Everyone squares their cards into a face-down stack. <b>Nobody looks at their cards</b> or changes their order.',
          ] },
          'Suits never matter. Jacks, queens, kings and aces are <b>challenge cards</b>. The 2 to 10 are ordinary cards.',
          'The player on the dealer’s left starts, and turns go clockwise.',
        ],
      },
      {
        title: 'Playing',
        text: [
          { h: 'Your turn' },
          'Take the top card of your stack and put it face up on the pile in the middle. Turn it <b>away from you</b>, so that you aren’t the first to see it. Then take your hand away from the pile.',
          'While only ordinary cards come out, each player plays one card and the turn passes on.',
          { h: 'Challenges' },
          'When someone plays a challenge card, the next player has to answer with a challenge card of their own. They get only a few tries, and play them one card at a time:',
          { table: [['Ace', '4 tries'], ['King', '3 tries'], ['Queen', '2 tries'], ['Jack', '1 try']], heads: ['Card played', 'The next player gets'] },
          'This can end in two ways:',
          { ul: [
            '<b>A challenge card comes out:</b> stop there. The player after you must now answer your card, with the tries it gives.',
            '<b>No challenge card after the last try:</b> the player who played the last challenge card takes the whole pile.',
          ] },
          { cards: ['Qh', '|', '6c', 'Jd!', '|', '9s'], caption: 'Queen: two tries. The second is a jack: one try for the next player. A 9: the jack wins the pile' },
          'Whoever takes the pile turns it face down and puts it <b>under</b> their stack, without shuffling. Then they play the first card of the next pile.',
        ],
      },
      {
        title: 'Slapping',
        text: [
          'Anyone may slap the pile, whoever’s turn it is, when the last cards played make one of these:',
          { cards: ['7s!', '7d!', '|', '4c!', '9h', '4d!'], caption: 'A double, and a sandwich' },
          { ul: [
            '<b>A double:</b> two cards of the same rank, one right after the other.',
            '<b>A sandwich:</b> two cards of the same rank with exactly one other card between them.',
          ] },
          'The first hand on the pile <b>takes it all</b>, puts it under their stack, and starts the next pile.',
          { box: 'A slap beats a challenge', text: ['You can slap in the middle of a challenge, even after the last try, until someone has picked up the pile. A good slap wins, whoever the challenge would have given the pile to.'] },
          { h: 'Too late' },
          'A double or a sandwich counts only while it is on top. Once another card has been played on it, the chance is gone. If nobody slaps, play goes on as usual, and a challenge card still has to be answered.',
          { h: 'Who was first?' },
          'Look at the hands on the pile: the lowest one, touching the cards, wins. If two hands both touch the cards, the one covering more of them wins.',
          'Keep your hand away from the pile until you slap. Hovering over it is not allowed.',
          { h: 'A wrong slap' },
          'If you slap when there is no double and no sandwich, put the top card of your stack face up <b>at the bottom</b> of the pile. It doesn’t count for doubles or sandwiches. Then play goes on where it stopped. Playing a card out of turn costs the same: that card goes to the bottom of the pile.',
        ],
      },
      {
        title: 'Running Out and Winning',
        text: [
          { h: 'No cards left' },
          'When your stack is empty, your turn is skipped. But you aren’t out: stay close, because you can still <b>slap in</b>. A good slap gives you the pile, and you are back in the game.',
          'With no cards, you can’t pay for a wrong slap. So count them: after <b>three</b> wrong slaps without cards, you are out for good.',
          { h: 'Running out during a challenge' },
          'If you play your last card before your tries are used up, the next player who has cards plays the tries that are left. If that would be the player who made the challenge, the challenge is over and they take the pile.',
          'For example, a king asks for three tries. You have one card left, a 5. The next player has two tries to answer the king.',
          { h: 'The winner' },
          'When only one player has cards left and no challenge is waiting for an answer, that player wins. Any cards still in the middle are theirs too, unless the last cards can be slapped and someone does it.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        text: [
          'Every schoolyard has its own list. These are common, but they only count if everyone agrees first:',
          { ul: [
            '<b>Doubles only:</b> no sandwiches.',
            '<b>Top and bottom:</b> slap when the card played has the same rank as the first card of the pile.',
            '<b>Tens:</b> slap when two cards in a row add up to 10, such as a 3 and a 7. An ace is 1.',
            '<b>Marriage:</b> slap a king and a queen in a row, in either order.',
            '<b>Four in a row:</b> slap four cards that go up or down in order, such as 5, 6, 7, 8.',
            '<b>Jokers:</b> add two. Decide whether a joker can be slapped, or is a challenge card with 5 tries.',
            '<b>A heavier penalty:</b> two cards for a wrong slap.',
            '<b>No slapping in:</b> without cards, you are out at once.',
            '<b>A last chance:</b> the player who has all the cards must still play three, and the others may slap them.',
            '<b>A big crowd:</b> shuffle two decks together.',
          ] },
        ],
      },
    ],
  },
  fr: {
    title: 'La bataille corse',
    subtitle: 'On ne réfléchit pas, on ne regarde pas, et on enlève ses bagues.',
    lead: 'Retournez vos cartes sur le tas. Dès que deux se ressemblent, tapez avant tout le monde. Il faut gagner toutes les cartes du jeu.',
    players: '2 à 6',
    cards: '54 cartes, avec les deux jokers',
    goal: 'Avoir toutes les cartes',
    sections: [
      {
        title: 'Pour commencer',
        text: [
          { ol: [
            'Installez-vous de façon que chacun puisse atteindre le milieu de la table. Enlevez vos bagues.',
            'Le donneur mélange et distribue tout le jeu, une carte à la fois, face cachée. Ce n’est pas grave si certains ont une carte de plus.',
            'Chacun fait un paquet bien droit de ses cartes, face cachée. <b>Personne ne regarde ses cartes</b> ni n’en change l’ordre.',
          ] },
          'Les couleurs ne comptent jamais. Le valet, la dame, le roi, l’as et le joker sont des <b>cartes fortes</b>. Les cartes de 2 à 10 sont des cartes ordinaires.',
          'Le joueur à la gauche du donneur commence, et l’on joue dans le sens des aiguilles d’une montre.',
        ],
      },
      {
        title: 'Le jeu',
        text: [
          { h: 'À votre tour' },
          'Prenez la carte du dessus de votre paquet et posez-la face visible sur le tas, au milieu. Retournez-la <b>vers l’extérieur</b>, pour ne pas être le premier à la voir. Puis retirez votre main.',
          'Tant qu’il ne sort que des cartes ordinaires, chacun pose une carte et le tour passe au suivant.',
          { h: 'Les cartes fortes' },
          'Quand quelqu’un pose une carte forte, le joueur suivant doit répondre par une autre carte forte. Il n’a que quelques essais, et retourne ses cartes une par une :',
          { table: [['Joker', '5 essais'], ['As', '4 essais'], ['Roi', '3 essais'], ['Dame', '2 essais'], ['Valet', '1 essai']], heads: ['Carte posée', 'Le joueur suivant a'] },
          'Cela peut finir de deux façons :',
          { ul: [
            '<b>Une carte forte sort :</b> on s’arrête là. C’est au joueur d’après de répondre à cette nouvelle carte, avec le nombre d’essais qu’elle donne.',
            '<b>Aucune carte forte au dernier essai :</b> celui qui a posé la dernière carte forte ramasse tout le tas.',
          ] },
          { cards: ['Qh', '|', '6c', 'Jd!', '|', '9s'], caption: 'Une dame : deux essais. Le deuxième est un valet : un essai pour le suivant. Un 9 : le valet gagne le tas' },
          'Celui qui gagne le tas le retourne face cachée et le glisse <b>sous</b> son paquet, sans mélanger. Puis il pose la première carte du tas suivant.',
        ],
      },
      {
        title: 'Taper',
        text: [
          'N’importe qui peut taper sur le tas, même si ce n’est pas son tour, dès que les deux dernières cartes posées forment un <b>doublon</b> : deux cartes de même valeur, l’une juste après l’autre.',
          { cards: ['7s!', '7d!', '|', 'Kc!', 'Kh!'], caption: 'Deux doublons : tapez !' },
          'Deux jokers de suite sont aussi un doublon. La première main posée sur le tas <b>remporte tout</b>. Ce joueur glisse le tas sous son paquet et relance le jeu.',
          { box: 'La tape passe avant les cartes fortes', text: ['On peut taper pendant qu’un joueur fait ses essais, et même après le dernier, tant que personne n’a ramassé le tas. Une bonne tape gagne, peu importe à qui le tas devait revenir.'] },
          { h: 'Trop tard' },
          'Un doublon ne compte que s’il est sur le dessus. Dès qu’une autre carte est posée dessus, l’occasion est passée. Si personne ne tape, le jeu continue normalement, et il faut toujours répondre à une carte forte.',
          { h: 'Qui a tapé en premier ?' },
          'Regardez les mains sur le tas : celle du dessous, qui touche les cartes, gagne. Si deux mains touchent les cartes, c’est celle qui en couvre le plus.',
          'Gardez la main loin du tas tant que vous ne tapez pas. On n’a pas le droit de la laisser au-dessus.',
          { h: 'Une tape pour rien' },
          'Si vous tapez alors qu’il n’y a pas de doublon, glissez les <b>deux</b> cartes du dessus de votre paquet <b>sous le tas</b>, face cachée. S’il ne vous en reste qu’une, donnez-la. Ces cartes ne comptent pas pour un doublon. Puis le jeu reprend où il en était. Jouer quand ce n’est pas son tour coûte la même chose : reprenez votre carte, et glissez-en deux sous le tas.',
        ],
      },
      {
        title: 'Plus de cartes, et la victoire',
        text: [
          { h: 'Votre paquet est vide' },
          'On passe votre tour. Mais vous n’êtes pas éliminé : restez aux aguets, car vous pouvez encore <b>taper</b>. Une bonne tape vous donne le tas, et vous voilà de retour.',
          'Sans cartes, vous ne pouvez pas payer une tape pour rien. Alors on les compte : à la <b>troisième</b>, vous êtes éliminé pour de bon.',
          { h: 'Plus de cartes en pleins essais' },
          'Si vous posez votre dernière carte avant d’avoir fait tous vos essais, le joueur suivant qui a des cartes fait ceux qui restent. Si c’est justement celui qui a posé la carte forte, c’est fini : il ramasse le tas.',
          'Par exemple, un roi demande trois essais. Il vous reste une seule carte, un 5. Le joueur suivant a deux essais pour répondre au roi.',
          { h: 'Le gagnant' },
          'Quand un seul joueur a encore des cartes et qu’aucune carte forte n’attend de réponse, il gagne. Les cartes qui restent au milieu sont à lui aussi, sauf si les deux dernières font un doublon et que quelqu’un tape.',
        ],
      },
      {
        title: 'À décider avant de donner',
        text: [
          'Chaque cour de récré a sa liste. Ces règles sont courantes, mais ne comptent que si tout le monde est d’accord avant :',
          { ul: [
            '<b>Le sandwich :</b> on tape aussi quand deux cartes de même valeur sont séparées par une seule autre carte, comme 4, 9, 4.',
            '<b>Le grand sandwich :</b> la même chose, avec deux cartes au milieu.',
            '<b>La somme de 10 :</b> on tape quand deux cartes qui se suivent font 10, comme un 3 et un 7. L’as vaut 1.',
            '<b>La suite :</b> on tape quand deux cartes se suivent dans l’ordre, comme un 8 et un 9.',
            '<b>Dessus, dessous :</b> on tape quand la carte posée a la même valeur que la première carte du tas.',
            '<b>Sans les jokers :</b> on joue avec 52 cartes, et l’as est la carte la plus forte.',
            '<b>Une autre pénalité :</b> une ou trois cartes pour une tape pour rien.',
            '<b>Pas de retour :</b> sans cartes, on est éliminé tout de suite.',
          ] },
        ],
      },
    ],
  },
}
