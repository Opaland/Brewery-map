/**
 * S269 — retire de la couche OpenStreetMap (`src/donnees-osm/brasseries-osm.json`)
 * les brasseries devenues des fiches de `data/breweries.json`, sans
 * nouvelle requête Overpass (`retirerCeQuiADesFiches`), puis met à jour
 * les noms devenus (S553), pour que le carnet suive.
 *
 *   npx tsx outils/osm-retirer.ts
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { fichierOsmSchema, retirerCeQuiADesFiches } from '../src/core/osm-france'
import { validerBrasseries } from '../src/core/schema'
import { COUCHE_OSM, ecrireNomsDevenus, memesBrasseries } from './noms-devenus'

const fiches = validerBrasseries(JSON.parse(readFileSync('data/breweries.json', 'utf8')))
if (!fiches.ok) throw new Error('data/breweries.json invalide')
const couche = fichierOsmSchema.parse(JSON.parse(readFileSync(COUCHE_OSM, 'utf8')))
const { couche: nouvelle, retirees } = retirerCeQuiADesFiches(couche, fiches.brasseries, memesBrasseries(fiches.brasseries))
writeFileSync(COUCHE_OSM, `${JSON.stringify(nouvelle)}\n`)
for (const r of retirees) console.log(`${r.osm} « ${r.nom} » → fiche « ${r.fiche} »`)
console.log(`${String(retirees.length)} retirée(s) ; ${String(nouvelle.brasseries.length)} gardée(s)`)
console.log(`${String(ecrireNomsDevenus())} nom(s) suivi(s) par le carnet`)
