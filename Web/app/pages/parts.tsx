import type { Handle, RemixNode } from 'remix/component'

import { logo } from '../files.ts'
import { Icon } from '../public/icon.tsx'
import { type Language, words } from '../public/words.ts'
import { routes } from '../routes.ts'

export const coverHref = (book: string): string => routes.picture.href({ book, page: '0' })

/** A book's first page. Its title takes the picture's place when there's none. */
export function Cover(handle: Handle<{ book?: string; title: string; eager?: boolean }>) {
  return () => {
    const { book, title, eager } = handle.props
    return (
      <span class="cover">
        <span aria-hidden="true">{title}</span>
        {book && <img src={coverHref(book)} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" />}
      </span>
    )
  }
}

/** The bar at the top, the same on every page: the name, a way to add rulebooks, the account. Away from My Games, the
 *  name goes back there. A session has its own (`rulebook-viewer.tsx`), with its tools. */
export function Bar(handle: Handle<{ language: Language; email: string; home?: boolean; add?: boolean }>) {
  return () => {
    const { language, email, home, add } = handle.props
    const t = words(language)
    const name = (
      <>
        <img src={logo.href} alt="" width="40" height="40" />
        ackshually
      </>
    )
    return (
      <header class="bar">
        {home ? (
          <span class="name">{name}</span>
        ) : (
          <a class="name" href={routes.home.href()} aria-label={t('My Games')} data-rmx-document>
            <Icon name="back" />
            {name}
          </a>
        )}
        <span class="actions">
          {add && (
            <button type="button" class="button" data-add-books aria-label={t('Add Rulebooks')}>
              <Icon name="plus" />
              <span>{t('Add Rulebooks')}</span>
            </button>
          )}
          <a class="me" href={routes.settings.href()} aria-label={t('Settings')} title={email} data-rmx-document>
            {email[0]!.toUpperCase()}
          </a>
        </span>
      </header>
    )
  }
}

/** A dialog a button opens with `command="show-modal"`: no script of ours. The first button of its form is the default one.
 *  The title has the focus first: no keyboard over the dialog on a phone, and no button a stray Return would press. */
export function Dialog(handle: Handle<{ id: string; title: string; cancel: string; children?: RemixNode }>) {
  return () => {
    const { id, title, cancel, children } = handle.props
    return (
      <dialog id={id} aria-labelledby={`${id}-title`} closedby="any">
        <h2 id={`${id}-title`} tabIndex={-1} autoFocus>{title}</h2>
        {children}
        <button type="button" class="button quiet wide" commandfor={id} command="close">
          {cancel}
        </button>
      </dialog>
    )
  }
}

/** What was just removed, with a way back. */
export function UndoBar(handle: Handle<{ text: string; undo: string; action: string; fields: Record<string, string> }>) {
  return () => {
    const { text, undo, action, fields } = handle.props
    return (
      <form method="post" action={action} class="undo" data-rmx-document>
        {Object.entries(fields).map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
        <span role="status">{text}</span>
        <button class="link">{undo}</button>
      </form>
    )
  }
}
