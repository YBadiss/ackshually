// The emails the server sends: a sign-in code, an invite, and to the admins, someone asking for one. Resend's HTTP API (droplets can't use the SMTP
// ports); another provider is another `Mailer`. Addresses and codes never go to the logs.

export interface Email {
  to: string
  subject: string
  text: string
}

export interface Mailer {
  send(email: Email): Promise<void>
}

export type EmailLanguage = 'en' | 'fr'
export const emailLanguage = (v: unknown): EmailLanguage => (typeof v === 'string' && /^fr\b/i.test(v) ? 'fr' : 'en')

export function resendMailer(o: { apiKey: string; from: string; baseURL?: string }): Mailer {
  return {
    async send(email) {
      const res = await fetch(`${o.baseURL ?? 'https://api.resend.com'}/emails`, {
        method: 'POST',
        headers: { authorization: `Bearer ${o.apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({ from: o.from, to: [email.to], subject: email.subject, text: email.text }),
        signal: AbortSignal.timeout(10_000),
      })
      await res.body?.cancel()
      // Only the status: the body can repeat the address.
      if (!res.ok) throw new Error(`Resend answered ${res.status}`)
    },
  }
}

export function codeEmail(to: string, code: string, language: EmailLanguage, minutes: number): Email {
  return language === 'fr'
    ? {
        to,
        subject: `${code} est votre code Ackshually`,
        text: `Votre code de connexion : ${code}\n\nIl est valable ${minutes} minutes. Si vous n'avez rien demandé, ignorez cet e-mail et ne donnez ce code à personne.\n`,
      }
    : {
        to,
        subject: `${code} is your Ackshually code`,
        text: `Your sign-in code: ${code}\n\nIt works for ${minutes} minutes. If you didn't ask for it, ignore this email and don't give the code to anyone.\n`,
      }
}

/** `from`: the email of the person inviting (an admin's invites don't say). `links`: where to use it, '' = not yet. */
export function inviteEmail(to: string, language: EmailLanguage, links: { site: string; install: string }, from?: string): Email {
  const fr = language === 'fr'
  const parts = fr
    ? [
        from && `${from} vous invite sur Ackshually.`,
        "Ackshually répond aux questions de règles de vos jeux de société, avec la page du livret à l'appui.",
        links.site && `Sur un téléphone ou un ordinateur : ${links.site}`,
        links.install && `L'app pour iPhone, avec TestFlight d'Apple : ${links.install}`,
        "Connectez-vous avec cette adresse e-mail : vous recevrez un code, il n'y a pas de mot de passe.",
      ]
    : [
        from && `${from} invited you to Ackshually.`,
        'Ackshually answers rules questions about your board games and shows the page of the rulebook.',
        links.site && `On any phone or computer: ${links.site}`,
        links.install && `The iPhone app, through Apple's TestFlight: ${links.install}`,
        "Sign in with this email address: you'll get a code, there's no password.",
      ]
  return { to, subject: fr ? 'Vous êtes invité(e) sur Ackshually' : "You're invited to Ackshually", text: `${parts.filter(Boolean).join('\n\n')}\n` }
}

/** To an admin: someone without an invitation asked for one. Opening the link lets nobody in by itself (mail programs
 *  open links to check them): its page has the button. */
export function accessEmail(to: string, from: string, link: string): Email {
  return { to, subject: `Ackshually: ${from} asks for an invitation`, text: `${from} would like to use Ackshually.\n\nLet them in: ${link}\n\nThe link works for 30 days. If you don't know them, ignore this email: nothing happens.\n` }
}

/** Someone wrote to the server's own address: Resend keeps the message, the admins are told. */
export function receivedEmail(to: string, from: string, subject: string): Email {
  return { to, subject: `Ackshually: email from ${from}`, text: `From: ${from}\nSubject: ${subject}\n\nRead it in Resend: https://resend.com/emails/receiving\n` }
}
