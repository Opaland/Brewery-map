/**
 * Les cinq catégories de vente, sans dépendance à Zod : ce fichier part dans
 * le bundle, le schéma n'y part pas (la validation a lieu au build).
 *
 * Les codes suivent le prompt v2 de Cédric : 0 est « À confirmer », une
 * catégorie à part entière et non une erreur. Le 4 vient de sa demande du
 * 28/10 (S368, `docs/DECISIONS.md`) : on boit sur place, sans pouvoir
 * acheter à emporter.
 */
export const CATEGORIES = {
  0: 'À confirmer',
  1: 'Acheter et consommer sur place',
  2: 'Acheter seulement',
  3: 'Pas de vente',
  4: 'Consommer sur place seulement',
} as const

/**
 * Ordre d'affichage : de ce qu'on peut le plus faire à ce qui n'est pas
 * établi. Le 4 suit le 1 : on y boit aussi sur place.
 */
export const ORDRE_CATEGORIES = [1, 4, 2, 3, 0] as const

type Code = (typeof ORDRE_CATEGORIES)[number]

/**
 * Deux raccourcis (S400, #347, audit du 02/12) : ils cochent en un geste les
 * catégories que leur nom désigne. Tirés des noms ci-dessus, sans rien
 * inventer : « consommer sur place » pour boire sur place, « Acheter » en
 * tête pour acheter. Un nom qui change change le raccourci, et
 * `tests/unit/categories.test.ts` le voit.
 */
export const RACCOURCIS_CATEGORIES = {
  surPlace: ORDRE_CATEGORIES.filter((c) => /consommer sur place/i.test(CATEGORIES[c])),
  acheter: ORDRE_CATEGORIES.filter((c) => /^Acheter/.test(CATEGORIES[c])),
} as const satisfies Record<string, readonly Code[]>

export type Raccourci = keyof typeof RACCOURCIS_CATEGORIES
export const RACCOURCIS = Object.keys(RACCOURCIS_CATEGORIES) as readonly Raccourci[]

/** Le raccourci est actif quand les cases cochées sont exactement les siennes. */
export function raccourciActif(r: Raccourci, cochees: readonly number[]): boolean {
  const siennes: readonly number[] = RACCOURCIS_CATEGORIES[r]
  return cochees.length === siennes.length && siennes.every((c) => cochees.includes(c))
}

/**
 * Ne cherche-t-on qu'à boire sur place (S468, #467) ? Oui quand chaque case
 * cochée est de celles du raccourci « Boire sur place », une seule comprise.
 * Les filtres d'ouverture jugent alors l'accueil seul (choix de Cédric du
 * 26/12, « Accueil seul ») : une boutique ouverte ne sert pas un verre.
 */
export function seulementSurPlace(cochees: readonly number[]): boolean {
  const ouLOnBoit: readonly number[] = RACCOURCIS_CATEGORIES.surPlace
  return cochees.length > 0 && cochees.every((c) => ouLOnBoit.includes(c))
}

