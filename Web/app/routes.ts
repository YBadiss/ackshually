import { form, get, post, put, route } from 'remix/routes'

export const routes = route({
  health: get('/up'),
  assets: get('/assets/*path'),
  file: get('/files/*name'),
  favicon: get('/favicon.ico'),
  home: get('/'),
  game: get('/games/:game'),
  /** Every change to a game, from the pages' forms: the field `do` says which. */
  changeGame: post('/games/:game/change'),
  session: get('/games/:game/sessions/:session'),
  answer: get('/games/:game/sessions/:session/answers/:answer'),
  rate: post('/games/:game/sessions/:session/answers/:answer/rating'),
  ask: post('/games/:game/sessions/:session/ask'),
  stopAnswer: post('/stop-answer'),
  /** A PDF, as the request's body. */
  addBook: put('/books'),
  sortBooks: post('/books/sort'),
  forgetBooks: post('/books/forget'),
  /** The books as sorted, into their games. */
  addBooks: post('/books/add'),
  settings: get('/settings'),
  setLook: post('/settings/look'),
  deleteAccount: post('/settings/delete-account'),
  picture: get('/books/:book/pages/:page'),
  pdf: get('/books/:book/pdf'),
  pdfjs: get('/pdfjs/*path'),
  signIn: form('/sign-in'),
  code: form('/sign-in/code'),
  newCode: post('/sign-in/new-code'),
  askIn: post('/sign-in/ask'),
  signOut: post('/sign-out'),
  letIn: form('/let-in/:token'),
})
