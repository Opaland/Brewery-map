import { communeCommencePar, lire, type CommuneFrance, type CommuneIndexee } from './communes'
import { TYPES_BIERE } from './bieres'
import { distanceDeFrappe } from './proches'
import { normaliser } from './recherche'
import type { LieuTape } from './tournures'

/**
 * Ce qui se propose quand la recherche ne trouve rien (S605, S622). Chargé
 * à ce moment-là seulement : le premier écran n'en a pas besoin, et son
 * budget est compté (`tests/e2e/poids.spec.ts`).
 */
export { texteProche } from './proches'
export { lieuTape } from './tournures'

/** Ce qui commence trop de noms pour en désigner un. */
const DEBUTS_VAGUES: ReadonlySet<string> = new Set(['saint', 'sainte', 'les', 'val', 'mont', 'villers', 'sur'])

/** Des mots de la bière, pas des communes mal écrites (« porter » n'est pas Portes). Liste fermée. */
const MOTS_DE_LA_BIERE: ReadonlySet<string> = new Set([
  ...TYPES_BIERE.flatMap((t) => normaliser(t.libelle).split(' ')),
  ...['porter', 'triple', 'double', 'saison', 'gose', 'pilsner', 'houblon', 'malt', 'bouteille', 'bouteilles', 'canette', 'pression', 'terrasse', 'degustation', 'visite', 'boutique', 'concert'],
])

/**
 * D'où proposer de partir quand la recherche ne trouve rien (S622, Marie) :
 * les communes que nomme une tournure (« près de Lyon »), ou celles dont le
 * nom est à une faute près de ce qui est tapé (« Quimpr »). De la plus
 * peuplée à la moins peuplée. Le nom juste d'une commune, sans tournure, ne
 * rend rien : il n'est pas fautif, et « Compter depuis » le propose déjà.
 *
 * Après un mot du métier seul (« bar Lille »), le nom exact seulement :
 * « Brasserie Carao » est une brasserie mal écrite, pas Caro.
 *
 * « Près d'Aix », « de Clermont » (Marie) : on abrège un nom composé. Quand
 * une commune qui commence ainsi est plus peuplée que l'homonyme exact, les
 * deux se proposent, dans l'ordre de l'index ; sinon l'exacte seule :
 * « Vienne » n'appelle pas Vienne-en-Val.
 *
 * Seuils de présentation (§2) : ceux de S605 pour un mot court, une faute à
 * partir de cinq lettres ; pas deux, même pour un nom long : parmi 35 000
 * communes, deux lettres rapprochent des lieux sans rapport. Trois
 * propositions au plus.
 */
export function communesAProposer(index: readonly CommuneIndexee[], texte: string, lieu: LieuTape, max = 3): CommuneFrance[] {
  const tournure = lieu.formes.length > 0
  // « Bar-sur-Aube », « Vannes » : le texte entier nomme une commune.
  if (communeCommencePar(index, texte)) return []
  const lus = (tournure ? lieu.formes : [texte]).map(lire).map(({ mots, dep }) => ({ nom: mots.join(' '), dep }))
  const garder = (convient: (c: CommuneIndexee) => boolean, dep: string | undefined): CommuneFrance[] => {
    const trouvees: CommuneFrance[] = []
    for (const c of index) {
      if ((dep !== undefined && c.commune[1] !== dep) || !convient(c)) continue
      trouvees.push(c.commune)
      if (trouvees.length >= max) break
    }
    return trouvees
  }
  if (tournure) {
    for (const { nom, dep } of lus) {
      if (nom === '') continue
      const exacte = (c: CommuneIndexee) => c.sansApostrophe === nom || c.forme.slice(1) === nom
      const exactes = garder(exacte, dep)
      // Après une préposition seulement, et pas pour « Saint » ou « Le », qui en appellent des milliers.
      if (lieu.sur && nom.length >= 3 && !DEBUTS_VAGUES.has(nom)) {
        const abregees = garder((c) => exacte(c) || c.sansApostrophe.startsWith(`${nom} `), dep)
        if (abregees[0] !== undefined && abregees[0] !== exactes[0]) return abregees
      }
      if (exactes.length > 0) return exactes
    }
    if (!lieu.sur) return []
  }
  for (const { nom, dep } of lus) {
    if (nom.length < 5 || MOTS_DE_LA_BIERE.has(nom)) continue
    const proches = garder((c) => Math.abs(c.sansApostrophe.length - nom.length) <= 1 && distanceDeFrappe(nom, c.sansApostrophe) === 1, dep)
    if (proches.length > 0) return proches
  }
  return []
}
