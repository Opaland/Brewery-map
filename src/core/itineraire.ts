import { adresseComplete, adresseDeRue } from './fiche'
import { t } from '../i18n'
import type { Brasserie } from './schema'

/**
 * « Y aller » (S19, persona Hugo) : un lien vers l'application de navigation
 * que la personne choisit, avec **la destination seule**. Aucun point de
 * départ : l'application prend la position elle-même, si la personne le
 * lui permet. Rien ici ne reçoit la position (la signature ne prend qu'une
 * fiche), et le test énumère les paramètres permis de chaque lien.
 */

export type Destination =
  | { mode: 'adresse'; adresse: string }
  | { mode: 'commune'; lat: number; lon: number }
  /** Le point posé sur OpenStreetMap par un contributeur (S25). */
  | { mode: 'osm'; lat: number; lon: number }

/**
 * Une adresse est un `addr` qui dit plus que le nom de la commune : 68 fiches
 * sur 166 au 16/10 n'ont que ce nom ; les 98 autres ont une rue, un lieu-dit
 * ou un code postal (le code postal seul en oubliait 4, revue code S19).
 * Sans adresse, le point de la fiche — qui n'est pas l'adresse (docs/PRECISION.md) — plutôt
 * que le nom de la commune, qui a des homonymes (« Château »,
 * « Montagny ») ; l'écran dit que ce n'est pas l'adresse.
 */
export function destination(b: Brasserie): Destination {
  // Un point de la couche OSM, ou une fiche dont l'IGN n'a pas trouvé
  // l'adresse (S557) : le point, posé sur la carte par un contributeur, plutôt
  // qu'une adresse souvent sans commune (« 80 rue des moulins », 123 cas au
  // 16/10), qu'un service de guidage placerait n'importe où (revue S25).
  if (b.coordPrecision === 'osm') return { mode: 'osm', lat: b.lat, lon: b.lon }
  // La même règle que la fiche (`adresseDeRue`, S295) : « 01110 Hauteville-
  // Lompnes » n'est pas une adresse, seulement la commune.
  return adresseDeRue(b)
    ? { mode: 'adresse', adresse: adresseComplete(b) }
    : { mode: 'commune', lat: b.lat, lon: b.lon }
}

export type Plateforme = 'ios' | 'android' | 'ordinateur' | 'autre'

/**
 * Lu dans l'agent du navigateur, jamais envoyé. iPhone : pas de `geo:` ;
 * Android : Plans (Apple) n'y est qu'une page web (revue Hugo S19). Ni l'un
 * ni l'autre et aucun point de contact : un ordinateur, où `geo:` n'ouvre rien
 * (S725, #474). En cas de doute (un iPad qui se dit Mac, un écran tactile),
 * les quatre liens.
 */
export function plateformeDe(agent: string, pointsDeContact?: number): Plateforme {
  if (/iPhone|iPad|iPod/.test(agent)) return 'ios'
  if (/Android/.test(agent)) return 'android'
  return pointsDeContact === 0 ? 'ordinateur' : 'autre'
}

/**
 * Comment on y va (S405, #374). Les libellés se traduisent par constante
 * (`CLES_PAR_CONSTANTE`, tests/unit/i18n.test.ts).
 */
export type Trajet = 'pied' | 'velo' | 'transports' | 'voiture'
export const TRAJETS: readonly { trajet: Trajet; libelle: string }[] = [
  { trajet: 'pied', libelle: 'À pied' },
  { trajet: 'velo', libelle: 'À vélo' },
  { trajet: 'transports', libelle: 'En transports' },
  { trajet: 'voiture', libelle: 'En voiture' },
]

/** « Maps URLs » de Google, `travelmode`, lu le 27/12. */
const TRAJET_GOOGLE: Readonly<Record<Trajet, string>> = { pied: 'walking', velo: 'bicycling', transports: 'transit', voiture: 'driving' }
/**
 * « Map Links » d'Apple, `dirflg` : page retirée, valeurs connues par un
 * extrait cité le 27/12, sans rien pour le vélo ; pas essayé sur un iPhone.
 * La forme nouvelle (`/directions?mode=cycling`) demande iOS 18.4 : écartée.
 */
const TRAJET_APPLE: Readonly<Partial<Record<Trajet, string>>> = { pied: 'w', transports: 'r', voiture: 'd' }

export interface LienItineraire {
  appli: string
  url: string
  /** Un trajet est choisi, et ce lien ne sait pas le porter : l'écran le dit. */
  sansTrajet?: true
}

/** Sans `trajet`, chaque application garde le mode qu'elle préfère. */
export function liensItineraire(b: Brasserie, plateforme: Plateforme = 'autre', trajet?: Trajet): LienItineraire[] {
  const d = destination(b)
  const point = d.mode === 'adresse' ? '' : `${String(d.lat)},${String(d.lon)}`
  const q = d.mode === 'adresse' ? encodeURIComponent(d.adresse) : point
  const muet = trajet === undefined ? {} : { sansTrajet: true as const }
  const google = {
    appli: 'Google Maps',
    url: `https://www.google.com/maps/dir/?api=1&destination=${q}${trajet === undefined ? '' : `&travelmode=${TRAJET_GOOGLE[trajet]}`}`,
  }
  const parApple = trajet === undefined ? undefined : TRAJET_APPLE[trajet]
  const apple = {
    appli: t('Plans (Apple)'),
    url: `https://maps.apple.com/?daddr=${q}${parApple === undefined ? '' : `&dirflg=${parApple}`}`,
    ...(parApple === undefined ? muet : {}),
  }
  const waze = {
    appli: 'Waze',
    url:
      d.mode === 'adresse'
        ? `https://waze.com/ul?q=${q}&navigate=yes`
        : `https://waze.com/ul?ll=${q}&navigate=yes`,
  }
  // Android ouvre le choix de ses applications (OsmAnd, Organic Maps…). Sans
  // libellé « (nom) » : un nom à parenthèses le cassait (revue code S19).
  const geo = d.mode === 'adresse' ? `geo:0,0?q=${q}` : `geo:${point}?q=${point}`
  // Waze ne guide que des véhicules.
  const enVoiture = trajet === undefined || trajet === 'voiture' ? [waze] : []
  if (plateforme === 'ios') return [apple, google, ...enVoiture]
  if (plateforme === 'android') return [google, ...enVoiture, { appli: t('Autre application'), url: geo, ...muet }]
  if (plateforme === 'ordinateur') return [google, apple, ...enVoiture]
  return [google, apple, ...enVoiture, { appli: t('Autre application (Android)'), url: geo, ...muet }]
}

/**
 * S410 (#379) : penser au retour, près de « Y aller » et de la tournée.
 * Décision de Cédric du 04/12 : une phrase seule, sans lien. Le texte, laissé
 * à lui dans l'issue, est pris par sa délégation du 26/12 (docs/DECISIONS.md).
 * Écrite une fois (§4) : `tests/unit/retour-prevu.test.ts`.
 */
export const PHRASE_DU_RETOUR = 'Pensez au retour : prévoyez qui conduit, ou prenez les transports.'

