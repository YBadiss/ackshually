import { get, route } from 'remix/routes'

export const routes = route({
  assets: get('/assets/*path'),
  pdfjs: get('/pdfjs/*path'),
  home: get('/'),
  book: get('/books/:id'),
  file: get('/books/:id/file'),
})
