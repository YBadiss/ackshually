import type { Handle, RemixNode } from 'remix/component'
import { ImportMap } from 'remix/component/server'
import { getContext } from 'remix/middleware/async-context'
import { getCspNonce } from 'remix/middleware/csp'

import { getScriptEntry } from '../assets.ts'
import { logo, stylesheet } from '../files.ts'
import { chosenLook } from '../look.ts'
import type { Language } from '../public/words.ts'

export function Document(handle: Handle<{ title?: string; language: Language; children?: RemixNode }>) {
  return () => {
    const { href, importMap, preloads } = getScriptEntry()
    const nonce = getCspNonce(getContext())
    const { title, language, children } = handle.props
    const look = chosenLook()
    return (
      <html lang={language} data-theme={look}>
        <head>
          <meta charSet="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-visual" />
          <meta name="color-scheme" content={look ?? 'light dark'} />
          {look !== 'dark' && <meta name="theme-color" content="#e2d3bd" media={look ? undefined : '(prefers-color-scheme: light)'} />}
          {look !== 'light' && <meta name="theme-color" content="#0e0c0a" media={look ? undefined : '(prefers-color-scheme: dark)'} />}
          <meta name="robots" content="noindex" />
          <link rel="icon" type="image/png" href={logo.href} />
          <link rel="apple-touch-icon" href={logo.href} />
          <link rel="stylesheet" href={stylesheet.href} />
          <title>{title ? `${title} · ackshually` : 'ackshually'}</title>
          <ImportMap value={importMap} />
          {preloads.map((p) => (
            <link key={p} rel="modulepreload" href={p} nonce={nonce} />
          ))}
          <script type="module" src={href} nonce={nonce}></script>
        </head>
        <body>{children}</body>
      </html>
    )
  }
}
