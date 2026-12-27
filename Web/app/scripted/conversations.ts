// Scripted answers, one conversation per book. Quotes are ids in `evals/questions/m1.json`, so no rulebook text is
// repeated here; `ask.ts` streams them as the engine would.

export type ScriptedStep = { title: string; text: string; quotes: string[] }
export type ScriptedTurn = {
  question: string
  restated: string
  verdict: string
  confidence: 'stated' | 'inferred' | 'not_covered'
  steps: ScriptedStep[]
  branches?: { condition: string; verdict: string; steps: ScriptedStep[] }[]
  assumptions?: string[]
}

export const conversations: Record<string, ScriptedTurn[]> = {
  azul: [
    {
      question: 'Can I put blue tiles in my third pattern line if that row of my wall already has blue?',
      restated: 'You want blue in pattern line 3, and row 3 of your wall already has blue.',
      verdict: 'No, that row already has its blue tile.',
      confidence: 'stated',
      steps: [
        { title: 'One color per line', text: 'A pattern line that already holds tiles only takes more tiles of that color.', quotes: ['az-07'] },
        { title: 'The wall blocks it', text: 'A color that is already in a row of your wall can’t go in the pattern line next to that row.', quotes: ['az-02'] },
        {
          title: 'Where the tiles go',
          text: 'Tiles you can’t place, or don’t want to, go to your floor line. When it is full, the rest go back in the box lid.',
          quotes: ['az-03', 'az-06'],
        },
      ],
      branches: [
        {
          condition: 'Row 3 has no blue tile yet',
          verdict: 'Yes, you can put blue there.',
          steps: [{ title: 'Same color only', text: 'The line must be empty, or already hold blue.', quotes: ['az-07'] }],
        },
      ],
      assumptions: ['You are playing on the colored side of the board.'],
    },
    {
      question: 'What if my floor line is already full?',
      restated: 'More tiles fall to your floor line, and it has no free space.',
      verdict: 'The extra tiles cost you nothing more.',
      confidence: 'stated',
      steps: [
        { title: 'Back in the lid', text: 'Tiles that don’t fit on the floor line go back in the box lid, with no extra penalty.', quotes: ['az-06'] },
        { title: 'The first-player tile', text: 'It takes a space on the floor line like any other tile, so it can cost you points.', quotes: ['az-01'] },
      ],
    },
    {
      question: 'What is a finished column worth?',
      restated: 'You have filled a whole vertical line of your wall.',
      verdict: '7 points at the end of the game.',
      confidence: 'stated',
      steps: [
        { title: 'During the game', text: 'Each tile you add already scores for the tiles it touches in its row and its column.', quotes: ['az-04'] },
        { title: 'At the end', text: 'Every complete column then adds 7 points.', quotes: ['az-05'] },
      ],
    },
  ],
  powergrid: [
    {
      question: 'First round: do I have to buy a plant, and do I have to build?',
      restated: 'It is the first round, and you’d like to buy nothing and build nothing.',
      verdict: 'You must buy a plant, but building can wait.',
      confidence: 'stated',
      steps: [
        { title: 'Buy a plant', text: 'Everyone has to buy one power plant in the first round. You can’t pass on it.', quotes: ['pg-03'] },
        { title: 'Building can wait', text: 'You don’t have to choose a starting city yet. You can start your network in a later round.', quotes: ['pg-08'] },
        {
          title: 'Later plants',
          text: 'You can own three plants at most. When you buy a fourth, you scrap one of the older ones, never the one you just bought. Resources on the scrapped plant can move to your other plants if there is room for them there, and anything left over goes back to the supply. It does not go back to the resource market, so nobody can buy it this round.',
          quotes: ['pg-02'],
        },
        { title: 'Your first resources', text: 'A plant stores up to twice what it burns, so you can stock up before you ever build.', quotes: ['pg-01'] },
      ],
      branches: [
        {
          condition: 'Someone is already in the city you want',
          verdict: 'Pick another city for now.',
          steps: [{ title: 'One player per city', text: 'During Step 1, each city takes a single player.', quotes: ['pg-04'] }],
        },
      ],
    },
    {
      question: 'Two of us powered the same number of cities. Who wins?',
      restated: 'The game is over and two players are tied on powered cities.',
      verdict: 'Whoever has more money left.',
      confidence: 'stated',
      steps: [{ title: 'The tie-breaker', text: 'Among the tied players, the one with the most money wins.', quotes: ['pg-05'] }],
    },
    {
      question: 'And if we also have exactly the same money?',
      restated: 'Tied on powered cities, and tied on money.',
      verdict: 'The rules don’t say: share the win.',
      confidence: 'not_covered',
      steps: [{ title: 'Only one tie-breaker', text: 'Money is the only tie-breaker in the rulebook. Anything after that is up to your table.', quotes: ['pg-06'] }],
    },
  ],
  'dune-imperium': [
    {
      question: 'We’re both at 8 strength in this fight. Who gets the first reward?',
      restated: 'Two players are tied for the highest strength in a Conflict.',
      verdict: 'Nobody: you each get the second reward.',
      confidence: 'stated',
      steps: [
        { title: 'Troops you send', text: 'On a combat space you can send the troops you just recruited, and up to two more from your garrison.', quotes: ['du-04'] },
        { title: 'Counting strength', text: 'Swords only count if you have at least one troop in the Conflict.', quotes: ['du-03'] },
        { title: 'The tie', text: 'With a tie at the top nobody takes first place, and both of you take the second reward.', quotes: ['du-02', 'du-07'] },
      ],
      assumptions: ['There are three or four players.'],
    },
    {
      question: 'I still have an agent left. Can I reveal now anyway?',
      restated: 'You want to take your Reveal turn with an Agent still unused.',
      verdict: 'Yes, you can reveal early.',
      confidence: 'stated',
      steps: [
        { title: 'Reveal early', text: 'You don’t have to use all your Agents first. After you reveal, you have no more turns this round.', quotes: ['du-01'] },
        { title: 'The end of the game', text: 'Someone reaching 10 points doesn’t cut the round short, so you still finish it.', quotes: ['du-05'] },
      ],
    },
    {
      question: 'I’m out of agents. Can I still play Kwisatz Haderach?',
      restated: 'You have no Agents left and hold Kwisatz Haderach.',
      verdict: 'Yes, it reuses an Agent on the board.',
      confidence: 'stated',
      steps: [{ title: 'What the card says', text: 'It gives you an Agent turn even with none left in your supply.', quotes: ['du-06'] }],
    },
  ],
}

const words = (s: string) => new Set(s.toLowerCase().match(/\p{L}{4,}/gu) ?? [])

/** The turn that shares the most words with what was typed (two at least), otherwise the next one in order. */
export function pickTurn(turns: ScriptedTurn[], question: string, asked: number): ScriptedTurn {
  const said = words(question)
  let best = turns[asked % turns.length]!
  let most = 1
  for (const turn of turns) {
    const shared = [...words(turn.question)].filter((w) => said.has(w)).length
    if (shared > most) [best, most] = [turn, shared]
  }
  return best
}
