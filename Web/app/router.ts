import { asyncContext } from 'remix/middleware/async-context'
import { render } from 'remix/middleware/render'
import { createRouter, type RouterContext } from 'remix/router'

import controller from './actions/controller.tsx'
import { assets, loadScriptEntry } from './assets.ts'
import { routes } from './routes.ts'

export const router = createRouter({ middleware: [asyncContext(), loadScriptEntry(), render({ assets })] })

declare module 'remix' {
  interface RouterTypes {
    context: RouterContext<typeof router>
  }
}

router.map(routes, controller)
