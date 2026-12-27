import { createAssetServer, type ScriptEntry } from 'remix/assets'
import { getContext } from 'remix/middleware/async-context'
import { createContextKey, type Middleware } from 'remix/router'

import { PDFJS_URL } from './public/viewer/pdfjs-url.ts'

const production = process.env.NODE_ENV === 'production'

export const assets = createAssetServer({
  basePath: '/assets',
  rootDir: process.cwd(),
  allowFiles: ['app/**/public/**'],
  allowPackages: ['remix'],
  minify: production,
  // PDF.js is served as it is (`/pdfjs/`). Minified, its address ends up inside the import, where it's looked up as a file.
  scripts: { external: [PDFJS_URL] },
  fingerprint: production,
  watch: process.env.WATCH === '1',
})

const key = createContextKey<ScriptEntry>()

export function loadScriptEntry(): Middleware<{ key: typeof key; value: ScriptEntry }> {
  return async (context, next) => {
    context.set(key, await assets.getScriptEntry('app/public/entry.ts'))
    return next()
  }
}

export const getScriptEntry = (): ScriptEntry => getContext().get(key)
