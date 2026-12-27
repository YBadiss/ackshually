import { get, post, route } from 'remix/routes'

export const routes = route({
  assets: get('/assets/*path'),
  pdfjs: get('/pdfjs/*path'),
  styles: get('/trial.css'),
  home: get('/'),
  add: post('/books'),
  book: get('/books/:id'),
  ask: post('/books/:id/ask'),
  preview: get('/books/:id/pages/:page'),
  file: get('/books/:id/file'),
})
