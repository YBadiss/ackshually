import { on, type Handle, type RemixNode } from 'remix/component'

import { Icon } from '../icon.tsx'
import type { Words } from '../words.ts'

export type Account = { email: string; href: string }

type Props = {
  title: string
  /** Under the title: the add-ons in play, or the game. */
  detail?: string
  /** An address, or what to close on this page. */
  back: { label: string; to: string | (() => void) }
  account: Account
  t: Words
  children?: RemixNode
}

/** The bar on top of every page of a game: back, its name, `children` (its tools), and the account. */
export function GameBar(handle: Handle<Props>) {
  return () => {
    const { title, detail, back, account, t, children } = handle.props
    const { label, to } = back
    return (
      <header class="bar game-bar">
        {typeof to === 'string' ? (
          <a key="leave" class="tool" data-back href={to} aria-label={label} data-rmx-document>
            <Icon name="back" />
          </a>
        ) : (
          <button key="close" type="button" class="tool" data-back aria-label={label} mix={on('click', to)}>
            <Icon name="back" />
          </button>
        )}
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
