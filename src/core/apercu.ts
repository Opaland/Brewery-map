import { fichesEnActivite } from './recherche'
import type { Brasserie, Categorie } from './schema'

/** Ce que l'accueil dit de l'ensemble des fiches (S643). */
export interface Apercu {
  total: number
  departements: number
  parCategorie: Readonly<Record<Categorie, number>>
  /** Celles qui sont « À confirmer » parce que seulement repérées sur OpenStreetMap. */
  osm: number
}

/** Compte les brasseries en activité, fiches vérifiées et couche OpenStreetMap. */
export function compterApercu(fiches: readonly Brasserie[], osm: readonly Brasserie[]): Apercu {
  const actives = fichesEnActivite([...fiches, ...osm])
  const parCategorie: Record<Categorie, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 }
  for (const b of actives) parCategorie[b.cat] += 1
  return {
    total: actives.length,
    departements: new Set(actives.map((b) => b.d)).size,
    parCategorie,
    osm: fichesEnActivite(osm).filter((b) => b.cat === 0).length,
  }
}
