/**
 * L'arrêt de transport le plus proche d'une fiche (S419, #388). Le calcul se
 * fait hors de la page (`outils/arrets.ts`), à partir de « Arrêts de transport
 * en France » (data.gouv.fr, Licence Ouverte 2.0) ; la page lit le fichier
 * dérivé à l'ouverture d'une fiche. Rien de la personne n'y entre.
 */
import { enActivite } from './activite'
import { distanceKm } from './distance'
import type { Brasserie } from './schema'

/** « jusqu'à 500 m à vol d'oiseau » (Cédric, 04/12, #388). */
export const ARRET_METRES_MAX = 500

export interface Arret {
  nom: string
  lat: number
  lon: number
}

/** Nom de l'arrêt, mètres, et le point de la fiche au moment du calcul. */
export type ArretGarde = readonly [nom: string, metres: number, lat: number, lon: number]

export type ArretsParFiche = Readonly<Record<string, ArretGarde>>

type Fiche = Pick<Brasserie, 'n' | 'lat' | 'lon' | 'coordPrecision' | 'fermee'>

/** Les champs d'un enregistrement CSV, guillemets doublés compris. */
export function champsCsv(ligne: string): string[] {
  const champs: string[] = []
  let champ = ''
  let cite = false
  for (let i = 0; i < ligne.length; i++) {
    const c = ligne[i] ?? ''
    if (cite) {
      if (c !== '"') champ += c
      else if (ligne[i + 1] === '"') {
        champ += '"'
        i++
      } else cite = false
    } else if (c === '"') cite = true
    else if (c === ',') {
      champs.push(champ)
      champ = ''
    } else champ += c
  }
  champs.push(champ)
  return champs
}

/**
 * Lit les enregistrements d'un export d'après son en-tête. Ne rend que les
 * arrêts (`location_type` 0 ou vide, au sens GTFS) nommés et placés : ni les
 * zones, ni les entrées, ni les arrêts provisoires (l'export est d'un jour).
 */
export function lecteurDArrets(entete: string): (ligne: string) => Arret | undefined {
  const colonnes = champsCsv(entete.replace(/^\uFEFF/, ''))
  const rang = (nom: string) => {
    const i = colonnes.indexOf(nom)
    if (i < 0) throw new Error(`colonne « ${nom} » absente de l'export`)
    return i
  }
  const [iNom, iLat, iLon, iType] = [rang('stop_name'), rang('stop_lat'), rang('stop_lon'), rang('location_type')]
  return (ligne) => {
    const champs = champsCsv(ligne)
    const type = champs[iType]?.trim() ?? ''
    const nom = (champs[iNom] ?? '').replace(/\s+/g, ' ').trim()
    const [lat, lon] = [Number(champs[iLat] || Number.NaN), Number(champs[iLon] || Number.NaN)]
    if ((type !== '' && type !== '0') || nom === '' || /provisoire/i.test(nom) || !Number.isFinite(lat) || !Number.isFinite(lon)) return undefined
    return { nom, lat, lon }
  }
}

/** La date d'un export, lue dans son nom : jamais devinée. */
export function dateDeLExport(chemin: string): string {
  const date = /export-(\d{4}-\d{2}-\d{2})\.csv$/.exec(chemin)?.[1]
  if (date === undefined) throw new Error('le nom du fichier doit finir par « export-AAAA-MM-JJ.csv » : la date de l’export s’y lit')
  return date
}

/**
 * Seule une fiche en activité, placée à son adresse ou sur son point OpenStreetMap, a une distance qui veut
 * dire quelque chose (CA2) : d’un autre point, elle serait fausse.
 */
const mesurable = (f: Fiche): boolean => (f.coordPrecision === 'address' || f.coordPrecision === 'osm') && enActivite(f)

/** Case d'un centième de degré : plus large que le seuil, les voisines suffisent. */
const cases = (x: number) => Math.floor(x * 100)

/**
 * Pour chaque fiche mesurable, l'arrêt le plus proche à `ARRET_METRES_MAX` au
 * plus. Les arrêts sont lus une seule fois (l'export en compte des centaines
 * de milliers) ; à égalité, le premier nom dans l'ordre alphabétique.
 */
export function arretsLesPlusProches(fiches: readonly Fiche[], arrets: Iterable<Arret>): Record<string, ArretGarde> {
  const grille = new Map<string, Fiche[]>()
  for (const f of fiches.filter(mesurable)) {
    const cle = `${String(cases(f.lat))} ${String(cases(f.lon))}`
    grille.set(cle, [...(grille.get(cle) ?? []), f])
  }
  const pris = new Map<Fiche, { nom: string; km: number }>()
  for (const a of arrets) {
    for (const dLat of [-1, 0, 1]) {
      for (const dLon of [-1, 0, 1]) {
        for (const f of grille.get(`${String(cases(a.lat) + dLat)} ${String(cases(a.lon) + dLon)}`) ?? []) {
          const km = distanceKm(f, a)
          const avant = pris.get(f)
          if (km * 1000 > ARRET_METRES_MAX) continue
          if (avant === undefined || km < avant.km || (km === avant.km && a.nom < avant.nom)) pris.set(f, { nom: a.nom, km })
        }
      }
    }
  }
  return Object.fromEntries(
    [...pris]
      .sort(([a], [b]) => a.n.localeCompare(b.n, 'fr'))
      .map(([f, { nom, km }]) => [f.n, [nom, Math.round(km * 1000), f.lat, f.lon] as const]),
  )
}

const SIGLES: ReadonlySet<string> = new Set(['BV', 'CAT', 'CC', 'CD', 'CFA', 'EHPAD', 'LR', 'MJC', 'PMA', 'RD', 'RN', 'SNCF', 'TAD', 'ZA', 'ZAC', 'ZI'])
const PETITS_MOTS: ReadonlySet<string> = new Set(['à', 'au', 'aux', 'd', 'de', 'des', 'du', 'en', 'et', 'l', 'la', 'le', 'les', 'sous', 'sur'])

/**
 * Le nom d'arrêt tel qu'on l'affiche (S819, #666). Une règle de présentation
 * (AGENTS.md §2) : les soulignés d'un code deviennent des espaces, et un nom
 * sans aucune minuscule passe en casse de titre. Rien n'est ajouté, ni accent
 * ni mot. Douteux, donc laissés : un mot seul de quatre lettres au plus (un
 * sigle ?), les sigles connus, les numéros de route, une lettre isolée.
 */
export function nomLisible(source: string): string {
  const nom = source.replace(/_+/g, ' ').replace(/\s+/g, ' ').trim()
  if (/\p{Ll}/u.test(nom) || /^\p{L}{1,4}$/u.test(nom)) return nom
  return nom.replace(/[\p{L}\p{M}\d]+/gu, (mot, rang: number) => {
    // « RD900 », « D999 », « PMA1 » ; « DURBESSON1 » est un nom.
    if (SIGLES.has(mot) || (/\d/.test(mot) && mot.replace(/\d/g, '').length <= 3)) return mot
    const bas = mot.toLocaleLowerCase('fr')
    // Un petit mot reste en minuscules au milieu d'un nom, pas après « - » ou « ( ».
    if (PETITS_MOTS.has(bas) && /[\p{L}\d'’][ -]$/u.test(nom.slice(0, rang))) return bas
    return mot.slice(0, 1) + bas.slice(1)
  })
}

/**
 * Ce que la fiche peut dire. Rien si elle a bougé, été fermée ou replacée
 * ailleurs depuis le calcul : la distance gardée ne serait plus la sienne.
 */
export function arretDeLaFiche(arrets: ArretsParFiche, fiche: Fiche): { nom: string; metres: number } | undefined {
  const garde = Object.hasOwn(arrets, fiche.n) ? arrets[fiche.n] : undefined
  if (garde === undefined || !mesurable(fiche)) return undefined
  const [nom, metres, lat, lon] = garde
  return lat === fiche.lat && lon === fiche.lon ? { nom: nomLisible(nom), metres } : undefined
}

/** « environ » : à la dizaine de mètres, au jugé (AGENTS.md §2, présentation), jamais « 0 m ». */
export const metresAffiches = (metres: number): number => Math.max(10, Math.round(metres / 10) * 10)
