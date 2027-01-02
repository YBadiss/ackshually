import type { Handle } from 'remix/component'

import { chessCover, logo } from '../files.ts'
import { Icon } from '../public/icon.tsx'
import { type Language, words } from '../public/words.ts'
import { routes } from '../routes.ts'
import { Document } from './document.tsx'
import { Bar } from './parts.tsx'

/** Three steps, each acted out above its text, then asking out loud. They play while on screen (`public/how-it-works.ts`); with
 *  Reduce Motion, or no script, they still make sense. Chess is our own rulebook, and the lines quoted are in it. */
export function HowItWorks(handle: Handle<{ language: Language; alone?: boolean }>) {
  return () => {
    const { language, alone } = handle.props
    const t = words(language)
    const Title = alone ? 'h1' : 'h2'
    const Name = alone ? 'h2' : 'h3'
    const answers: [question: string, answer: string, page: number][] = [
      [t('Can I castle out of check?'), t('No. Never out of check.'), 5],
      [t('Is stalemate a win?'), t('No. It’s a draw.'), 7],
      [t('Who won? + photo'), t('You, 26 to 21.'), 6],
    ]
    return (
      <section class="how" aria-labelledby="how-it-works">
        <Title id="how-it-works">{t('How it works')}</Title>
        <ol>
          <li>
            <div class="scene" aria-hidden="true">
              <div class="typed">
                <span>{t('Chess')}</span>
              </div>
              <div class="match">
                <img src={chessCover[language].href} alt="" width="42" height="59" />
                <div>
                  <b>{t('Chess')}</b>
                  <small>✓ {t('Rulebook found · 8 pages')}</small>
                </div>
              </div>
            </div>
            <div class="step">
              <Name>{t('Name your game')}</Name>
              <p>{t('We find the rulebook. Got a PDF? Even better.')}</p>
            </div>
          </li>
          <li>
            <div class="scene" aria-hidden="true">
              {answers.map(([question, answer, page]) => (
                <div key={question} class="exchange">
                  <p class="q">{question}</p>
                  <div class="a">
                    <b>{answer}</b>
                    <small>
                      ✓ {t('It’s in the rules')} · {t('p. %@', page)}
                    </small>
                  </div>
                </div>
              ))}
            </div>
            <div class="step">
              <Name>{t('Ask anything')}</Name>
              <p>{t('A weird rule, the setup, or the score from a photo.')}</p>
            </div>
          </li>
          <li>
            <div class="scene" aria-hidden="true">
              <div class="paper">
                <b>{t('Castling')}</b>
                <p>{t('You can castle only if all four are true.')}</p>
                <p>
                  <mark>{t('The king is not in check. You can’t castle to get out of check.')}</mark>
                </p>
              </div>
              <span class="there">{t('Page 5. Right there.')}</span>
            </div>
            <div class="step">
              <Name>{t('Win the argument')}</Name>
              <p>{t('The exact line, on the exact page. Read it out loud, slowly.')}</p>
            </div>
          </li>
        </ol>
        <div class="by-voice">
          <img src={logo.href} alt="" width="62" height="62" />
          <div>
            <Name>{t('Hands full of cards?')}</Name>
            <p>{t('Hold the mic and ask. It answers out loud. Any phone will do.')}</p>
          </div>
          <a href={routes.app.href()} data-rmx-document>
            <Icon name="phone" />
            {t('Get the iPhone app')}
          </a>
        </div>
      </section>
    )
  }
}

/** The same, from Settings. */
export function HowItWorksPage(handle: Handle<{ language: Language; email: string }>) {
  return () => {
    const { language, email } = handle.props
    return (
      <Document title={words(language)('How it works')} language={language}>
        <Bar language={language} email={email} />
        <main class="how-alone">
          <HowItWorks language={language} alone />
        </main>
      </Document>
    )
  }
}
