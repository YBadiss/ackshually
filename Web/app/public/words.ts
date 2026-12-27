// The page's words. The key is the English text, as in the app's String Catalog, and the French is the app's wherever
// it has the same words. `%@` is filled in, in order.

const french: Record<string, string> = {
  'Settle a rules dispute without leaving the table.': 'Tranchez un point de règle sans quitter la table.',
  Email: 'E-mail',
  'Send Code': 'Envoyer le code',
  'By invitation only for now. We’ll email you a 6-digit code: there’s no password.': 'Sur invitation pour l’instant. Nous vous enverrons un code à 6 chiffres par e-mail : pas de mot de passe.',
  'That doesn’t look like an email address.': 'Cela ne ressemble pas à une adresse e-mail.',
  'Too many codes for this email. Try again in %@ minutes.': 'Trop de codes pour cet e-mail. Réessayez dans %@ minutes.',
  'Too many tries. Wait a minute and try again.': 'Trop d’essais. Attendez une minute et réessayez.',
  'Something went wrong. Try again in a moment.': 'Un problème est survenu. Réessayez dans un instant.',
  'Enter the code sent to %@': 'Entrez le code envoyé à %@',
  '6-digit code': 'Code à 6 chiffres',
  'Sign In': 'Se connecter',
  'Send a New Code': 'Envoyer un nouveau code',
  'Use Another Email': 'Utiliser un autre e-mail',
  'A new code is on its way.': 'Un nouveau code est en route.',
  'Wrong or expired code. Check the latest email, or send a new code.': 'Code erroné ou expiré. Regardez le dernier e-mail, ou envoyez un nouveau code.',
  'Nothing after a minute? Look in spam. Only invited people get a code.': 'Rien après une minute ? Regardez dans les spams. Seules les personnes invitées reçoivent un code.',
  'Ask for an Invitation': 'Demander une invitation',
  'Your request is on its way. If it’s accepted, you’ll get an email at %@.': 'Votre demande est partie. Si elle est acceptée, vous recevrez un e-mail à %@.',
  'Let %@ in?': 'Inviter %@ ?',
  'They’ll get an email that says how to sign in.': 'Cette personne recevra un e-mail qui explique comment se connecter.',
  'Let Them In': 'Inviter',
  '%@ is invited': '%@ est invité(e)',
  'The email is on its way.': 'L’e-mail est en route.',
  'This link doesn’t work anymore': 'Ce lien ne fonctionne plus',
  'The request was already accepted, or it’s more than 30 days old.': 'La demande a déjà été acceptée, ou elle a plus de 30 jours.',
  'Sign Out': 'Se déconnecter',
  'Privacy policy': 'Confidentialité',
  'You’re signed in': 'Vous êtes connecté(e)',
  'Your games will be here soon. For now, they’re in the iPhone app.': 'Vos jeux seront bientôt ici. Pour l’instant, ils sont dans l’app iPhone.',
  'Page not found': 'Page introuvable',
  'My Games': 'Mes jeux',
}

export type Language = 'en' | 'fr'
export type Words = (text: string, ...values: (string | number)[]) => string

export const words =
  (language: Language): Words =>
  (text, ...values) => {
    let n = 0
    return ((language === 'fr' && french[text]) || text).replace(/%@/g, () => String(values[n++] ?? ''))
  }

export const hasFrench = (text: string): boolean => text in french

/** The browser's first choice between the two. */
export function languageFrom(acceptLanguage: string | null): Language {
  const wanted = (acceptLanguage ?? '')
    .split(',')
    .map((part) => {
      const [tag = '', ...rest] = part.trim().split(';')
      return { tag: tag.toLowerCase().split('-')[0], q: Number(rest.find((r) => r.trim().startsWith('q='))?.split('=')[1] ?? 1) }
    })
    .filter((l) => (l.tag === 'en' || l.tag === 'fr') && l.q > 0)
    .sort((a, b) => b.q - a.q)
  return wanted[0]?.tag === 'fr' ? 'fr' : 'en'
}
