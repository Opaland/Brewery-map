import { brasseriesDepuisFichierOsm, type FichierOsm } from './core/osm-france'
import type { NomsDevenus } from './core/noms-devenus'
import type { Brasserie } from './core/schema'

/**
 * La couche « toute la France » (S25) : les brasseries repérées sur
 * OpenStreetMap, à part du fichier de Cédric. Chargée après l'écran, dans
 * son propre morceau (≈ 50 Ko compressés) : la liste du fichier n'attend
 * pas. Le même fichier pour tout le monde, gardé par le service worker comme
 * le reste de l'application : rien ne dit au serveur où l'on est.
 *
 * La conversion de type est sûre : le build refuse un fichier invalide
 * (`validerDonneesOsm`, CLAUDE.md §6quater).
 */
export interface CoucheOsm {
  brasseries: Brasserie[]
  extrait: string
  /** Les noms sortis de la couche, et ce qu'ils désignent aujourd'hui (S553). */
  devenus: NomsDevenus
}
let chargement: Promise<CoucheOsm> | undefined

export function brasseriesOsm(): Promise<CoucheOsm> {
  chargement ??= import('./donnees-osm/brasseries-osm.json').then((m) => {
    // `devenus` est joint au fichier par le build (`validerDonneesOsm`).
    const f = m.default as unknown as FichierOsm & { devenus: NomsDevenus }
    return { brasseries: brasseriesDepuisFichierOsm(f), extrait: f.extrait, devenus: f.devenus }
  })
  // Un échec (connexion) ne reste pas en mémoire : un nouvel essai refait la demande.
  chargement.catch(() => (chargement = undefined))
  return chargement
}
