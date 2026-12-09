/**
 * Répondre « +18 » à une vérification de l'âge (S386, décision de Cédric du
 * 02/12 : « oui, apprends-lui à passer la vérification de l'âge »).
 *
 * Seul le formulaire de l'extension WordPress « Age Gate » est reconnu :
 * `form.age-gate-form`, bouton `age_gate[confirm]` qui vaut 1 pour « oui ».
 * La réponse porte tous les champs nommés du formulaire (S423).
 * Une autre forme reste « à relancer » jusqu'à ce qu'une brasserie en ait
 * besoin (hors périmètre de S386). Rien d'autre ne se contourne.
 */

// Le nom seul, pas `data-name` (S423, revue adverse) ; la valeur décodée de ses entités.
const attribut = (balise: string, nom: string): string | undefined => {
  const brut = new RegExp(`(?<![\\w-])${nom}\\s*=\\s*(["'])(.*?)\\1`, 'is').exec(balise)?.[2]
  return brut === undefined ? undefined : decoderEntites(brut)
}

const ENTITES: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>' }
const decoderEntites = (texte: string): string =>
  texte.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (tout, e: string) => {
    if (e.startsWith('#')) {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : tout
    }
    return ENTITES[e.toLowerCase()] ?? tout
  })

/** Ce qu'un navigateur n'envoie pas avec le formulaire. */
const TYPES_NON_ENVOYES = new Set(['submit', 'button', 'image', 'reset', 'file'])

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
    // Tous les champs nommés, comme un navigateur : brasserie-respekt.fr refuse
    // la réponse sans `action=age_gate_submit` (S423, 09/12).
    if (nom === undefined || nom === '') continue
    const type = (attribut(balise, 'type') ?? 'text').toLowerCase()
    if (TYPES_NON_ENVOYES.has(type) || /(?<![\w-])disabled\b/i.test(balise.replace(/(["']).*?\1/gs, ''))) continue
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
