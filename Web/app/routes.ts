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
  questions: get('/games/:game/questions'),
  gameSettings: get('/games/:game/settings'),
  answer: get('/games/:game/answers/:answer'),
  ask: post('/games/:game/ask'),
  /** Whether the books in play are read yet, and trying one again. */
  reading: get('/games/:game/reading'),
  readAgain: post('/games/:game/reading'),
  /** A recording becomes a question, and a line is said. */
  hear: post('/games/:game/hear'),
  say: post('/say'),
  /** Addresses from before the Ask screen. */
  oldSession: get('/games/:game/sessions/:session'),
  stopAnswer: post('/stop-answer'),
  /** A PDF, as the request's body. */
  addBook: put('/books'),
  /** Rulebooks on the web for a game's name; the first page of one; and one becomes the person's own. */
  findBooks: post('/books/find'),
  foundPicture: get('/books/found/:book/:page'),
  addFound: post('/books/found/:book'),
  sortBooks: post('/books/sort'),
  forgetBooks: post('/books/forget'),
  /** The books as sorted, into their games. */
  addBooks: post('/books/add'),
  settings: get('/settings'),
  howItWorks: get('/how-it-works'),
  setLook: post('/settings/look'),
  makeInvite: post('/settings/invites'),
  cancelInvite: post('/settings/invites/:id/cancel'),
  deleteAccount: post('/settings/delete-account'),
  /** For the people who run ackshually: usage, spend and daily limits. */
  admin: get('/admin'),
  setLimits: post('/admin/limits'),
  picture: get('/books/:book/pages/:page'),
  photo: get('/photos/:photo'),
  pdf: get('/books/:book/pdf'),
  pdfjs: get('/pdfjs/*path'),
  signIn: form('/sign-in'),
  code: form('/sign-in/code'),
  newCode: post('/sign-in/new-code'),
  signOut: post('/sign-out'),
  /** An invitation link. */
  join: form('/join/:token'),
  /** Where to get the iPhone app, for anyone. */
  app: get('/app'),
  /** After joining on an iPhone: get the app. */
  welcome: get('/welcome'),
  /** Opens the iPhone app, signed in. */
  openApp: get('/open-app'),
})
