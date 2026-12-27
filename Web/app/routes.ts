import { form, get, post, route } from 'remix/routes'

export const routes = route({
  health: get('/up'),
  assets: get('/assets/*path'),
  file: get('/files/*name'),
  home: get('/'),
  signIn: form('/sign-in'),
  code: form('/sign-in/code'),
  newCode: post('/sign-in/new-code'),
  askIn: post('/sign-in/ask'),
  signOut: post('/sign-out'),
  letIn: form('/let-in/:token'),
})
