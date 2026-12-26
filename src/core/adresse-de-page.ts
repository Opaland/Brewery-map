/**
 * L'adresse d'une page statique (S411, #380), à part de `pages.ts` : ce
 * fichier n'importe rien, et les tests de bout en bout le lisent sans
 * charger les départements ni le schéma.
 */

/**
 * L'identifiant d'adresse d'une fiche, tiré de son nom : minuscules sans
 * accent, chiffres et tirets. Le nom est stable — un lot ne peut pas le
 * changer (`changementsSchema`, `curation.ts`), et un test d'ici le
 * vérifie : l'adresse publiée l'est donc aussi.
 */
export function identifiantDAdresse(nom: string): string {
  return nom
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/ß/g, 'ss')
    .replace(/&/g, ' et ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/**
 * L'identifiant de chaque fiche, par son nom. Échoue en nommant les fiches
 * si deux noms donnent la même adresse, ou si un nom n'en donne aucune : le
 * build s'arrête plutôt que d'écraser une page par une autre (§6quater).
 */
export function identifiants(brasseries: readonly { n: string }[]): Map<string, string> {
  const parId = new Map<string, string>()
  const parNom = new Map<string, string>()
  for (const { n } of brasseries) {
    const id = identifiantDAdresse(n)
    if (id === '') throw new Error(`pages : « ${n} » ne donne aucune adresse de page`)
    const autre = parId.get(id)
    if (autre !== undefined) throw new Error(`pages : « ${autre} » et « ${n} » donnent la même adresse (${id})`)
    parId.set(id, n)
    parNom.set(n, id)
  }
  return parNom
}

/** La politique d'une page statique : aucun script, rien hors de l'origine. */
export const POLITIQUE_DES_PAGES = "default-src 'none'; style-src 'self'; img-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'"

