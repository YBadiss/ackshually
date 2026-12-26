import { createAssetServer, type ScriptEntry } from 'remix/assets'
import { getContext } from 'remix/middleware/async-context'
import { createContextKey, type Middleware } from 'remix/router'

const production = process.env.NODE_ENV === 'production'

export const assets = createAssetServer({
  basePath: '/assets',
  rootDir: process.cwd(),
  allowFiles: ['app/routes.ts', 'app/**/public/**'],
  allowPackages: ['remix'],
  // PDF.js is served as published (`/pdfjs/`): already minified, and it needs its workers, fonts and wasm by URL.
  scripts: { external: ['/pdfjs/legacy/build/pdf.min.mjs'] },
  minify: production,
  fingerprint: production,
  watch: !production,
})

const key = createContextKey<ScriptEntry>()

export function loadScriptEntry(): Middleware<{ key: typeof key; value: ScriptEntry }> {
  return async (context, next) => {
    context.set(key, await assets.getScriptEntry('app/actions/public/entry.ts'))
    return next()
  }
}

export const getScriptEntry = (): ScriptEntry => getContext().get(key)
