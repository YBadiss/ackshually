// Checked against: https://www.pagat.com/whist/whist.html, https://bicyclecards.com/how-to-play/whist, https://en.wikipedia.org/wiki/Whist
// They differ on: the winning score (5 points: pagat, and British short whist in Wikipedia; 7 in America, 10 in long whist; Bicycle gives none), and
// honors (an option in pagat and Wikipedia; not in Bicycle). The draw for partners is Wikipedia's, with the ace low as in Bicycle. None of them has a
// penalty for not following suit or for a misdeal: in the last section. English only.
export default {
  game: 'Whist',
  cover: ['10h', 'Kh', 'Ac', 'Qh', 'Jh'],
  en: {
    title: 'Whist',
    subtitle: 'For four players who can keep a straight face, and keep quiet.',
    lead: 'No bidding and no talking: just you, your partner, thirteen tricks, and the card that decides the trumps. Win more than half, and you score.',
    players: '4, in two teams',
    cards: '52 cards, no jokers',
    goal: '5 points, over several deals',
    sections: [
      {
        title: 'Setting Up',
        text: [
          'This is classic whist. Partners sit opposite each other. Play and deal go to the left (clockwise).',
          { h: 'The cards' },
          'In every suit, from highest to lowest: ace, king, queen, jack, 10, 9, 8, 7, 6, 5, 4, 3, 2.',
          { h: 'Partners and dealer' },
          'Each player draws a card. The two highest play together against the two lowest, and the highest deals first. For this draw only, the ace is the lowest card. Players who draw equal cards draw again.',
          { h: 'The deal' },
          { ol: [
            'The player on the dealer’s left shuffles. The player on the dealer’s right cuts.',
            'The dealer gives out the whole deck, one card at a time, face down, starting on the left. Each player has 13 cards.',
            'The very last card is the dealer’s own. It is turned <b>face up</b>: its suit is the <b>trump suit</b> for this deal.',
          ] },
          'The face-up card stays on the table until it’s the dealer’s turn to play to the first trick. Then the dealer picks it up. It is part of their hand, and they may play it right away or later.',
          'After each deal, the player on the dealer’s left becomes the dealer.',
        ],
      },
      {
        title: 'Playing',
        text: [
          'The player on the dealer’s left leads the first trick, with any card. Then, in turn:',
          { ul: [
            'You must <b>follow suit</b> if you can. If you can’t, play any card: a trump or not.',
            'The highest trump wins the trick. With no trump in it, the highest card of the suit led wins.',
            'The winner leads the next trick. They may lead any card, trumps included.',
          ] },
          { cards: ['10h', 'Kh', '2c!', 'Ah'], caption: 'Clubs are trumps and hearts were led: the 2 of clubs wins the trick' },
          { cards: ['10h', 'Kh!', '4h', 'As'], caption: 'No trumps here: the king wins, because the ace is not a heart' },
          'You don’t have to win a trick when you can. And you don’t have to play a trump when you can’t follow suit.',
          'One of the partners gathers the tricks for both. It doesn’t matter which of you wins them.',
          { box: 'Not a word', text: ['Partners don’t tell each other what they have, or what they would like to see played. The only thing you can learn about your partner’s hand comes from the cards they play.'] },
        ],
      },
      {
        title: 'Scoring',
        newPage: true,
        text: [
          'There are 13 tricks, so one team always wins more than the other. That team scores <b>1 point for each trick above six</b>. The other team scores nothing.',
          { table: [['Points', '1', '2', '3', '4', '5', '6', '7']], heads: ['Tricks won', '7', '8', '9', '10', '11', '12', '13'] },
          'Your team wins 9 tricks and the other team 4: you score 3 points, and they score 0.',
          { h: 'Winning' },
          'The first team to have <b>5 points or more</b> wins. Only one team scores in each deal, so both can’t get there together.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        newPage: true,
        text: [
          'Whist is three centuries old and has collected a few habits. These are common, but they only count if everyone agrees first:',
          { ul: [
            '<b>A longer game:</b> to 7 points, as was the custom in America, or to 10.',
            '<b>A rubber:</b> the first team to win two games wins the match.',
            '<b>Honors:</b> the ace, king, queen and jack of trumps. At the end of a deal, a team that was dealt all four scores 4 extra points, and a team that was dealt three scores 2. The points for tricks are counted first. A team that started the deal with 4 points can’t score for honors.',
            '<b>Trumps in order:</b> no card is turned up. Trumps are hearts on the first deal, then diamonds, spades and clubs, then hearts again. Some add a fifth deal without trumps.',
            '<b>A set number of deals:</b> you play that many, and the team with the most points wins. This is how whist drives work.',
            '<b>A last look:</b> until the next trick starts, anyone can ask to see the trick that was just won.',
            '<b>Two decks:</b> while one is dealt, the dealer’s partner shuffles the other for the next deal.',
          ] },
          'Two things to agree on, because these rules don’t say: the penalty for a player who didn’t follow suit when they could, and what to do when the cards are dealt wrong.',
          { h: 'Other games with the same name' },
          'Knockout whist, solo whist, bid whist and German whist are different games, with their own rules. So is nomination whist, where you say how many tricks you’ll win: it is often another name for Oh Hell.',
        ],
      },
    ],
  },
}
