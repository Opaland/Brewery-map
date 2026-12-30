import { distanceKm, type Point } from './distance'
import { adresseDeRue } from './fiche'
import { designeLaFiche } from './osm-france'
import { normaliser } from './recherche'
import type { Brasserie } from './schema'

/**
 * S557 (#274, décision #36 de Cédric) : quand l'adresse d'une fiche n'a pas
 * été trouvée, le point OpenStreetMap de la même brasserie, plutôt que le
 * centre de la commune selon l'IGN. Pour les outils de curation ; l'application n'en
 * charge rien.
 */

/** L'objet sur l'API d'OpenStreetMap ; `/full` rend les points d'un bâtiment. */
export function urlObjetOsm(osm: string): string {
  return `https://api.openstreetmap.org/api/0.6/${osm}${osm.startsWith('node/') ? '' : '/full'}.json`
}

const MOTIF_OBJET = /^https:\/\/api\.openstreetmap\.org\/api\/0\.6\/(?:node\/\d+|(?:way|relation)\/\d+\/full)\.json$/

export function estUnObjetOsm(url: string): boolean {
  return MOTIF_OBJET.test(url)
}

export interface PointOsm {
  osm: string
  nom: string
  lat: number
  lon: number
  /** Le nom de sa rue, si OpenStreetMap le donne. */
  rue?: string
  /** Le contributeur écrit que l'emplacement est approximatif. */
  approximatif?: true
}

interface ElementApi {
  type?: string
  id?: number
  lat?: number
  lon?: number
  tags?: Record<string, string>
}

const arrondi = (x: number) => Math.round(x * 1e5) / 1e5

/** Le point d'un objet dans la réponse de l'API : lui-même, ou le milieu du cadre de ses points. */
export function lireObjetOsm(reponse: unknown, osm: string): PointOsm | undefined {
  const elements = (reponse as { elements?: ElementApi[] } | null)?.elements ?? []
  const objet = elements.find((e) => `${String(e.type)}/${String(e.id)}` === osm)
  const nom = objet?.tags?.['name']
  if (objet === undefined || nom === undefined) return undefined
  const points = objet.type === 'node' ? [objet] : elements.filter((e) => e.type === 'node')
  const lats = points.flatMap((e) => (e.lat === undefined ? [] : [e.lat]))
  const lons = points.flatMap((e) => (e.lon === undefined ? [] : [e.lon]))
  if (lats.length === 0 || lons.length === 0) return undefined
  const milieu = (v: number[]) => arrondi((Math.min(...v) + Math.max(...v)) / 2)
  const rue = objet.tags?.['addr:street'] ?? objet.tags?.['contact:street']
  const approximatif = /approx/i.test(`${objet.tags?.['note'] ?? ''} ${objet.tags?.['fixme'] ?? ''}`)
  return { osm, nom, lat: milieu(lats), lon: milieu(lons), ...(rue === undefined ? {} : { rue }), ...(approximatif ? { approximatif } : {}) }
}

/** Ce qui ne distingue pas une rue d'une autre. */
const MOTS_VOIE = new Set('rue avenue boulevard bd av route rte chemin impasse place allee allees voie quai square cours lieu dit zone za zi zac parc lotissement hameau bis ter les des aux sur sous saint sainte'.split(' '))
const motsDeRue = (texte: string, commune: string): string[] => {
  const deLaCommune = new Set(normaliser(commune).split(' '))
  return normaliser(texte)
    .split(' ')
    .filter((m) => m.length > 2 && !/^\d/.test(m) && !MOTS_VOIE.has(m) && !deLaCommune.has(m))
}

/** Les deux adresses nomment-elles des rues sans un mot commun ? Muette si l'une ne dit rien. */
export function ruesContraires(b: Pick<Brasserie, 'addr' | 'c'>, rue: string | undefined): boolean {
  if (rue === undefined || !adresseDeRue(b)) return false
  const [a, o] = [motsDeRue(b.addr, b.c), motsDeRue(rue, b.c)]
  return a.length > 0 && o.length > 0 && !a.some((m) => o.includes(m))
}

/** La rue de l'objet est-elle celle de la fiche, tous ses mots compris ? Non si l'une ne dit rien (S412). */
export function ruesConcordent(b: Pick<Brasserie, 'addr' | 'c'>, rue: string | undefined): boolean {
  const [a, o] = [motsDeRue(b.addr, b.c), motsDeRue(rue ?? '', b.c)]
  return o.length > 0 && o.every((m) => a.includes(m))
}

/** Au-delà, le point du lot n'est plus celui de l'objet : il a bougé depuis, ou le lot se trompe. */
const ECART_MAX_KM = 0.05

/** Deux points qui sont le même lieu, à `ECART_MAX_KM` près. */
export const auMemePoint = (a: Point, b: Point): boolean => distanceKm(a, b) <= ECART_MAX_KM

/** `controler` : l'objet cité est-il cette brasserie, à ce point ? La raison du refus, ou `undefined`. */
export function defautDuPointOsm(
  fiche: Pick<Brasserie, 'n' | 'c' | 'addr'>,
  propose: { lat: number; lon: number },
  reponse: unknown,
  osm: string,
): string | undefined {
  const p = lireObjetOsm(reponse, osm)
  if (p === undefined) return `${osm} : introuvable, ou sans nom`
  if (!designeLaFiche({ nom: p.nom, commune: fiche.c, lat: p.lat, lon: p.lon }, { n: fiche.n, lat: propose.lat, lon: propose.lon })) return `${osm} : « ${p.nom} » n'est pas « ${fiche.n} »`
  if (p.approximatif === true) return `${osm} : emplacement approximatif, dit son contributeur`
  if (ruesContraires(fiche, p.rue)) return `${osm} : rue « ${p.rue ?? ''} », la fiche dit « ${fiche.addr} »`
  return auMemePoint(p, propose) ? undefined : `${osm} : à ${String(Math.round(distanceKm(p, propose) * 1000))} m du point proposé`
}

/** Une ligne de la couche OpenStreetMap, telle qu'une extraction l'a donnée. */
export interface LigneOsm {
  nom: string
  osm: string
  commune: string
  lat: number
  lon: number
}

/** « L'Home-Chamondot » et « L'Hôme-Chamondot », « Saint-Saëns » et « Saint Saëns » : la même. */
export const memeCommune = (a: string, b: string): boolean => normaliser(a) === normaliser(b)

/**
 * Le point de la couche qui peut placer la fiche, ou la raison de n'en
 * prendre aucun : seul à la désigner, ne désignant qu'elle, dans sa commune.
 */
export function pointDeLaFiche(
  b: Pick<Brasserie, 'n' | 'c' | 'lat' | 'lon'>,
  points: readonly LigneOsm[],
  fiches: readonly Pick<Brasserie, 'n' | 'lat' | 'lon'>[],
): { point: LigneOsm } | { raison: string } | undefined {
  const siens = points.filter((p) => designeLaFiche(p, b))
  const [point] = siens
  if (point === undefined) return undefined
  if (siens.length > 1) return { raison: `${String(siens.length)} points la désignent (${siens.map((p) => p.osm).join(', ')})` }
  const autre = fiches.find((f) => f.n !== b.n && designeLaFiche(point, f))
  if (autre !== undefined) return { raison: `${point.osm} désigne aussi « ${autre.n} »` }
  if (!memeCommune(point.commune, b.c)) return { raison: `${point.osm} est à ${point.commune}` }
  return { point }
}
