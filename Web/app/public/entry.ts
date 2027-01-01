import { run } from 'remix/component'
import { detectMultipleImportMapSupport, importModule, preloadShim } from 'remix/multiple-import-maps-polyfill'

import { playHowItWorks } from './how-it-works.ts'

run({
  async loadModule(moduleUrl, exportName) {
    const component = (await importModule(moduleUrl))[exportName]
    if (typeof component !== 'function') throw new Error(`Unknown component: ${moduleUrl}#${exportName}`)
    return component
  },
  async processClientEntryPreloads(preloads) {
    if (await detectMultipleImportMapSupport()) return preloads
    preloadShim(preloads)
    return []
  },
})

playHowItWorks()

// Pages say "Tonight" in the reader's time.
document.cookie = `tz=${encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone)}; path=/; max-age=31536000; samesite=lax`

// Buttons that open a dialog (`command="show-modal"`), for browsers from before 2026.
if (!('commandForElement' in HTMLButtonElement.prototype)) {
  addEventListener('click', (e) => {
    const button = (e.target as Element).closest?.('button[commandfor]')
    const dialog = button && document.getElementById(button.getAttribute('commandfor')!)
    if (!(dialog instanceof HTMLDialogElement)) return
    if (button!.getAttribute('command') === 'close') dialog.close()
    else dialog.showModal()
  })
}
