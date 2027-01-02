import { type Handle, type RemixNode } from 'remix/component'

import { Icon } from '../icon.tsx'
import type { Words } from '../words.ts'

export type Account = { email: string; href: string }

type Props = {
  title: string
  /** Under the title: the add-ons in play, or the game. */
  detail?: string
  /** Where the arrow goes: always out of this page. */
  back: { label: string; to: string }
  account: Account
  t: Words
  children?: RemixNode
}

/** The bar on top of every page of a game: back, its name, `children` (its tools), and the account. */
export function GameBar(handle: Handle<Props>) {
  return () => {
    const { title, detail, back, account, t, children } = handle.props
    return (
      <header class="bar game-bar">
        <a class="tool" data-back href={back.to} aria-label={back.label} data-rmx-document>
          <Icon name="back" />
        </a>
        <div class="title">
          <h1>{title}</h1>
          {detail && <small>{detail}</small>}
        </div>
        {children}
        <a class="me" href={account.href} aria-label={t('Settings')} title={account.email} data-rmx-document>
          {account.email[0]!.toUpperCase()}
        </a>
      </header>
    )
  }
}
