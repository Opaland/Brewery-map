/**
 * S412 (#381, Cédric le 04/12) — le lot des objets OpenStreetMap et Wikidata
 * des fiches qui n'en ont pas encore, quand le rapprochement est sûr
 * (`src/core/identifiants-externes.ts`). À relancer après une campagne.
 *
 *   npx tsx outils/identifiants-osm.ts <lot> [extraction.json]
 *
 * Écrit `curation/<lot>.json` et la liste des fiches écartées, avec la
 * raison. Une seule requête, à Overpass : toute la métropole, sans rien des
 * fiches. Une réponse déjà lue se donne en second, et rien n'est demandé.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { estFichierDeLotDepartemental } from '../src/core/campagne'
import type { CommuneFrance, Rectangle } from '../src/core/communes'
import { lireLot } from '../src/core/curation'
import { clesDesLots, objetsDeLExtraction, rapprocher } from '../src/core/identifiants-externes'
import type { ElementOverpass } from '../src/core/osm-france'
import { urlObjetOsm } from '../src/core/position-osm'
import { validerBrasseries } from '../src/core/schema'
import { demanderOverpass, RECTANGLE_METROPOLE } from './overpass'

const nomDuLot = process.argv.at(2)
const extraction = process.argv.at(3)
if (nomDuLot === undefined || !/^[\w-]+$/.test(nomDuLot)) throw new Error('usage : npx tsx outils/identifiants-osm.ts <lot> [extraction.json]')
const chemin = `curation/${nomDuLot}.json`
if (existsSync(chemin)) throw new Error(`${chemin} existe déjà`)
const lire = (f: string): unknown => JSON.parse(readFileSync(f, 'utf8'))

const lues = validerBrasseries(lire('data/breweries.json'))
if (!lues.ok) throw new Error('data/breweries.json invalide')
const fiches = lues.brasseries

const rect = RECTANGLE_METROPOLE.join(',')
const { elements } =
  extraction === undefined
    ? await demanderOverpass(`[out:json][timeout:170];(nwr["craft"="brewery"](${rect});nwr["microbrewery"="yes"](${rect}););out center tags;`, 'métropole et Corse')
    : (lire(extraction) as { elements: ElementOverpass[] })
const objets = objetsDeLExtraction(elements, lire('public/communes-france.json') as CommuneFrance[], lire('public/communes/departements.json') as Record<string, Rectangle>)
const cles = clesDesLots(
  readdirSync('curation/campagne')
    .filter((f) => f.endsWith('-lus.json'))
    .map((f) => lire(`curation/campagne/${f}`) as { cle: string; n: string }[]),
  readdirSync('curation')
    .filter(estFichierDeLotDepartemental)
    .map((f) => lire(`curation/${f}`) as Parameters<typeof clesDesLots>[1][number]),
  new Set(fiches.map((b) => b.n)),
)

const { surs, ecartees } = rapprocher(fiches, objets, cles)
const sansObjet = new Set(fiches.filter((b) => b.osm === undefined).map((b) => b.n))
const noms = new Map(objets.map((o) => [o.osm, o.nom]))
const aujourdhui = new Date().toISOString().slice(0, 10)
const propositions = surs
  .filter((s) => sansObjet.has(s.n))
  .map(({ n, osm, wikidata, preuve }) => ({
    n,
    changements: { osm, ...(wikidata === undefined ? {} : { wikidata }) },
    verifieLe: aujourdhui,
    sources: [urlObjetOsm(osm)],
    extrait: `« ${noms.get(osm) ?? ''} »${wikidata === undefined ? '' : `, wikidata=${wikidata}`}`,
    choix: `Rapprochement sûr : ${preuve} (S412).`,
  }))
const lot = { lot: nomDuLot, revues: [], propositions }
const lu = lireLot(lot, aujourdhui)
if (!lu.ok) throw new Error(`lot invalide :\n${lu.erreurs.join('\n')}`)
writeFileSync(chemin, `${JSON.stringify(lot, null, 1)}\n`)
const compte = new Map<string, number>()
for (const p of propositions) compte.set(p.choix, (compte.get(p.choix) ?? 0) + 1)
console.log(`${chemin} : ${String(propositions.length)} proposition(s), dont ${String(propositions.filter((p) => 'wikidata' in p.changements).length)} avec Wikidata`)
for (const [quoi, n] of compte) console.log(`- ${String(n)} : ${quoi}`)
console.log(`\nÉcartées (${String(ecartees.length)}) :\n${ecartees.map((e) => `- ${e.n} : ${e.raison}`).join('\n')}`)
