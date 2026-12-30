import type { CommuneFrance, Rectangle } from './communes'
import { distanceKm } from './distance'
import { designeLaFiche, equivalencesDesLots, lireElementOverpass, memeCoeur, OSM_ECARTES, rattacher, type ElementOverpass } from './osm-france'
import { lireObjetOsm, memeCommune, ruesConcordent, ruesContraires } from './position-osm'
import { hote, MOTIF_WIKIDATA, PLATEFORMES, type Brasserie } from './schema'

/**
 * S412 (#381, Cédric le 04/12 : « oui, par sa règle du 21/10 », quand le
 * rapprochement est sûr) : l'objet OpenStreetMap d'une fiche, et l'élément
 * Wikidata qu'il porte. La règle est dite dans `docs/stories/S412.md`. Pour
 * les outils de curation ; l'application n'en charge rien.
 */
export interface ObjetOsm {
  osm: string
  nom: string
  commune: string
  lat: number
  lon: number
  site?: string | undefined
  wikidata?: string | undefined
  rue?: string | undefined
  /** OpenStreetMap dit, ou se demande, s'il existe encore. */
  disparu?: true | undefined
}

type Fiche = Pick<Brasserie, 'n' | 'c' | 'addr' | 'lat' | 'lon' | 'coordPrecision' | 'contact'>

/** Mesuré par S557 : 94 % des 272 points comparés à une adresse vérifiée y tiennent. */
const RAYON_MEME_LIEU_KM = 0.3

/**
 * Au-delà, un objet n'est plus « dans la commune » de la fiche. Mesuré le
 * 30/12 : 95 % des 659 fiches à l'adresse sont à 4,0 km au plus du centre de
 * leur commune. Au-delà, dans le doute, pas de champ.
 */
const RAYON_COMMUNE_KM = 4

/** Une fiche `centre` ou `commune` n’a pas d’endroit à comparer. */
const estPlacee = (b: Fiche): boolean => b.coordPrecision === 'address' || b.coordPrecision === 'osm'
const auMemeEndroit = (b: Fiche, o: { lat: number; lon: number }): boolean => estPlacee(b) && distanceKm(b, o) <= RAYON_MEME_LIEU_KM

/**
 * Pourquoi l'objet n'est pas là où est la fiche, ou `undefined`. Le nom et le
 * site disent quelle brasserie c'est, pas que l'objet est à jour : le 30/12,
 * quatre objets notés par un lot montraient un autre lieu (Marcoussis,
 * Sainte Colombe, La Rieuse, Philmore).
 */
export function horsDeSonLieu(b: Fiche, o: ObjetOsm): string | undefined {
  if (o.disparu === true) return 'dit disparu, ou à vérifier, sur OpenStreetMap'
  if (auMemeEndroit(b, o)) return undefined
  if (!memeCommune(o.commune, b.c)) return `à ${o.commune}, pas à ${b.c}`
  if (!estPlacee(b) && ruesContraires(b, o.rue)) return `rue « ${o.rue ?? ''} », la fiche dit « ${b.addr} »`
  const km = distanceKm(b, o)
  if (km <= RAYON_COMMUNE_KM && (!estPlacee(b) || ruesConcordent(b, o.rue))) return undefined
  return `à ${km.toFixed(1).replace('.', ',')} km de ${estPlacee(b) ? 'son adresse' : 'sa commune'}`
}

function memeSite(b: Fiche, o: Pick<ObjetOsm, 'site'>): boolean {
  const h = hote(b.contact?.site ?? '')
  return h !== '' && !PLATEFORMES.has(h) && h === hote(o.site ?? '')
}

/** La fiche se retrouve-t-elle dans l'objet, par un seul de ses traits ? Ne suffit pas à choisir l'objet. */
const confirmeSansLeLieu = (b: Fiche, o: ObjetOsm): boolean => designeLaFiche(o, b) || memeSite(b, o)
const confirme = (b: Fiche, o: ObjetOsm): boolean => confirmeSansLeLieu(b, o) || auMemeEndroit(b, o)

/** La preuve qu'un objet, seul à désigner la fiche et là où elle est, est bien elle. */
function preuve(b: Fiche, o: ObjetOsm): string | undefined {
  const [nom, ici, site] = [memeCoeur(o, b), auMemeEndroit(b, o), memeSite(b, o)]
  if (nom && ici) return 'même nom, au même endroit'
  if (site && ici) return 'même site, au même endroit'
  return nom && site ? 'même nom, même site, même commune' : undefined
}

export interface Sur {
  n: string
  osm: string
  wikidata?: string
  preuve: string
}

/** `cles` : l'objet qu'un lot a dit être une fiche (`clesDesLots`). Une fiche que rien ne désigne n'est dans aucune des deux listes. */
export function rapprocher(fiches: readonly Fiche[], objets: readonly ObjetOsm[], cles: ReadonlyMap<string, string>): { surs: Sur[]; ecartees: { n: string; raison: string }[] } {
  const surs: Sur[] = []
  const ecartees: { n: string; raison: string }[] = []
  for (const b of fiches) {
    const r = lObjetDe(b, fiches, objets, cles)
    if (r === undefined) continue
    if ('raison' in r) {
      ecartees.push({ n: b.n, raison: r.raison })
      continue
    }
    const { osm, wikidata } = r.objet
    const propre = wikidata !== undefined && MOTIF_WIKIDATA.test(wikidata) && !objets.some((o) => o.osm !== osm && o.wikidata === wikidata)
    surs.push({ n: b.n, osm, ...(propre ? { wikidata } : {}), preuve: r.preuve })
  }
  return { surs, ecartees }
}

type Rapproche = { objet: ObjetOsm; preuve: string } | { raison: string }

function lObjetDe(b: Fiche, fiches: readonly Fiche[], objets: readonly ObjetOsm[], cles: ReadonlyMap<string, string>): Rapproche | undefined {
  const donnes = [...cles].flatMap(([osm, n]) => (n === b.n ? [osm] : []))
  const [donne] = donnes
  if (donne === undefined) return parElleMeme(b, fiches, objets, cles)
  if (donnes.length > 1) return plusieurs(donnes)
  const objet = objets.find((o) => o.osm === donne)
  if (objet === undefined || !confirme(b, objet)) return { raison: `${donne}, noté par un lot, ne la confirme plus` }
  const autres = objets.filter((o) => o !== objet)
  const surPlace = auMemeEndroit(b, objet) ? undefined : autres.find((o) => auMemeEndroit(b, o) && confirmeSansLeLieu(b, o))
  const ailleurs = horsDeSonLieu(b, objet) ?? (surPlace === undefined ? undefined : `${surPlace.osm} est à son adresse`)
  if (ailleurs === undefined) return { objet, preuve: 'objet noté par un lot' }
  // Le numéro noté ne vaut plus rien : un autre objet doit faire sa propre preuve.
  const r = parElleMeme(b, fiches, autres, cles)
  if (r !== undefined && 'objet' in r) return r
  return { raison: [`${donne}, noté par un lot : ${ailleurs}`, ...(r === undefined ? [] : [r.raison])].join(' ; ') }
}

const plusieurs = (quoi: readonly string[]) => ({ raison: `${String(quoi.length)} objets la désignent (${quoi.join(', ')})` })

/** Sans numéro noté : le seul objet qui désigne la fiche, s'il a une preuve. */
function parElleMeme(b: Fiche, fiches: readonly Fiche[], objets: readonly ObjetOsm[], cles: ReadonlyMap<string, string>): Rapproche | undefined {
  const siens = objets.filter((o) => designeLaFiche(o, b))
  const [objet] = siens
  if (objet === undefined) return undefined
  if (siens.length > 1) return plusieurs(siens.map((o) => o.osm))
  const pris = cles.get(objet.osm)
  if (pris !== undefined) return { raison: `${objet.osm} est donné à « ${pris} » par un lot` }
  const autre = fiches.find((f) => f.n !== b.n && designeLaFiche(objet, f))
  if (autre !== undefined) return { raison: `${objet.osm} désigne aussi « ${autre.n} »` }
  const p = preuve(b, objet)
  const ailleurs = horsDeSonLieu(b, objet)
  if (p !== undefined && ailleurs !== undefined) return { raison: `${objet.osm} (« ${objet.nom} ») : ${ailleurs}` }
  return p === undefined ? { raison: `${objet.osm} (« ${objet.nom} », ${objet.commune}) : nom proche, sans preuve` } : { objet, preuve: p }
}

const OBJET = /^(?:node|way|relation)\/\d+$/

/** Les objets que les lectures des campagnes (`curation/campagne/*-lus.json`) et les lots ont dit être une fiche. */
export function clesDesLots(lectures: readonly (readonly { cle: string; n: string }[])[], lots: Parameters<typeof equivalencesDesLots>[0], noms: ReadonlySet<string>): Map<string, string> {
  const lues = lectures.flat().flatMap(({ cle, n }): [string, string][] => (OBJET.test(cle) && noms.has(n) ? [[cle, n]] : []))
  return new Map([...lues, ...equivalencesDesLots(lots, noms)])
}

const JAMAIS_VRAI = new Set([undefined, 'no'])

/**
 * L'étiquette dit que la brasserie n'est plus là (`disused:craft`, `closed`), ou
 * un `fixme` le demande (« a apparemment disparu », « est-ce que ça existe
 * encore ? »). `disused:shop` ou `was:amenity` parlent de ce qu'était le lieu avant.
 */
function estDitDisparu(tags: Readonly<Record<string, string>>): boolean {
  const cles = ['disused', 'abandoned', 'closed', 'end_date', 'disused:microbrewery', 'abandoned:microbrewery']
  if (cles.some((k) => !JAMAIS_VRAI.has(tags[k])) || tags['disused:craft'] === 'brewery' || tags['abandoned:craft'] === 'brewery') return true
  return /dispar|exist|ferm[ée]|closed|still here/i.test(`${tags['fixme'] ?? ''} ${tags['FIXME'] ?? ''}`)
}

/** Les objets d'une réponse d'Overpass, avec leur commune (dite, ou la plus proche). */
export function objetsDeLExtraction(elements: readonly ElementOverpass[], communes: readonly CommuneFrance[], rectangles: Readonly<Record<string, Rectangle>>): ObjetOsm[] {
  return elements.flatMap((e) => {
    const b = lireElementOverpass(e)
    if (b === null || OSM_ECARTES.has(b.osm)) return []
    const r = rattacher(b, communes, rectangles)
    if ('exclu' in r) return []
    const { wikidata, 'addr:street': rue = e.tags?.['contact:street'] } = e.tags ?? {}
    return [{ osm: b.osm, nom: b.nom, commune: r.commune, lat: b.lat, lon: b.lon, ...(b.site === undefined ? {} : { site: b.site }), ...(wikidata === undefined ? {} : { wikidata }), ...(rue === undefined ? {} : { rue }), ...(estDitDisparu(e.tags ?? {}) ? { disparu: true as const } : {}) }]
  })
}

/** `controler` : l'objet relu est-il encore cette brasserie ? La raison du refus, ou `undefined`. */
export function defautDeLIdentifiant(b: Fiche, propose: { osm: string; wikidata?: string | undefined }, reponse: unknown, communes: readonly CommuneFrance[], rectangles: Readonly<Record<string, Rectangle>>): string | undefined {
  const { osm, wikidata } = propose
  const p = lireObjetOsm(reponse, osm)
  const element = (reponse as { elements?: ElementOverpass[] } | null)?.elements?.find((e) => `${e.type}/${String(e.id)}` === osm)
  const tags = element?.tags ?? {}
  if (p === undefined || element === undefined) return `${osm} : introuvable, ou sans nom`
  if (tags['craft'] !== 'brewery' && tags['microbrewery'] !== 'yes') return `${osm} : n'est plus une brasserie sur OpenStreetMap`
  // Lu comme dans l'extraction : la même garde, sur le même objet.
  const [o] = objetsDeLExtraction([{ ...element, lat: p.lat, lon: p.lon }], communes, rectangles)
  if (o === undefined || !confirme(b, o)) return `${osm} : « ${p.nom} » ne confirme pas « ${b.n} »`
  const ailleurs = horsDeSonLieu(b, o)
  if (ailleurs !== undefined) return `${osm} : ${ailleurs}`
  return wikidata === undefined || tags['wikidata'] === wikidata ? undefined : `${osm} : ne porte pas ${wikidata}`
}
