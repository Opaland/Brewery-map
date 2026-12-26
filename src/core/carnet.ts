import type { Note, Visite } from './preferences'
import type { Brasserie } from './schema'

/** Une ligne de l'écran « Mon carnet » (S495, #342). */
export interface EntreeDuCarnet {
  nom: string
  commune: string
  departement: string
  favori: boolean
  /** Le jour de la visite (AAAA-MM-JJ). */
  visite?: string
  note?: string
}

/**
 * Ce que la personne a gardé, brasserie par brasserie : favoris, visites et
 * notes réunis, chaque nom une fois. Les noms qui ne sont plus dans les
 * données sont laissés de côté : l'écran les dit à part (orphelins, A16).
 * Ordre : par nom, sans tenir compte de la casse ni des accents ; il ne
 * dépend ni du départ ni de la position (§0).
 */
export function entreesDuCarnet(
  favoris: readonly string[],
  visites: readonly Visite[],
  notes: readonly Note[],
  fiches: readonly Brasserie[],
): EntreeDuCarnet[] {
  const parNom = new Map(fiches.map((b) => [b.n, b]))
  const visiteDe = new Map(visites.map((v) => [v.nom, v.date]))
  const noteDe = new Map(notes.map((n) => [n.nom, n.texte]))
  const noms = new Set([...favoris, ...visiteDe.keys(), ...noteDe.keys()])
  const tri = new Intl.Collator('fr', { sensitivity: 'base' })
  return [...noms]
    .sort((a, b) => tri.compare(a, b))
    .flatMap((nom) => {
      const fiche = parNom.get(nom)
      if (fiche === undefined) return []
      const visite = visiteDe.get(nom)
      const note = noteDe.get(nom)
      return [
        {
          nom,
          commune: fiche.c,
          departement: fiche.d,
          favori: favoris.includes(nom),
          ...(visite === undefined ? {} : { visite }),
          ...(note === undefined ? {} : { note }),
        },
      ]
    })
}
