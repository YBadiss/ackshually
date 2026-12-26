import { css, type Handle, type RemixNode } from 'remix/component'
import { ImportMap } from 'remix/component/server'

import { getScriptEntry } from '../assets.ts'

export function Document(handle: Handle<{ title: string; children?: RemixNode }>) {
  return () => {
    const { href, importMap, preloads } = getScriptEntry()
    return (
      <html lang="en">
        <head>
          <meta charSet="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
          <meta name="color-scheme" content="light dark" />
          <link rel="icon" href="data:," />
          <title>{handle.props.title}</title>
          <ImportMap value={importMap} />
          {preloads.map((p) => (
            <link key={p} rel="modulepreload" href={p} />
          ))}
          <script type="module" src={href}></script>
        </head>
        <body mix={css({ margin: 0, font: '16px/1.4 system-ui, sans-serif' })}>{handle.props.children}</body>
      </html>
    )
  }
}
