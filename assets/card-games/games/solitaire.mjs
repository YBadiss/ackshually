// Klondike, the game most people simply call solitaire (patience in Britain), turning one card or three.
// Checked against: https://en.wikipedia.org/wiki/Klondike_(solitaire), https://bicyclecards.com/how-to-play/solitaire (one card),
// https://bicyclecards.com/how-to-play/klondike (three cards), and, in French, Ducale's solitaire sheet.
// Scoring: the help file of Solitaire in Microsoft Windows 95 (archived at discmaster.textfiles.com), and the same card values
// in https://solitaired.com/how-is-solitaire-scored. Playing cards at a table, nobody has to score: winning is the goal.
// They differ on: how often you may go through the stock (Wikipedia lists one, three and no limit, and calls three cards without limit the
// most common; Bicycle and Ducale don't say; here: no limit), and moving part of a column (yes: Wikipedia; only all its face-up cards: Bicycle;
// here: yes). Taking a card back from a foundation is allowed in the Windows game, which takes 15 points for it; the others don't mention it.
export default {
  game: 'Solitaire',
  cover: ['Ks', 'Qh', 'Jc', '10d', '9s'],
  en: {
    title: 'Solitaire',
    subtitle: 'For one player, and a deck that isn’t always on your side.',
    lead: 'This is Klondike, the one everybody knows. Free the aces, then build each suit up to its king. Not every deal can be won, so it may really not be your fault.',
    players: '1',
    cards: '52 cards',
    goal: 'All four suits built from ace to king',
    sections: [
      {
        title: 'Setting Up',
        text: [
          'Take a standard deck without jokers, and shuffle it. Cards rank from the ace, the lowest, to the king, the highest.',
          { h: 'The seven columns' },
          { ol: [
            'Deal a row of seven cards, from left to right: the first face up, the other six face down.',
            'Starting on the second column, deal another row: one card face up, the rest face down.',
            'Go on like this, starting one column further each time, until the seventh column gets its face-up card.',
          ] },
          { table: [
            ['Face down', '0', '1', '2', '3', '4', '5', '6'],
            ['Face up', '1', '1', '1', '1', '1', '1', '1'],
            ['In all', '1', '2', '3', '4', '5', '6', '7'],
          ], heads: ['Column', '1', '2', '3', '4', '5', '6', '7'] },
          'That is 28 cards, 21 of them face down. Overlap them so that the face-up card is on top, nearest to you.',
          { h: 'The rest of the table' },
          { ul: [
            '<b>The stock:</b> the other 24 cards, face down.',
            '<b>The waste pile:</b> cards turned up from the stock go here, face up. It is empty at the start.',
            '<b>The four foundations:</b> leave room for them above the columns. They are empty at the start.',
          ] },
        ],
      },
      {
        title: 'Moving Cards',
        text: [
          'You can make these moves at any time, in any order. None of them is compulsory.',
          { h: 'To a foundation' },
          'An ace starts a foundation. Then build up <b>in the same suit</b>: 2, 3, 4 and so on, to the king. Play one card at a time, from the top of the waste pile or the end of a column.',
          { cards: ['Ah', '2h', '3h', '|', '4h!'], caption: 'The next card on this foundation is the 4 of hearts' },
          { h: 'From column to column' },
          'In the columns, build <b>down, alternating red and black</b>. A red 6 goes on a black 7, a black queen on a red king.',
          { cards: ['8c', '7d!', '6s!'], caption: 'A black 8, a red 7, a black 6. Only a red 5 can go on next.' },
          'You can move the last card of a column. You can also move <b>several face-up cards together</b>, as long as they are in order and go all the way to the end of the column. The highest of them must fit on its new place.',
          { cards: ['9h', '|', '8c!', '7d!', '6s!'], caption: 'The three cards on the right go onto the 9 of hearts together, because the 8 fits on it' },
          { h: 'Turning a card over' },
          'When a face-down card has nothing left on top of it, turn it face up. It is now in play.',
          { h: 'An empty column' },
          'Only a <b>king</b> can go to an empty column, alone or with the cards that are built on it.',
          { h: 'From the waste pile' },
          'The top card of the waste pile can go to a foundation or a column. The card under it is then free in its turn. Nothing is ever moved onto the waste pile from the columns or the foundations.',
          { h: 'Back from a foundation' },
          'You may take the top card of a foundation back to a column, if it fits there. Now and then that is what saves a game.',
        ],
      },
      {
        title: 'Turning the Stock',
        text: [
          'Choose one of these two games before you deal, and keep to it.',
          { h: 'One card at a time' },
          'Turn up the top card of the stock onto the waste pile. Play it if you can and want to, or turn up the next one. Every card of the stock will come up in turn, so this is the easier game.',
          { h: 'Three cards at a time' },
          'Take three cards from the stock and turn them over together onto the waste pile. <b>Only the top one can be played.</b> Once it has gone, you can play the one under it, and then the third.',
          { cards: ['9c', 'Jd', '4s!'], caption: 'Three cards turned up. Play the 4 of spades first: only then is the jack of diamonds free, and after it the 9 of clubs.' },
          'You may turn up three more cards whenever you like. If fewer than three are left in the stock, turn up what there is.',
          { h: 'Going around again' },
          'When the stock is empty, turn the whole waste pile face down, <b>without shuffling</b>. It is the new stock. You can go through it as many times as you like.',
          { box: 'Why the order changes', text: ['With three cards at a time, playing a single card from the waste pile moves every later card up one place. Next time around, different cards come out on top. If you go through the whole stock without playing any card, the same ones will come back.'] },
        ],
      },
      {
        title: 'The End of the Game',
        text: [
          'You win when all 52 cards are on the foundations, with a king on top of each. Once every card in the columns is face up and the stock and the waste pile are empty, the game is won: only the tidying up is left.',
          'You have lost when nothing useful can be moved and the stock brings nothing new. Gather the cards, shuffle, and deal again.',
          { h: 'A few good habits' },
          { ul: [
            'If you have a choice, make the move that turns over a face-down card, and start with the longest columns.',
            'Don’t empty a column unless you have a king to put there.',
            'Aces and 2s can go to the foundations at once. Keep an eye on the higher cards: you may still need one in a column to hold a card of the other color.',
          ] },
        ],
      },
      {
        title: 'Keeping Score',
        text: [
          'With real cards, winning is enough. If you want points, use the scoring that came with Windows.',
          { table: [
            ['A card goes to a foundation', '+10'],
            ['A card goes from the waste pile to a column', '+5'],
            ['A face-down card in a column is turned over', '+5'],
            ['A card comes back from a foundation to a column', '−15'],
            ['One card at a time: each time through the stock after the first', '−100'],
            ['Three cards at a time: each time through the stock after the third', '−20'],
          ], heads: ['Standard scoring', 'Points'] },
          'For example, turning three cards, you go through the stock three times before you get stuck. You played 15 cards to the foundations and took one back, played 6 from the waste pile to the columns, and turned over 9: 150 − 15 + 30 + 45 = <b>210 points</b>.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        text: [
          'You only have yourself to argue with, but these are common too:',
          { ul: [
            '<b>Fewer times through the stock:</b> only once, or three times, with either one card or three.',
            '<b>Vegas scoring:</b> you start 52 down, one for each card, and every card on a foundation brings 5. You need 11 cards to come out ahead. Go through the stock once with one card at a time, or three times with three.',
            '<b>All or nothing:</b> the face-up cards of a column only move all together, never a part of them.',
            '<b>No going back:</b> a card on a foundation stays there.',
          ] },
        ],
      },
    ],
  },
}
