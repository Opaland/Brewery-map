/**
 * S820 (#382) : les notes OpenStreetMap ouvertes qui parlent d'une brasserie en
 * France, pour la veille.
 *
 *   npx tsx outils/veille-notes.ts veille-2027-01
 *
 * Écrit `curation/<lot>-notes.md`, sans écraser. N'écrit jamais `data/`, ne
 * répond à aucune note. Source : la recherche de notes de l'API 0.6, une
 * requête par terme, l'une après l'autre ; la politique d'usage de l'API est
 * dite dans `docs/stories/S820.md`.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import type { CommuneFrance, Rectangle } from '../src/core/communes'
import { fichierOsmSchema } from '../src/core/osm-france'
import { brasseriesSchema } from '../src/core/schema'
import { compteRenduDesNotes, lireNotes, TERMES, trierNotes, urlRecherche, type Note } from '../src/core/veille-notes'
import { AGENT_NOTES, fetchCompte } from './requetes'

const lot = process.argv[2] ?? ''
if (!/^[a-z0-9-]+$/.test(lot)) {
  console.error('usage : npx tsx outils/veille-notes.ts <nom du lot, ex. veille-2027-01>')
  process.exit(2)
}
const sortie = `curation/${lot}-notes.md`
if (existsSync(sortie)) {
  console.error(`${sortie} existe déjà : choisir un autre nom de lot.`)
  process.exit(1)
}
const lire = (chemin: string) => JSON.parse(readFileSync(chemin, 'utf8')) as unknown

const notes: Note[] = []
for (const terme of TERMES) {
  await new Promise((ok) => setTimeout(ok, 1100))
  const r = await fetchCompte(urlRecherche(terme), {
    headers: { 'User-Agent': AGENT_NOTES },
    signal: AbortSignal.timeout(120_000),
  })
  // Un refus ne se contourne pas : ni reprise, ni autre chemin.
  if (!r.ok) throw new Error(`notes « ${terme} » : HTTP ${String(r.status)}`)
  const lues = lireNotes(await r.json())
  console.log(`« ${terme} » : ${String(lues.length)} notes`)
  notes.push(...lues)
}

const tri = trierNotes(notes, {
  points: [
    ...brasseriesSchema.parse(lire('data/breweries.json')).map((b) => ({ nom: b.n, lat: b.lat, lon: b.lon })),
    ...fichierOsmSchema
      .parse(lire('src/donnees-osm/brasseries-osm.json'))
      .brasseries.map(([nom, , , , lat, lon]) => ({ nom, lat, lon })),
  ],
  communes: lire('public/communes-france.json') as CommuneFrance[],
  rectangles: lire('public/communes/departements.json') as Record<string, Rectangle>,
})
writeFileSync(sortie, compteRenduDesNotes(tri, { lot, lu: new Date().toISOString().slice(0, 10) }))
console.log(`${String(tri.proposees.length)} à vérifier, ${String(tri.connues.length)} sur une brasserie connue → ${sortie}`)
