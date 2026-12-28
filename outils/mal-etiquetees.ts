/**
 * S729 (#60) : les lieux qu'OpenStreetMap connaît sans `craft=brewery` et qui
 * sont peut-être des brasseries, pour la veille.
 *
 *   npx tsx outils/mal-etiquetees.ts veille-2027-01
 *
 * Écrit `curation/<lot>-candidates.md`, sans écraser : les seuls lieux jamais
 * montrés (S746, #563). La liste complète et la mémoire des lieux montrés, sous
 * `curation/mal-etiquetees/`, sont réécrites à chaque passage. N'écrit jamais
 * `data/` ni la couche de la carte (CLAUDE.md §0).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import type { CommuneFrance, Rectangle } from '../src/core/communes'
import { candidatesMalEtiquetees, CLES_DU_NOM, passageDeVeille } from '../src/core/mal-etiquetees'
import { fichierOsmSchema } from '../src/core/osm-france'
import { brasseriesSchema } from '../src/core/schema'
import { demanderOverpass } from './overpass'

const lot = process.argv[2] ?? ''
if (!/^[a-z0-9-]+$/.test(lot)) {
  console.error('usage : npx tsx outils/mal-etiquetees.ts <nom du lot, ex. veille-2027-01>')
  process.exit(2)
}
const sortie = `curation/${lot}-candidates.md`
if (existsSync(sortie)) {
  console.error(`${sortie} existe déjà : choisir un autre nom de lot.`)
  process.exit(1)
}
const TOUTES = 'curation/mal-etiquetees/toutes.md'
const MEMOIRE = 'curation/mal-etiquetees/montrees.json'
const lire = (chemin: string) => JSON.parse(readFileSync(chemin, 'utf8')) as unknown

/** Métropole et Corse, le rectangle de `osm-france.ts` ; les DROM ne sont pas lus. */
const RECTANGLE = '41.3,-5.3,51.2,9.7'
const requete =
  '[out:json][timeout:170];(' +
  `nwr["name"~"brass|bi[eè]re|brew",i][~"^(${CLES_DU_NOM.join('|')})$"~"."](${RECTANGLE});` +
  `nwr["microbrewery"="yes"](${RECTANGLE});nwr["industrial"="brewery"](${RECTANGLE});nwr["product"~"beer"](${RECTANGLE});` +
  ');out center tags;'
const { elements, base } = await demanderOverpass(requete, 'brasseries mal étiquetées')

const liste = candidatesMalEtiquetees(elements, {
  fiches: brasseriesSchema.parse(lire('data/breweries.json')),
  couche: fichierOsmSchema
    .parse(lire('src/donnees-osm/brasseries-osm.json'))
    .brasseries.map(([nom, , commune, , lat, lon]) => ({ nom, commune, lat, lon })),
  communes: lire('public/communes-france.json') as CommuneFrance[],
  rectangles: lire('public/communes/departements.json') as Record<string, Rectangle>,
})
const memoire = existsSync(MEMOIRE) ? readFileSync(MEMOIRE, 'utf8') : undefined
const passage = passageDeVeille(liste, memoire, { lot, base, toutes: TOUTES })
mkdirSync('curation/mal-etiquetees', { recursive: true })
writeFileSync(sortie, passage.compteRendu)
writeFileSync(TOUTES, passage.complete)
writeFileSync(MEMOIRE, passage.memoire)
console.log(
  `${String(elements.length)} éléments lus, ${String(liste.length)} candidates dont ${String(passage.nouvelles)} jamais montrées → ${sortie}`,
)
