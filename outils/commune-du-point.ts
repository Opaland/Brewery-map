import { memeCommune } from '../src/core/position-osm'
import { lirePage } from './lire-page'

/**
 * Le point est-il dans la commune de la fiche (S557), d'après les contours
 * de l'API Découpage administratif ? La commune d'une ligne de la couche
 * OpenStreetMap est parfois déduite : deux points étaient dans la commune
 * voisine (revue adverse). La raison du refus, ou `undefined`. Seule la
 * position d'une brasserie part à ce service.
 */
export async function defautDeCommune(point: { lat: number; lon: number }, commune: string): Promise<string | undefined> {
  const p = await lirePage(`https://geo.api.gouv.fr/communes?lat=${String(point.lat)}&lon=${String(point.lon)}&fields=nom&format=json`)
  if (!p.ok) return `commune du point non lue (${String(p.status)})`
  const noms = (JSON.parse(p.texte) as { nom?: string }[]).flatMap((c) => (c.nom === undefined ? [] : [c.nom]))
  return noms.some((n) => memeCommune(n, commune)) ? undefined : `le point est à ${noms.join(', ') || 'aucune commune'}, la fiche dit ${commune}`
}
