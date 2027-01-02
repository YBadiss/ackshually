import type { Handle } from 'remix/component'

import type { Account } from '../context.ts'
import type { InviteLinks } from '../invites.ts'
import type { Clock } from '../library.ts'
import { chosenLook } from '../look.ts'
import { words } from '../public/words.ts'
import { routes } from '../routes.ts'
import { Document } from './document.tsx'
import { InvitePeople } from './invites.tsx'
import { Bar, Dialog } from './parts.tsx'

export function SettingsPage(handle: Handle<{ clock: Clock; account: Account; invites?: InviteLinks; made?: string; phone: boolean; iPhone: boolean }>) {
  return () => {
    const { clock, account, invites, made, phone, iPhone } = handle.props
    const { language } = clock
    const { email, install } = account
    const t = words(language)
    const look = chosenLook() ?? 'system'
    return (
      <Document title={t('Settings')} language={language}>
        <Bar language={language} email={email} />
        <main class="page settings">
          <h1>{t('Settings')}</h1>
          <h2>{t('Appearance')}</h2>
          <form method="post" action={routes.setLook.href()} class="choice" data-rmx-document>
            {(['system', 'light', 'dark'] as const).map((x) => (
              <button key={x} name="look" value={x} aria-pressed={x === look ? 'true' : 'false'}>
                {{ system: t('System'), light: t('Light'), dark: t('Dark') }[x]}
              </button>
            ))}
          </form>
          {invites && <InvitePeople clock={clock} invites={invites} made={made} phone={phone} />}
          <h2>{t('Account')}</h2>
          <ul class="rows">
            <li class="who">
              <strong>{email}</strong>
              <small>{t('Your games are saved to this account.')}</small>
            </li>
            {account.admin && (
              <li>
                <a href={routes.admin.href()} data-rmx-document>
                  Admin
                </a>
              </li>
            )}
            <li>
              <form method="post" action={routes.signOut.href()} data-rmx-document>
                <button class="tinted">{t('Sign Out')}</button>
              </form>
            </li>
            <li>
              <button type="button" class="danger" commandfor="delete-account" command="show-modal">
                {t('Delete Account')}
              </button>
            </li>
          </ul>
          <p class="hint">
            <a href={routes.howItWorks.href()} data-rmx-document>
              {t('How it works')}
            </a>
          </p>
          {install && (
            <p class="hint">
              <a href={iPhone ? routes.welcome.href() : install} data-rmx-document>
                {t('Get the iPhone app')}
              </a>
            </p>
          )}
          <p class="hint">
            <a href="/privacy">{t('Privacy policy')}</a>
          </p>
          <Dialog id="delete-account" title={t('Delete your account?')} cancel={t('Cancel')}>
            <p>{t('Your games, questions, answers and rulebooks are deleted, here and on the iPhone app. This can’t be undone.')}</p>
            <form method="post" action={routes.deleteAccount.href()} data-rmx-document>
              <button class="button quiet danger wide">{t('Delete Account')}</button>
            </form>
          </Dialog>
        </main>
      </Document>
    )
  }
}
