/**
 * Répondre « +18 » à une vérification de l'âge (S386, décision de Cédric du
 * 02/12 : « oui, apprends-lui à passer la vérification de l'âge »).
 *
 * Seul le formulaire de l'extension WordPress « Age Gate » est reconnu :
 * `form.age-gate-form`, bouton `age_gate[confirm]` qui vaut 1 pour « oui ».
 * Une autre forme reste « à relancer » jusqu'à ce qu'une brasserie en ait
 * besoin (hors périmètre de S386). Rien d'autre ne se contourne.
 */

const attribut = (balise: string, nom: string): string | undefined =>
  new RegExp(`\\b${nom}\\s*=\\s*(["'])(.*?)\\1`, 'is').exec(balise)?.[2]

/** Les champs à envoyer pour répondre « oui », ou `null` si la page n'est pas une vérification « Age Gate ». */
export function reponseVerificationAge(html: string): URLSearchParams | null {
  const formulaire = /<form\b[^>]*\bclass\s*=\s*(["'])[^"']*\bage-gate-form\b[^"']*\1[^>]*>([\s\S]*?)<\/form>/i.exec(html)?.[2]
  if (formulaire === undefined) return null
  const boutons = [...formulaire.matchAll(/<button\b[^>]*>/gi)].map((m) => m[0])
  const oui = boutons.find((b) => attribut(b, 'name') === 'age_gate[confirm]' && attribut(b, 'value') === '1')
  if (oui === undefined) return null
  const champs = new URLSearchParams()
  for (const [balise] of formulaire.matchAll(/<input\b[^>]*>/gi)) {
    const nom = attribut(balise, 'name')
    if (nom === undefined || !nom.startsWith('age_gate[')) continue
    const type = (attribut(balise, 'type') ?? 'text').toLowerCase()
    // Une case non cochée ne part pas, comme dans un navigateur.
    if ((type === 'checkbox' || type === 'radio') && !/\bchecked\b/i.test(balise)) continue
    champs.append(nom, attribut(balise, 'value') ?? '')
  }
  champs.set('age_gate[confirm]', '1')
  return champs
}

/** « nom=valeur » de chaque `Set-Cookie`, sans ses attributs, à renvoyer en en-tête `Cookie`. */
export function cookiesRendus(setCookies: readonly string[]): string {
  return setCookies
    .map((c) => c.split(';')[0]?.trim() ?? '')
    .filter((c) => c.includes('='))
    .join('; ')
}
