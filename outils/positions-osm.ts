/**
 * S557 (#274, décision #36 de Cédric) — le lot des fiches sans adresse
 * trouvée à placer sur leur point OpenStreetMap, plutôt qu'au centre de leur
 * commune. À relancer après une campagne : les points qu'elle vient de
 * retirer de la couche sont dans l'historique git.
 *
 *   npx tsx outils/positions-osm.ts <lot>
 *
 * Écrit `curation/<lot>.json` et la liste des fiches écartées, avec la
 * raison. Seuls des numéros d'objets partent à l'API d'OpenStreetMap, par
 * paquets de 50, et la position de ces points à l'API des communes.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { lireLot } from '../src/core/curation'
import { distanceKm, kmFr } from '../src/core/distance'
import { fichierOsmSchema } from '../src/core/osm-france'
import { defautDuPointOsm, lireObjetOsm, pointDeLaFiche, urlObjetOsm, type LigneOsm } from '../src/core/position-osm'
import { validerBrasseries } from '../src/core/schema'
import { defautDeCommune } from './commune-du-point'
import { lirePage } from './lire-page'
import { COUCHE_OSM } from './noms-devenus'

const nomDuLot = process.argv.at(2)
if (nomDuLot === undefined || !/^[\w-]+$/.test(nomDuLot)) throw new Error('usage : npx tsx outils/positions-osm.ts <lot>')
const chemin = `curation/${nomDuLot}.json`
if (existsSync(chemin)) throw new Error(`${chemin} existe déjà`)

const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 26 })
if (git('rev-parse', '--is-shallow-repository').trim() === 'true') throw new Error('clone partiel : lancer « git fetch --unshallow » d’abord')
const lues = validerBrasseries(JSON.parse(readFileSync('data/breweries.json', 'utf8')))
if (!lues.ok) throw new Error('data/breweries.json invalide')
const fiches = lues.brasseries

// La dernière ligne connue de chaque objet, du plus ancien commit au plus récent.
const points = new Map<string, LigneOsm>()
for (const h of git('log', '--reverse', '--format=%H', '--', COUCHE_OSM).split('\n').filter((x) => x !== '')) {
  const lue = fichierOsmSchema.safeParse(JSON.parse(git('show', `${h}:${COUCHE_OSM}`)))
  if (!lue.success) continue
  for (const [nom, osm, commune, , lat, lon] of lue.data.brasseries) points.set(osm, { nom, osm, commune, lat, lon })
}

const ecartees: string[] = []
const retenues: { fiche: (typeof fiches)[number]; osm: string }[] = []
for (const fiche of fiches.filter((b) => b.coordPrecision === 'centre' || b.coordPrecision === 'commune')) {
  const r = pointDeLaFiche(fiche, [...points.values()], fiches)
  if (r === undefined) continue
  if ('raison' in r) ecartees.push(`${fiche.n} (${fiche.c}) : ${r.raison}`)
  else retenues.push({ fiche, osm: r.point.osm })
}

// Les nœuds par paquets ; un bâtiment se lit seul, avec ses points.
const reponses = new Map<string, unknown>()
const lire = async (url: string): Promise<unknown> => {
  const p = await lirePage(url)
  return p.ok ? (JSON.parse(p.texte) as unknown) : null
}
const noeuds = retenues.filter((r) => r.osm.startsWith('node/'))
for (let i = 0; i < noeuds.length; i += 50) {
  const paquet = noeuds.slice(i, i + 50)
  const r = await lire(`https://api.openstreetmap.org/api/0.6/nodes.json?nodes=${paquet.map((x) => x.osm.slice(5)).join(',')}`)
  for (const x of paquet) reponses.set(x.osm, r)
}
for (const x of retenues.filter((r) => !r.osm.startsWith('node/'))) reponses.set(x.osm, await lire(urlObjetOsm(x.osm)))

const aujourdhui = new Date().toISOString().slice(0, 10)
const communes = new Map<string, string | undefined>()
// Dix à la fois : le service en accepte 50 par seconde.
for (let i = 0; i < retenues.length; i += 10) {
  await Promise.all(
    retenues.slice(i, i + 10).map(async ({ fiche, osm }) => {
      const p = lireObjetOsm(reponses.get(osm), osm)
      if (p !== undefined) communes.set(osm, await defautDeCommune(p, fiche.c))
    }),
  )
}
const propositions = retenues.flatMap(({ fiche, osm }) => {
  const p = lireObjetOsm(reponses.get(osm), osm)
  const defaut = p === undefined ? `${osm} : introuvable, ou sans nom` : (defautDuPointOsm(fiche, p, reponses.get(osm), osm) ?? communes.get(osm))
  if (p === undefined || defaut !== undefined) {
    ecartees.push(`${fiche.n} (${fiche.c}) : ${defaut ?? ''}`)
    return []
  }
  return [
    {
      n: fiche.n,
      changements: { lat: p.lat, lon: p.lon, coordPrecision: 'osm' as const },
      verifieLe: aujourdhui,
      sources: [urlObjetOsm(osm)],
      extrait: `« ${p.nom} »${p.rue === undefined ? '' : `, ${p.rue}`} : ${String(p.lat)}, ${String(p.lon)}.`,
      choix: `Adresse non trouvée : ${kmFr(distanceKm(fiche, p))} km du point d'avant (décision #36, S557).`,
    },
  ]
})
const lot = { lot: nomDuLot, propositions }
const lu = lireLot(lot, aujourdhui)
if (!lu.ok) throw new Error(`lot invalide :\n${lu.erreurs.join('\n')}`)
writeFileSync(chemin, `${JSON.stringify(lot, null, 1)}\n`)
console.log(`${chemin} : ${String(propositions.length)} proposition(s)\n\nÉcartées (${String(ecartees.length)}) :\n${ecartees.map((e) => `- ${e}`).join('\n')}`)
