import path from 'node:path'

import { openLazyFile } from 'remix/fs'
import { createFileResponse } from 'remix/response/file'
import { createController } from 'remix/router'

import { NotAdded, addBook } from '../added.ts'
import { assets } from '../assets.ts'
import { bookIds, bookPath, openBook } from '../books.ts'
import { previewPath } from '../previews.ts'
import { routes } from '../routes.ts'
import { askScripted } from '../scripted/ask.ts'
import { Document } from './document.tsx'
import { AddBooks } from './public/add-books.tsx'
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
    async styles({ request }) {
      return createFileResponse(openLazyFile(path.resolve('app/trial.css')), request, { cacheControl: 'no-cache' })
    },
    async home({ render }) {
      const ids = await bookIds()
      return render(
        <Document title="Rulebooks">
          <main class="books">
            <h1>Rulebooks</h1>
            <ul>
              {ids.map((id) => (
                <li key={id}>
                  <a href={routes.book.href({ id })} data-rmx-document>
                    {id}
                  </a>
                </li>
              ))}
            </ul>
            <AddBooks addHref={routes.add.href()} />
          </main>
        </Document>,
      )
    },
    async add({ request }) {
      const name = decodeURIComponent(request.headers.get('x-file-name') ?? 'rulebook.pdf')
      try {
        const id = await addBook(name, request.body)
        return Response.json({ id, href: routes.book.href({ id }) })
      } catch (e) {
        if (e instanceof NotAdded) return Response.json({ error: e.message }, { status: 422 })
        throw e
      }
    },
    async book({ render, params }) {
      const open = await openBook(params.id)
      if (!open) return notFound()
      const { book } = open
      const id = book.id
      return render(
        <Document title={id}>
          <RulebookViewer book={book} fileHref={routes.file.href({ id })} pagesHref={`${routes.book.href({ id })}/pages/`} askHref={routes.ask.href({ id })} />
        </Document>,
      )
    },
    async ask({ request, params }) {
      const open = await openBook(params.id)
      if (!open) return notFound()
      const { question, asked, pace } = (await request.json()) as { question?: unknown; asked?: unknown; pace?: unknown }
      if (typeof question !== 'string' || !question.trim()) return Response.json({ error: 'No question.' }, { status: 400 })
      return askScripted(open, question, Number.isInteger(asked) ? Math.abs(asked as number) : 0, typeof pace === 'number' ? Math.min(Math.max(pace, 0), 1) : 1)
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
