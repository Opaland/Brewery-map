/**
 * Les brasseries mal étiquetées dans OpenStreetMap (S729, #60) : la carte ne
 * lit que `craft=brewery`. Ce module trie ce que `outils/mal-etiquetees.ts` a
 * lu d'autre, en **candidates** pour la veille : jamais une fiche, jamais un
 * point de la carte.
 */
import type { CommuneFrance, Rectangle } from './communes'
import {
  dejaDansLeFichier,
  designeLaFiche,
  lireElementOverpass,
  OSM_ECARTES,
  raisonDEcarter,
  rattacher,
  type ElementOverpass,
} from './osm-france'
import { distanceKm } from './distance'
import { auMemePoint } from './position-osm'
import { normaliser } from './recherche'
import type { Brasserie } from './schema'

export interface Candidate {
  osm: string
  nom: string
  commune: string
  dep: string
  /** La commune vient de la position : près d'une frontière, à vérifier. */
  deduite: boolean
  signal: 'etiquette' | 'nom'
  /** Les étiquettes qui l'ont fait retenir, ou qui disent ce qu'est le lieu. */
  etiquettes: string
  /**
   * La fiche la plus proche, si elle est au même point (S738, #563) : sans
   * doute la même brasserie sous un autre nom. Signalée, jamais retirée.
   */
  voisine?: { fiche: string; metres: number }
}

/**
 * Le nom ne compte pas : ceux que `designeLaFiche` rapproche sont déjà sortis
 * de la liste. Écartés : le même site web (les pubs d'une enseigne, à des
 * kilomètres) et `memeBrasserieSurement` (5 km quel que soit le nom).
 */
function ficheAuMemePoint(p: { lat: number; lon: number }, fiches: readonly Brasserie[]): Candidate['voisine'] {
  const [proche] = fiches
    .filter((f) => auMemePoint(p, f))
    .map((f) => ({ fiche: f.n, metres: Math.round(distanceKm(p, f) * 1000) }))
    .sort((a, b) => a.metres - b.metres)
  return proche
}

/** Des mots entiers : « Corbière » et « Autohaus Brass » ne disent pas la bière. */
const NOM_DE_BRASSERIE = /\b(?:(?:micro[- ]?)?brasserie|brasseurs?|brassage|brassicole|bieres?|brewery|brewing)\b/
/** Les clés d'un commerce ou d'un atelier : sans elles, un nom seul ne dit rien (une rue, un arrêt). */
export const CLES_DU_NOM = ['shop', 'craft', 'man_made', 'industrial', 'office'] as const
const RESTAURATION = new Set(['restaurant', 'cafe', 'fast_food', 'bar', 'pub', 'biergarten', 'nightclub'])
const DITES = ['microbrewery', 'industrial', 'product', 'amenity', ...CLES_DU_NOM.filter((c) => c !== 'industrial')]

function signalDe(nom: string, e: Readonly<Record<string, string>>): Candidate['signal'] | undefined {
  if (e['microbrewery'] === 'yes' || e['industrial'] === 'brewery' || /\bbeer\b/.test(e['product'] ?? '')) return 'etiquette'
  if (!CLES_DU_NOM.some((c) => c in e) || RESTAURATION.has(e['amenity'] ?? '')) return undefined
  return NOM_DE_BRASSERIE.test(normaliser(nom)) ? 'nom' : undefined
}

export function candidatesMalEtiquetees(
  elements: readonly ElementOverpass[],
  connu: {
    fiches: readonly Brasserie[]
    couche: readonly { nom: string; commune: string; lat: number; lon: number }[]
    communes: readonly CommuneFrance[]
    rectangles: Readonly<Record<string, Rectangle>>
  },
): Candidate[] {
  const vus = new Set<string>()
  const liste: Candidate[] = []
  for (const element of elements) {
    const e = element.tags ?? {}
    const b = lireElementOverpass(element)
    if (b === null || vus.has(b.osm) || OSM_ECARTES.has(b.osm) || e['craft'] === 'brewery') continue
    vus.add(b.osm)
    // Un lieu dit vide ou désaffecté n'est plus une brasserie (revue adverse S729).
    if (e['shop'] === 'vacant' || Object.keys(e).some((c) => c.startsWith('disused:'))) continue
    const signal = signalDe(b.nom, e)
    if (signal === undefined || raisonDEcarter(b.nom, e) !== undefined) continue
    const r = rattacher(b, connu.communes, connu.rectangles)
    if ('exclu' in r) continue
    const point = { nom: b.nom, lat: b.lat, lon: b.lon }
    if (dejaDansLeFichier(point, connu.fiches) !== undefined) continue
    if (connu.couche.some((p) => designeLaFiche(p, { n: b.nom, lat: b.lat, lon: b.lon }))) continue
    const voisine = ficheAuMemePoint(point, connu.fiches)
    liste.push({
      ...(voisine === undefined ? {} : { voisine }),
      osm: b.osm,
      nom: b.nom,
      commune: r.commune,
      dep: r.dep,
      deduite: r.deduite,
      signal,
      etiquettes: DITES.flatMap((c) => (c in e ? [`${c}=${e[c] ?? ''}`] : [])).join(', '),
    })
  }
  return liste.sort((a, b) => a.dep.localeCompare(b.dep) || a.nom.localeCompare(b.nom, 'fr'))
}

/** Ce qu'OSM écrit est une donnée : rien ne doit y ouvrir un lien ni casser le tableau. */
const cellule = (texte: string) => texte.replace(/\s+/g, ' ').replace(/[\\|[\]<>`*_]/g, '\\$&')

export function compteRenduDesCandidates(liste: readonly Candidate[], { lot, base }: { lot: string; base: string }): string {
  const section = (titre: string, lues: readonly Candidate[], avecFiche = false) => [
    `### ${titre} (${String(lues.length)})`,
    '',
    `| Nom (OSM) | Commune | Étiquettes | ${avecFiche ? 'Fiche au même point | ' : ''}Objet |`,
    `|---|---|---|---|${avecFiche ? '---|' : ''}`,
    ...lues.map(
      (c) =>
        `| ${cellule(c.nom)} | ${cellule(c.commune)} (${c.dep})${c.deduite ? ', commune déduite' : ''} | ${cellule(c.etiquettes)} | ${
          c.voisine === undefined ? '' : `${cellule(c.voisine.fiche)}, à ${String(c.voisine.metres)} m | `
        }[${c.osm}](https://www.openstreetmap.org/${c.osm}) |`,
    ),
    '',
  ]
  const seules = liste.filter((c) => c.voisine === undefined)
  return [
    `# ${lot} — brasseries peut-être mal étiquetées dans OpenStreetMap`,
    '',
    `Base OpenStreetMap du ${base}, sans \`craft=brewery\` (\`outils/mal-etiquetees.ts\`, S729).`,
    '',
    '## Candidates',
    '',
    'Aucune n’est vérifiée, et aucune n’entre dans `data/` ni sur la carte sans la décision de Cédric. Une « commune déduite » près d’une frontière peut être à l’étranger.',
    '',
    ...section('Peut-être déjà une fiche, au même point', liste.filter((c) => c.voisine !== undefined), true),
    ...section('Une étiquette dit qu’on y brasse', seules.filter((c) => c.signal === 'etiquette')),
    ...section('Le nom seul le dit', seules.filter((c) => c.signal === 'nom')),
  ].join('\n')
}
