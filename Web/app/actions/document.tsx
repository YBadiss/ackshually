import type { Handle, RemixNode } from 'remix/component'
import { ImportMap } from 'remix/component/server'

import { getScriptEntry } from '../assets.ts'

export function Document(handle: Handle<{ title: string; children?: RemixNode }>) {
  return () => {
    const { href, importMap, preloads } = getScriptEntry()
    return (
      <html lang="en">
        <head>
          <meta charSet="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-visual" />
          <meta name="color-scheme" content="light dark" />
          <link rel="icon" href="data:," />
          <link rel="stylesheet" href="/trial.css" />
          <title>{handle.props.title}</title>
          <ImportMap value={importMap} />
          {preloads.map((p) => (
            <link key={p} rel="modulepreload" href={p} />
          ))}
          <script type="module" src={href}></script>
        </head>
        <body>{handle.props.children}</body>
      </html>
    )
  }
}
