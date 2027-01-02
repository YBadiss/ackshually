// GET /privacy: the privacy policy, in English and French. Change it with what the server keeps or who it shares with.

const UPDATED = '2027-01-02'
const escape = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

export function privacyPage(contact: string): string {
  const mail = `<a href="mailto:${escape(contact)}">${escape(contact)}</a>`
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Ackshually: privacy</title>
<link rel="icon" href="/favicon.ico">
<style>/* The site's colours (design/tokens.css) and its bar. */
:root{color-scheme:light dark}
body{margin:0;background:light-dark(#f3ece1,#1c1916);color:light-dark(#1f1a16,#f3ede6);font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
a{color:light-dark(#a2412b,#e2775c)}
.bar{position:sticky;top:0;display:flex;align-items:center;justify-content:space-between;height:54px;padding:0 18px;background:light-dark(#e2d3bd,#0e0c0a);border-bottom:1px solid light-dark(#c9b79e,#3a332c)}
.bar a{font-weight:600;text-decoration:none}.bar .name{display:flex;align-items:flex-end;gap:9px;height:100%;line-height:54px;color:inherit;font-weight:700;font-size:18px}
main{max-width:42rem;margin:0 auto;padding:24px 22px 40px;scroll-margin-top:54px}
h1{font-size:23px;line-height:1.25}h2{margin-top:28px;font-size:18px}hr{margin:0;border:0;border-top:1px solid light-dark(#c9b79e,#3a332c)}small{opacity:.7}</style>
</head><body>
<header class="bar"><a class="name" href="/"><img src="/favicon.ico" alt="" width="40" height="40">ackshually</a><a href="#fr">Français</a></header>
<main>
<h1>Ackshually: privacy</h1>
<p>Ackshually answers rules questions about your board games. No ads, no tracking, and nothing is sold.</p>
<h2>What we keep</h2>
<ul>
<li><b>Your account:</b> your email address, your name if whoever invited you gave it, who invited you, and when you signed in. The person whose link you used sees your email address in their list of invitations.</li>
<li><b>Your library:</b> your games, the rulebooks you add (the PDF files), your sessions, questions, the photos you add to them, answers and ratings. A photo loses its location and date before it is sent.</li>
<li><b>Technical records:</b> when requests are made, what they cost, errors, and IP addresses. Not your questions or answers.</li>
</ul>
<p>To improve Ackshually we also count how it is used: how many questions each person asks, about which games, and when someone was last here.</p>
<p>Each night, Claude also reads the day's questions and answers and lists those where the answer may have gone wrong. It isn't told who asked. The person who runs Ackshually reads that list, with the questions in it but not who asked them, to improve the answers.</p>
<p>When you ask out loud in the iPhone app, Apple's speech recognition turns it into text, and we never receive the recording. On the web and in the Android app, the recording goes through our server to Google, which turns it into text. We don't keep it.</p>
<h2>Who else handles it</h2>
<ul>
<li><b>Anthropic</b> (Claude) receives your questions, their photos and the rulebooks, to answer, and the questions and answers again for the nightly list. It doesn't train its models on them.</li>
<li><b>Brave Search</b> receives the names of the games you search for, not who is searching.</li>
<li><b>Google</b> receives the answers said out loud, to turn them into speech. On the web and in the Android app, it also receives the recording of your question, with the game's vocabulary, to turn it into text. It isn't told who asked. It doesn't train its models on them, and keeps recordings and their text for up to 55 days to detect abuse. In the Android app, Google's scanner photographs paper rulebooks: the pages are processed on your phone, and Google receives technical details about the scanner's use (phone model, app version, errors), not the pages.</li>
<li><b>DigitalOcean</b> runs our server and <b>PlanetScale</b> our database.</li>
<li><b>Resend</b> sends our emails.</li>
<li><b>Apple</b> distributes the iPhone app, with TestFlight, and <b>Google</b> the Android app, with Google Play.</li>
</ul>
<p>These companies may process data in the United States. Apart from that list, the person who runs Ackshually could technically read what is kept, and does so only to fix a problem or answer a request from you.</p>
<h2>How long</h2>
<p>As long as you have an account. Deleting a game hides it but doesn't erase it. <b>Settings › Account › Delete Account</b> erases your account, your library and what the nightly list says about your questions at once, and backups lose them within 30 days. A rulebook that someone else also added stays in their library.</p>
<h2>Your rights</h2>
<p>You can ask for a copy of your data, a correction or its deletion, and complain to your data protection authority. Write to ${mail}.</p>
<p><small>Updated ${UPDATED}</small></p>
</main>
<hr>
<main id="fr" lang="fr">
<h1>Ackshually : confidentialité</h1>
<p>Ackshually répond aux questions de règles sur tes jeux de société. Pas de publicité, pas de pistage, et rien n'est vendu.</p>
<h2>Ce que nous conservons</h2>
<ul>
<li><b>Ton compte :</b> ton adresse e-mail, ton nom si la personne qui t'a invité l'a donné, qui t'a invité et quand tu t'es connecté. La personne dont tu as utilisé le lien voit ton adresse e-mail dans la liste de ses invitations.</li>
<li><b>Ta ludothèque :</b> tes jeux, les livrets de règles que tu ajoutes (les fichiers PDF), tes parties, tes questions, les photos que tu y ajoutes, les réponses et tes évaluations. Une photo perd son lieu et sa date avant d'être envoyée.</li>
<li><b>Des données techniques :</b> le moment et le coût des requêtes, les erreurs et les adresses IP. Pas tes questions ni les réponses.</li>
</ul>
<p>Pour améliorer Ackshually, nous comptons aussi son utilisation : combien de questions chaque personne pose, sur quels jeux, et la date de sa dernière visite.</p>
<p>Chaque nuit, Claude relit aussi les questions et les réponses du jour et dresse la liste de celles dont la réponse semble douteuse. Il ne sait pas qui a posé les questions. La personne qui gère Ackshually lit cette liste, avec les questions qui y figurent mais sans savoir qui les a posées, pour améliorer les réponses.</p>
<p>Quand tu poses une question à voix haute dans l'app iPhone, la reconnaissance vocale d'Apple la transcrit, et nous ne recevons jamais l'enregistrement. Sur le web et dans l'app Android, l'enregistrement passe par notre serveur puis va à Google, qui le transcrit. Nous ne le conservons pas.</p>
<h2>Qui d'autre les traite</h2>
<ul>
<li><b>Anthropic</b> (Claude) reçoit tes questions, leurs photos et les livrets, pour y répondre, puis de nouveau les questions et les réponses pour la liste de la nuit. Il n'entraîne pas ses modèles avec.</li>
<li><b>Brave Search</b> reçoit les noms des jeux que tu cherches, pas qui les cherche.</li>
<li><b>Google</b> reçoit les réponses dites à voix haute, pour en faire de la parole. Sur le web et dans l'app Android, il reçoit aussi l'enregistrement de ta question, avec le vocabulaire du jeu, pour la transcrire. Il ne sait pas qui l'a posée. Il n'entraîne pas ses modèles avec, et garde les enregistrements et leur texte jusqu'à 55 jours pour repérer les abus. Dans l'app Android, le scanner de Google photographie les livrets en papier : les pages sont traitées sur ton téléphone, et Google reçoit des détails techniques sur l'usage du scanner (modèle du téléphone, version de l'app, erreurs), pas les pages.</li>
<li><b>DigitalOcean</b> héberge notre serveur et <b>PlanetScale</b> notre base de données.</li>
<li><b>Resend</b> envoie nos e-mails.</li>
<li><b>Apple</b> distribue l'app iPhone, avec TestFlight, et <b>Google</b> l'app Android, avec Google Play.</li>
</ul>
<p>Ces entreprises peuvent traiter des données aux États-Unis. En dehors de cette liste, la personne qui gère Ackshually pourrait techniquement lire ce qui est conservé, et ne le fait que pour corriger un problème ou répondre à ta demande.</p>
<h2>Combien de temps</h2>
<p>Tant que tu as un compte. Supprimer un jeu le masque sans l'effacer. <b>Réglages › Compte › Supprimer le compte</b> efface aussitôt ton compte, ta ludothèque et ce que la liste de la nuit dit de tes questions, et les sauvegardes les perdent sous 30 jours. Un livret que quelqu'un d'autre a aussi ajouté reste dans sa ludothèque.</p>
<h2>Tes droits</h2>
<p>Tu peux demander une copie de tes données, une correction ou leur suppression, et saisir ton autorité de protection des données (la CNIL en France). Écris à ${mail}.</p>
<p><small>Mis à jour le ${UPDATED}</small></p>
</main>
</body></html>
`
}
