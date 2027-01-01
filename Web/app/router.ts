import { asyncContext } from 'remix/middleware/async-context'
import { cop } from 'remix/middleware/cop'
import { csp } from 'remix/middleware/csp'
import { formData } from 'remix/middleware/form-data'
import { render } from 'remix/middleware/render'
import { createRouter, type RouterContext } from 'remix/router'

import { assets, loadScriptEntry } from './assets.ts'
import controller, { codeController, signInController } from './controller.tsx'
import { joinController } from './join.tsx'
import { person } from './person.ts'
import { problems } from './problems.tsx'
import { routes } from './routes.ts'

export const router = createRouter({
  middleware: [
    asyncContext(),
    cop(),
    csp({
      policy: ({ nonce }) => ({
        defaultSrc: ["'self'"],
        // The WebAssembly is PDF.js's picture decoders.
        scriptSrc: ["'self'", `'nonce-${nonce}'`, "'wasm-unsafe-eval'"],
        workerSrc: ["'self'", 'blob:'],
        fontSrc: ["'self'", 'data:', 'blob:'],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        objectSrc: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      }),
    }),
    formData(),
    person(),
    loadScriptEntry(),
    render({ assets }),
    problems(),
  ],
})

declare module 'remix' {
  interface RouterTypes {
    context: RouterContext<typeof router>
  }
}

router.map(routes, controller)
router.map(routes.signIn, signInController)
router.map(routes.code, codeController)
router.map(routes.join, joinController)
