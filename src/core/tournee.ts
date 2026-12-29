import { distanceKm, type Point } from './distance'
import { blocDuJour, heureDeParis, joursAVenir, ouvertLe, type JourDate } from './horaires'
import { destination } from './itineraire'
import type { Brasserie } from './schema'

/**
 * « Ma tournée » (S27 ; idée de la veille concurrentielle : les circuits
 * tout faits des distilleries écossaises, la route du cidre) : les favoris
 * mis bout à bout, ouverts d'un geste dans Google Maps.
 *
 * Quatre étapes au plus : trois étapes intermédiaires (`waypoints`) et une
 * destination, la limite des navigateurs de téléphone selon la
 * documentation de Google Maps (lue le 16/10 : « up to three waypoints
 * supported on mobile browsers »).
 */
export const ETAPES_MAX = 4

/**
 * De proche en proche depuis le départ, calculé dans le téléphone. Le
 * départ ne sort pas d'ici : le lien n'en porte rien (`lienTournee`).
 */
export function ordonnerTournee(etapes: readonly Brasserie[], depart: Point): Brasserie[] {
  const reste = [...etapes]
  const ordre: Brasserie[] = []
  let ici: Point = depart
  while (reste.length > 0 && ordre.length < ETAPES_MAX) {
    let meilleur = 0
    for (let i = 1; i < reste.length; i++) {
      const candidat = reste[i]
      const actuel = reste[meilleur]
      if (candidat !== undefined && actuel !== undefined && distanceKm(ici, candidat) < distanceKm(ici, actuel)) {
        meilleur = i
      }
    }
    const [suivante] = reste.splice(meilleur, 1)
    if (suivante === undefined) break
    ordre.push(suivante)
    ici = suivante
  }
  return ordre
}

/**
 * Les étapes de la tournée (S794, #612) : les favoris cochés, sinon les plus
 * proches. Un favori retiré depuis n'en est plus.
 */
export function etapesDeLaTournee(favoris: readonly Brasserie[], depart: Point, cochees: readonly string[] | undefined): Brasserie[] {
  return ordonnerTournee(cochees === undefined ? favoris : favoris.filter((b) => cochees.includes(b.n)), depart)
}

/**
 * Tout ce que l'écran dit et remet de la tournée (S27, S34, S407, S794).
 * Sans départ (S488), pas d'étape : « de proche en proche depuis votre
 * départ » partirait d'un point que la personne n'a pas choisi.
 */
export function preparerTournee(favoris: readonly Brasserie[], depart: Point | undefined, cochees: readonly string[] | undefined) {
  // À deux favoris, rien à choisir : un choix fait quand il y en avait
  // davantage ne raccourcit pas la tournée (revue adverse S794).
  const choisies = favoris.length > 2 ? cochees : undefined
  const ordre = depart === undefined ? [] : etapesDeLaTournee(favoris, depart, choisies)
  return {
    etapes: ordre.map((b) => b.n),
    aLaMain: choisies !== undefined,
    // Pour l'image à partager (S34) : nom et commune, rien du départ.
    image: ordre.map((b) => ({ nom: b.n, commune: b.c, departement: b.d })),
    lien: lienTournee(ordre),
    // Pour le fichier GPX et les jours communs (S407).
    fiches: ordre,
    /** Tous les favoris, du plus proche au plus loin, pour les cocher (S794). */
    parmi: depart === undefined ? [] : [...favoris].sort((a, b) => distanceKm(depart, a) - distanceKm(depart, b)),
  }
}

function lieu(b: Brasserie): string {
  const d = destination(b)
  return d.mode === 'adresse' ? d.adresse : `${String(d.lat)},${String(d.lon)}`
}

/**
 * Les étapes dont le point n'est pas à l'adresse : le lien mène à une
 * adresse écrite que la carte ne situe pas, à un centre de commune ou à un point
 * OpenStreetMap, et l'écran le dit (S508, persona Hugo).
 */
export function etapesAVerifier(etapes: readonly Brasserie[]): Brasserie[] {
  return etapes.filter((b) => b.coordPrecision !== 'address')
}

/**
 * Le lien Google Maps : les étapes seules, sans `origin` — Google part alors
 * de la position de l'appareil, qu'il demande lui-même ; ce site ne
 * l'envoie pas (CLAUDE.md §0).
 */
export function lienTournee(etapes: readonly Brasserie[]): string {
  const url = new URL('https://www.google.com/maps/dir/')
  url.searchParams.set('api', '1')
  const derniere = etapes[etapes.length - 1]
  if (derniere !== undefined) url.searchParams.set('destination', lieu(derniere))
  const intermediaires = etapes.slice(0, -1).map(lieu)
  if (intermediaires.length > 0) url.searchParams.set('waypoints', intermediaires.join('|'))
  return url.toString()
}

/** Sept jours, pas trente : au-delà, une saison ou la fin d'une grille change la réponse sans que la ligne le montre (S407, présentation). */
export const JOURS_DE_TOURNEE = 7

export type JoursDeTournee =
  | { etat: 'non-precise'; sansHoraires: string[] }
  | { etat: 'jours'; jours: (JourDate & { reserve: boolean })[]; auMieux?: AuMieux }

/**
 * Sans jour commun (S788, #611) : le jour qui réunit le plus d'étapes, et
 * celles qui y manquent. `inconnu` : la fiche ne dit rien de ce jour-là,
 * elle n'est pas dite fermée.
 */
export type AuMieux = JourDate & { reserve: boolean; manquent: { n: string; inconnu: boolean }[] }

type Lu = 'oui' | 'sous-reserve' | 'non' | 'inconnu'

/** Un créneau d'aujourd'hui vaut-il encore à cette heure ? Passé minuit (« 18:00 – 01:00 »), oui jusqu'au bout du jour. */
function resteAujourdhui(b: Brasserie, jour: JourDate, hhmm: string): boolean {
  return (['accueil', 'vente'] as const).some((nature) => {
    const valeur = blocDuJour(b.horaires, nature, `${String(jour.annee)}-${jour.mmjj}`).bloc?.[jour.cle]
    return valeur === 'heures-non-precisees' || (Array.isArray(valeur) && valeur.some(([debut, fin]) => fin > hhmm || fin <= debut))
  })
}

/**
 * Les jours à venir où **chaque** étape est annoncée ouverte par ses
 * horaires publiés, par l'accueil ou par la vente : la règle du filtre « ce
 * week-end » (S70), « sous réserve » comprise et dite (S407, #376).
 *
 * Une étape dont la fiche ne dit rien de ces jours-là (pas de grille, une
 * remarque seule, une saison, une grille échue) empêche de répondre : elle
 * est nommée, et la réponse est « non précisé », pas « aucun jour » (revue
 * adverse). Aujourd'hui ne compte que si chaque étape a encore un créneau
 * devant elle. Les étapes sont en activité : la tournée ne prend pas un
 * favori fermé (S294).
 */
export function joursDeLaTournee(etapes: readonly Brasserie[], instant: Date): JoursDeTournee {
  const jours = joursAVenir(instant, JOURS_DE_TOURNEE)
  const hhmm = heureDeParis(instant)
  const lus: Lu[][] = etapes.map((b) =>
    jours.map((jour, rang) => {
      const parNature = (['accueil', 'vente'] as const).map((nature) => ouvertLe(b.horaires, jour, nature, b.d))
      const lu: Lu = parNature.includes('oui') ? 'oui' : parNature.includes('sous-reserve') ? 'sous-reserve' : parNature.includes('non') ? 'non' : 'inconnu'
      return rang === 0 && (lu === 'oui' || lu === 'sous-reserve') && !resteAujourdhui(b, jour, hhmm) ? 'non' : lu
    }),
  )
  const sansHoraires = etapes.filter((_, e) => (lus[e] ?? []).every((lu) => lu === 'inconnu')).map((b) => b.n)
  if (sansHoraires.length > 0) return { etat: 'non-precise', sansHoraires }
  const parJour = jours.map((jour, rang) => {
    const duJour = lus.map((parEtape) => parEtape[rang] ?? 'inconnu')
    return {
      jour,
      reserves: duJour.filter((lu) => lu === 'sous-reserve').length,
      manquent: etapes.flatMap((b, e) => (duJour[e] === 'non' || duJour[e] === 'inconnu' ? [{ n: b.n, inconnu: duJour[e] === 'inconnu' }] : [])),
    }
  })
  const communs = parJour.filter((j) => j.manquent.length === 0).map((j) => ({ ...j.jour, reserve: j.reserves > 0 }))
  if (communs.length > 0) return { etat: 'jours', jours: communs }
  // À égalité, le moins « sous réserve », puis le plus proche (présentation, §2) : le tri est stable.
  const [mieux] = parJour.filter((j) => j.manquent.length < etapes.length).sort((a, b) => a.manquent.length - b.manquent.length || a.reserves - b.reserves)
  return { etat: 'jours', jours: [], ...(mieux === undefined ? {} : { auMieux: { ...mieux.jour, reserve: mieux.reserves > 0, manquent: mieux.manquent } }) }
}
