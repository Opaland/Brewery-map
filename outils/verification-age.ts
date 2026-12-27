import { JSDOM, VirtualConsole } from 'jsdom'

/**
 * Répondre « +18 » à une vérification de l'âge (S386, décision de Cédric du
 * 02/12 : « oui, apprends-lui à passer la vérification de l'âge »).
 *
 * Seul le formulaire de l'extension WordPress « Age Gate » est reconnu :
 * `form.age-gate-form`, bouton `age_gate[confirm]` qui vaut 1 pour « oui ».
 * Une autre forme reste « à relancer » jusqu'à ce qu'une brasserie en ait
 * besoin (hors périmètre de S386). Rien d'autre ne se contourne.
 *
 * S620 (#404) : la page est lue par `jsdom`, et `FormData` dit ce qu'un
 * navigateur enverrait. Des expressions régulières le faisaient, avec six
 * écarts connus. `jsdom` n'exécute aucun script et ne charge rien par défaut :
 * la page reste une donnée.
 */

/** Les champs à envoyer pour répondre « oui », ou `null` si la page n'est pas une vérification « Age Gate ». */
export function reponseVerificationAge(html: string): URLSearchParams | null {
  // Presque aucune page n'en est une : on n'analyse que celles qui la nomment.
  if (!html.includes('age-gate-form')) return null
  // Console muette : une feuille de style cassée écrirait dans la sortie de `controler`.
  const { window } = new JSDOM(html, { virtualConsole: new VirtualConsole() })
  try {
    const formulaire = window.document.querySelector<HTMLFormElement>('form.age-gate-form')
    const oui = formulaire?.querySelector<HTMLButtonElement>('button[name="age_gate[confirm]"][value="1"]')
    if (formulaire == null || oui == null) return null
    const champs = new URLSearchParams()
    // Un fichier vide n'a rien à dire à une vérification de l'âge.
    for (const [nom, valeur] of new window.FormData(formulaire)) if (typeof valeur === 'string') champs.append(nom, valeur)
    champs.set('age_gate[confirm]', '1')
    return champs
  } finally {
    window.close()
  }
}

/** « nom=valeur » de chaque `Set-Cookie`, sans ses attributs, à renvoyer en en-tête `Cookie`. */
export function cookiesRendus(setCookies: readonly string[]): string {
  return setCookies
    .map((c) => c.split(';')[0]?.trim() ?? '')
    .filter((c) => c.includes('='))
    .join('; ')
}
