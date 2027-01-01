import type { Handle } from 'remix/component'

import { type Language, words } from '../public/words.ts'
import { routes } from '../routes.ts'
import { FrontPage } from './front.tsx'

/** An address that leads nowhere, or something that broke. */
export function ProblemPage(handle: Handle<{ language: Language; missing: boolean; signedIn: boolean }>) {
  return () => {
    const { language, missing, signedIn } = handle.props
    const t = words(language)
    const [title, more] = missing ? [t('Ackshually, this page doesn’t exist.'), t('We checked the whole rulebook.')] : [t('Something went wrong.'), t('It’s us, not you. Try again in a moment.')]
    return (
      <FrontPage language={language} title={title} lead={title} more={more} next>
        <a class="button wide" href={routes.home.href()} data-rmx-document>
          {signedIn ? t('My Games') : t('Sign In')}
        </a>
      </FrontPage>
    )
  }
}
