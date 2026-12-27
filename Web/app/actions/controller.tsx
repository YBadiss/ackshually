import path from 'node:path'

import { css } from 'remix/component'
import { openLazyFile } from 'remix/fs'
import { createFileResponse } from 'remix/response/file'
import { createController } from 'remix/router'

import { assets } from '../assets.ts'
import { bookIds, bookPath, loadBook } from '../books.ts'
import { previewPath } from '../previews.ts'
import { routes } from '../routes.ts'
import { Document } from './document.tsx'
import { RulebookViewer } from './public/rulebook-viewer.tsx'

const notFound = () => new Response('Not Found', { status: 404 })
const pdfjs = path.resolve('node_modules/pdfjs-dist')

export default createController(routes, {
  actions: {
    async assets({ request }) {
      return (await assets.fetch(request)) ?? notFound()
    },
    async pdfjs({ request, params }) {
      const file = path.resolve(pdfjs, params.path ?? '')
      if (!file.startsWith(pdfjs + path.sep)) return notFound()
      try {
        return await createFileResponse(openLazyFile(file), request, { cacheControl: 'public, max-age=3600' })
      } catch {
        return notFound()
      }
    },
    async home({ render }) {
      const ids = await bookIds()
      return render(
        <Document title="Rulebooks">
          <main mix={css({ padding: '24px', maxWidth: '40rem', margin: '0 auto' })}>
            <h1>Rulebooks</h1>
            {ids.map((id) => (
              <p key={id}>
                <a href={routes.book.href({ id })}>{id}</a>
              </p>
            ))}
          </main>
        </Document>,
      )
    },
    async book({ render, params }) {
      const book = await loadBook(params.id)
      if (!book) return notFound()
      return render(
        <Document title={book.id}>
          <RulebookViewer book={book} fileHref={routes.file.href({ id: book.id })} pagesHref={`${routes.book.href({ id: book.id })}/pages/`} />
        </Document>,
      )
    },
    async preview({ request, params }) {
      const page = Number(params.page)
      if (!(await bookIds()).includes(params.id) || !Number.isInteger(page)) return notFound()
      try {
        return await createFileResponse(openLazyFile(previewPath(params.id, page)), request, { cacheControl: 'private, max-age=3600' })
      } catch {
        return notFound()
      }
    },
    async file({ request, params }) {
      if (!(await bookIds()).includes(params.id)) return notFound()
      // A strong ETag: with a weak one, the browser's `If-Range` never matches and a part request gets the whole file.
      return createFileResponse(openLazyFile(bookPath(params.id)), request, {
        cacheControl: 'private, max-age=3600',
        etag: 'strong',
        digest: async (file) => `${file.size}-${file.lastModified}`,
      })
    },
  },
})
