// Checked against: https://www.pagat.com/banking/baccarat.html, https://en.wikipedia.org/wiki/Baccarat, and the Massachusetts Gaming
//   Commission's rules for baccarat (https://massgaming.com/wp-content/uploads/RULES-Baccarat-4-11-2024.pdf) and chemin de fer
//   (https://massgaming.com/wp-content/uploads/Rules-Baccarat-Chemin-De-Fer-6-20-18.pdf); also Ducale's booklet, no. 110
// The third-card table is the same in all of them. They differ on: the tie (8 to 1: pagat, Massachusetts "at least"; 9 to 1 in Britain:
//   Wikipedia), bets after a tie (returned: pagat, Massachusetts; may stay on the table: Wikipedia), and the cut card.
// Chemin de fer: the banker chooses in two cases, 3 against a 9 and 5 against a 4 (pagat), or never (Massachusetts). A player alone against
//   the bank: free except with 0 (pagat), bound like the others (Massachusetts). The first bank: to the right of the croupier (pagat), to
//   the highest offer (Massachusetts). After a win the whole amount stays in the bank (pagat), or at least the last bet and at most twice
//   (Massachusetts). We took pagat's, except for the player alone, and say so in the last section.
// The home game with a player as the house is our adaptation: the house only deals, collects and pays.
export default {
  game: 'Baccarat',
  cover: ['Ks', '9h', '4d', '5c', 'Qh'],
  en: {
    title: 'Baccarat',
    subtitle: 'A tuxedo is traditional. A decision, on the other hand, is not required.',
    lead: 'Two hands are dealt: the Player and the Banker. Bet on which one will be closer to 9. The cards do the rest.',
    players: 'Any number, and a house',
    cards: '6 or 8 decks of 52, and chips',
    goal: 'Bet on the hand closer to 9',
    sections: [
      {
        title: 'Setting Up',
        text: [
          'These are the rules of <b>punto banco</b>, the baccarat of almost every casino today. An older game, chemin de fer, has its own section further on.',
          { h: 'Player and Banker are only names' },
          'There are always exactly two hands, whatever the number of people: the <b>Player</b> (punto) and the <b>Banker</b> (banco). Nobody owns them. You can bet on either one. The Player’s hand isn’t yours, and the Banker’s isn’t the casino’s.',
          'The <b>house</b> deals, collects the lost bets and pays the winners. In a casino that’s the casino. At home, one of you is the house and doesn’t bet.',
          { h: 'The cards' },
          'Shuffle eight decks together, or six, without jokers. Suits don’t matter.',
          { table: [['1', 'Their number', '0']], heads: ['Ace', '2 to 9', '10, jack, queen, king'] },
          { h: 'Counting a hand' },
          'Add the values of the cards and keep only the <b>last digit</b>. A total of 14 counts as 4, and 10 counts as 0. A hand can’t go bust, and the best total is 9.',
          { cards: ['7h', '6c', '|', 'Kd', '9s', '|', '2c', '3d', '5h'], caption: '7 + 6 = 13, so 3. 0 + 9 = 9. 2 + 3 + 5 = 10, so 0' },
        ],
      },
      {
        title: 'Playing a Round',
        text: [
          { ol: [
            '<b>Bet</b> on the Player, on the Banker, or on a tie. Once the house says “no more bets,” nothing can be added, changed or taken back.',
            '<b>Deal four cards</b> in this order: Player, Banker, Player, Banker. Turn them face up.',
            '<b>Look for a natural.</b> A total of 8 or 9 with two cards is a natural. If either hand has one, nobody draws, and the hands are compared at once.',
            'If not, <b>the Player’s hand</b> draws a third card or stands, by the rule below.',
            'Then <b>the Banker’s hand</b> draws a third card or stands, by its own table.',
            'The hand with the higher total wins.',
          ] },
          'A hand never has more than three cards. Nobody decides anything: the rules for the third card are fixed.',
          { h: 'The Player’s third card' },
          { table: [['0, 1, 2, 3, 4 or 5', 'Draws one card'], ['6 or 7', 'Stands'], ['8 or 9', 'A natural: nobody draws']], heads: ['The Player’s two cards make', 'The Player'] },
          { h: 'The Banker’s third card' },
          '<b>If the Player stood</b> (with two cards), the Banker follows the same rule as the Player: it draws with 0 to 5, and stands with 6 or 7.',
          '<b>If the Player drew,</b> look at the Banker’s two cards, and at the value of the Player’s <b>third card alone</b>, not the Player’s total:',
          { table: [
            ['0, 1 or 2', 'Anything', 'Never'],
            ['3', '0, 1, 2, 3, 4, 5, 6, 7 or 9', '8'],
            ['4', '2, 3, 4, 5, 6 or 7', '0, 1, 8 or 9'],
            ['5', '4, 5, 6 or 7', '0, 1, 2, 3, 8 or 9'],
            ['6', '6 or 7', '0, 1, 2, 3, 4, 5, 8 or 9'],
            ['7', 'Never', 'Anything'],
          ], heads: ['The Banker has', 'It draws if the Player’s third card is', 'It stands if that card is'] },
          'Remember that a 10, jack, queen or king is worth 0 here, and an ace 1.',
          { h: 'Two examples' },
          { cards: ['Kh', '3c', '6d!', '|', '5s', 'Jd', '8h!'], caption: 'Left, the Player: 3, draws a 6, makes 9. Right, the Banker: 5 against a 6, so it draws. 5 + 0 + 8 = 13, so 3. The Player wins' },
          { cards: ['2s', '2h', '5c!', '|', 'Qc', '6h'], caption: 'The Player: 4, draws a 5, makes 9. The Banker: 6 against a 5, so it stands, and loses 6 to 9' },
        ],
      },
      {
        title: 'Winning and Paying',
        text: [
          { table: [
            ['Player', 'You win your bet (1 to 1)', 'You lose it', 'You take it back'],
            ['Banker', 'You lose it', 'You win your bet, minus 5% for the house', 'You take it back'],
            ['Tie', 'You lose it', 'You lose it', 'You win eight times your bet (8 to 1)'],
          ], heads: ['You bet on', 'The Player wins', 'The Banker wins', 'A tie'] },
          'The 5% is called the <b>commission</b>. It’s taken from what you win, not from your bet: if you bet 100 on the Banker and win, you take back your 100, and you win 95. The house may collect the commission at once, or add it up and collect it later.',
          'Why only on the Banker? Because it draws second, it wins a little more often than the Player.',
          'Only the totals count. A 9 with three cards is as good as a 9 with two, and there is no extra pay for a natural.',
          { h: 'The end of the cards' },
          'Put a marker card 14 or more cards from the end of the decks. When it comes out, finish the round and play one more. Then shuffle everything again. If there aren’t enough cards to finish a round, it doesn’t count, and everyone takes their bets back.',
          { h: 'A card dealt by mistake' },
          'If the Player’s hand gets a third card when it should have stood, that card becomes the Banker’s third card if the Banker has to draw. If the Banker has to stand too, the card isn’t used in this round.',
        ],
      },
      {
        title: 'Chemin de Fer',
        text: [
          'In this older game, the players bet <b>against each other</b>, and one of them is the banker. The cards have the same values, and 9 is still the best. But the first two cards of each hand stay hidden, and there are a few decisions to make. Six decks are used. Everything goes <b>to the right</b>.',
          { h: 'The bank and the bets' },
          { ol: [
            'The first banker puts an amount of their choice in the bank. They deal, and they play the banker’s hand.',
            'Anyone may say “<b>banco</b>” to bet against the whole bank, alone. If several people do, the first one to the banker’s right goes first. A player who lost a banco in the last round comes before everyone: that is “banco suivi.”',
            'If nobody says “banco,” each player in turn, starting on the banker’s right, may bet any amount, until the bets add up to the bank. The bets together can’t be more than the bank.',
            'If the bets are less than the bank, the banker sets the difference aside. It isn’t at risk.',
          ] },
          'The player with the biggest bet plays the hand for everyone who bet. With equal bets, it’s the one nearest to the banker’s right.',
          { h: 'The cards' },
          { ol: [
            'The banker deals four cards face down, in turn: one to the player, one to the banker, one to the player, one to the banker.',
            'The player looks at their hand. With 8 or 9 they show it, and both hands are compared at once.',
            'Otherwise the player asks for a card or stands. They must <b>draw with 0 to 4</b> and <b>stand with 6 or 7</b>. Only with <b>5</b> can they choose.',
            'The banker looks at their own hand. With 8 or 9 they show it, no more cards are dealt, and the hands are compared.',
            'Otherwise the banker deals the card that was asked for, <b>face up</b>. Then the banker draws or stands.',
            'Both hands are shown. The higher total wins.',
          ] },
          'The banker follows the Banker’s table for punto banco, with a <b>free choice in two cases</b>: with 3 when the player’s third card is a 9, and with 5 when it’s a 4. If the player stood, the banker draws with 0 to 5 and stands with 6 or 7.',
          { h: 'Who wins what' },
          { ul: [
            '<b>The banker wins:</b> they collect all the bets and may stay banker. Everything that was at stake, with the winnings, must stay in the bank for the next round. In a casino, the house first takes about 5% of what the banker won.',
            '<b>The player wins:</b> the banker pays everyone the amount of their bet, and the bank passes to the right.',
            '<b>A tie:</b> everyone takes their bets back, and the banker may play again with the same bank.',
          ] },
          'For example, you put 100 in the bank and the bets cover it. You win, so the bank is now 200. This time the bets are only 150, so you set 50 aside. If you win again, the next bank is 300. If you lose, you pay 150 and keep the 50.',
          'A banker who has won may also stop and keep everything. The bank is then offered to the right, to the first player who will put in as much as the banker would have had to. If nobody will, the player on the right takes it for any amount they like. You may always refuse the bank.',
        ],
      },
      {
        title: 'Settle It Before You Deal',
        text: [
          'At a casino, the house’s posted rules win every argument. At home, these only count if everyone agrees first:',
          { ul: [
            '<b>Ties at 9 to 1:</b> some casinos, many of them in Britain, pay nine times the bet instead of eight.',
            '<b>No commission:</b> the Banker pays 1 to 1, but only half your bet when it wins with a 6.',
            '<b>Side bets:</b> for example, that the first two cards of one hand will be a pair, paid 11 to 1.',
            '<b>Chemin de fer, alone against the bank:</b> a player who said “banco” risks only their own money, and may then draw or stand with any total except 0, when they must draw.',
            '<b>Chemin de fer, no choice for the banker:</b> they always follow the punto banco table.',
            '<b>Chemin de fer, the first bank:</b> it goes to the player who offers the most.',
          ] },
          'At home, also agree on the smallest and the largest bet, and on how long one person is the house. For chemin de fer, settle how to choose the first banker.',
        ],
      },
    ],
  },
}
