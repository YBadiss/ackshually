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
    return (
      <>
        <h2 id="invite">{t('Invite People')}</h2>
        {links.length > 0 && (
          <ul class="rows invites">
            {links.map((l) => (
              <li key={l.id} class={l.id === made ? 'made' : undefined}>
                <div>
                  <strong>{l.joined ? (l.email ?? t('Deleted account')) : l.id === made ? t('Your new link') : t('Link from %@', day(l.created))}</strong>
                  <small>{l.joined ? t('Joined') : t('For one person, until %@', day(l.expires))}</small>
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
            <button class="button quiet">{t('Invite Someone')}</button>
          </form>
        )}
        <p class="hint">
          {t('Makes a link to send to a friend. It lets one person in.')} {left !== null && (left === 1 ? t('1 invitation left.') : t('%@ invitations left.', left))}
        </p>
      </>
    )
  }
}
