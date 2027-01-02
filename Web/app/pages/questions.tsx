import type { Handle } from 'remix/component'

import { type Clock, dayText, type Game, type Turn } from '../library.ts'
import { GameBar } from '../public/game/game-bar.tsx'
import { words } from '../public/words.ts'
import { routes } from '../routes.ts'
import { Document } from './document.tsx'

/** Every question of a game: by day, latest first. */
export function QuestionsPage(handle: Handle<{ game: Game; questions: Turn[]; clock: Clock; email: string }>) {
  return () => {
    const { game, questions, clock, email } = handle.props
    const t = words(clock.language)
    const days: { name: string; questions: Turn[] }[] = []
    for (const q of questions) {
      const name = dayText(q.asked, clock, t)
      if (days.at(-1)?.name === name) days.at(-1)!.questions.push(q)
      else days.push({ name, questions: [q] })
    }
    const back = routes.game.href({ game: game.id })
    return (
      <Document title={`${t('Your Questions')} · ${game.title}`} language={clock.language}>
        <GameBar title={t('Your Questions')} detail={game.title} back={{ label: game.title, to: back }} account={{ email, href: routes.settings.href() }} t={t} />
        <main class="page settings">
          {questions.length === 0 && <p class="hint">{t('No arguments yet')}</p>}
          {days.map((d) => (
            <Questions key={d.name} title={d.name} questions={d.questions} href={back} />
          ))}
        </main>
      </Document>
    )
  }
}

function Questions(handle: Handle<{ title: string; questions: Turn[]; href: string }>) {
  return () => {
    const { title, questions, href } = handle.props
    return (
      <>
        <h2>{title}</h2>
        <ul class="rows">
          {questions.map((q) => (
            <li key={q.id}>
              <a href={`${href}?answer=${q.id}`} data-rmx-document>
                <strong>{q.answer.restated_question || q.question}</strong>
                <small>{q.answer.verdict}</small>
              </a>
            </li>
          ))}
        </ul>
      </>
    )
  }
}
