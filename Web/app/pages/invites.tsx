import type { Handle } from 'remix/component'

import type { InviteLinks } from '../invites.ts'
import type { Clock } from '../library.ts'
import { ShareLink } from '../public/share-link.tsx'
import { words } from '../public/words.ts'
import { routes } from '../routes.ts'

/** Settings › Invite People: a new link, and what became of the others. */
export function InvitePeople(handle: Handle<{ clock: Clock; invites: InviteLinks; made?: string; phone: boolean }>) {
  return () => {
    const { clock, invites, made, phone } = handle.props
    const t = words(clock.language)
    const day = (d: string) => new Intl.DateTimeFormat(clock.language === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'long', timeZone: clock.timeZone }).format(new Date(d))
    const { links, left } = invites
    const name = (l: InviteLinks['links'][number]) => {
      if (l.id === made) return t('Your new link')
      if (l.seats > 1) return t('Group link')
      return l.joined ? (l.email ?? t('Deleted account')) : t('Link from %@', day(l.created))
    }
    const state = (l: InviteLinks['links'][number]) => {
      if (l.joined) return l.seats > 1 ? t('All %@ at the table', l.seats) : t('At the table')
      return l.seats > 1 ? t('%@ of %@ joined, until %@', l.taken, l.seats, day(l.expires)) : t('For one person, until %@', day(l.expires))
    }
    return (
      <>
        <h2 id="invite">{t('Invite People')}</h2>
        {links.length > 0 && (
          <ul class="rows invites">
            {links.map((l) => (
              <li key={l.id} class={l.id === made ? 'made' : undefined}>
                <div>
                  <strong>{name(l)}</strong>
                  <small>{state(l)}</small>
                </div>
                {!l.joined && (
                  <>
                    <ShareLink url={l.url} share={phone ? t('Share') : ''} copy={t('Copy')} copied={t('Copied')} />
                    <form method="post" action={routes.cancelInvite.href({ id: l.id })} data-rmx-document>
                      <button class="danger" aria-label={t('Cancel this link')}>
                        {t('Cancel')}
                      </button>
                    </form>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
        {left !== 0 && (
          <form method="post" action={routes.makeInvite.href()} data-rmx-document>
            <button class="button quiet">{t('Invite a Player')}</button>
          </form>
        )}
        {/* No limit: an admin. */}
        {left === null && (
          <form method="post" action={routes.makeInvite.href()} class="invite-group" data-rmx-document>
            <button class="button quiet">{t('Invite a Group')}</button>
            <input id="seats" class="input" type="number" inputMode="numeric" name="seats" value="10" min="2" max="50" required />
            <label for="seats">{t('people')}</label>
          </form>
        )}
        {left !== null && (
          <p class="hint">
            {t('One link, one friend. Choose wisely.')} {left === 1 ? t('1 invitation left.') : t('%@ invitations left.', left)}
          </p>
        )}
      </>
    )
  }
}
