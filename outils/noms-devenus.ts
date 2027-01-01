/**
 * S553 (#192) — écrit `src/donnees-osm/noms-devenus.json` : les noms sortis
 * de la couche OpenStreetMap, et la fiche ou le point qu'ils désignent
 * aujourd'hui, pour que le carnet et les liens les suivent.
 *
 *   npx tsx outils/noms-devenus.ts
 *
 * Les couches d'avant se lisent dans l'historique git (aucune requête) : un
 * clone complet est nécessaire. Un nom sorti de `data/` s'y ajoute quand un
 * lot s'applique (`nomsApresLot`, S811), et reste. Appelé par `osm-retirer.ts` et
 * `osm-france.ts`, qui font sortir des noms.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { estFichierDeLotDepartemental } from '../src/core/campagne'
import type { Retrait } from '../src/core/curation'
import { completerNomsConnus, suivrePages, suivreRetraits, tenirLesNoms } from '../src/core/noms-de-data'
import { relever } from '../src/core/noms-devenus'
import { equivalencesDesLots, fichierOsmSchema, memeBrasserieSurement, retirerCeQuiADesFiches, type FichierOsm } from '../src/core/osm-france'
import { validerBrasseries, type Brasserie } from '../src/core/schema'

export const COUCHE_OSM = 'src/donnees-osm/brasseries-osm.json'
export const NOMS_DEVENUS = 'src/donnees-osm/noms-devenus.json'

/**
 * Les objets OSM qu'un lot a dits être une fiche, sous un nom que la règle
 * ne rapproche pas. Chacun cite la ligne qui l'établit.
 */
const MEMES = new Map([
  // curation/dep-29-candidats.md : SIRENE « PENN AR BATZ - LA PAB (ILE-DE-BATZ) » ; même île, 0,2 km (revue adverse S270).
  ['node/9954771298', 'Microbrasserie PAB'],
])

/** Les équivalences écrites ici, puis celles que les lots disent eux-mêmes (revue adverse S271). */
export function memesBrasseries(fiches: readonly Brasserie[]): Map<string, string> {
  return new Map([
    ...MEMES,
    ...equivalencesDesLots(
      readdirSync('curation')
        .filter(estFichierDeLotDepartemental)
        .map((f) => JSON.parse(readFileSync(`curation/${f}`, 'utf8')) as Parameters<typeof equivalencesDesLots>[0][number]),
      new Set(fiches.map((b) => b.n)),
    ),
  ])
}

/** Tous les noms que `data/` a portés (S811) : le test s'en sert sans l'historique git. */
export const NOMS_CONNUS = 'curation/noms-connus.json'
/** S816 : ancien `id` d'une fiche réunie à une autre → le nouveau ; le build en fait des pages. */
export const PAGES_REUNIES = 'curation/pages-reunies.json'
const lireJson = (chemin: string): unknown => JSON.parse(readFileSync(chemin, 'utf8'))
const lireTable = () => lireJson(NOMS_DEVENUS) as Record<string, string>
const lireConnus = () => (lireJson(NOMS_CONNUS) as { noms: string[] }).noms
const ecrire = (chemin: string, contenu: unknown) => { writeFileSync(chemin, `${JSON.stringify(contenu, null, 1)}\n`) }

/**
 * S811 — la table, la liste des noms et les pages réunies (S816) après un lot, sans l'historique git :
 * `curation.ts appliquer` les écrit avec `data/`. Rend l'écriture, à faire
 * une fois tout calculé.
 */
export function nomsApresLot(retraits: readonly Retrait[], avant: readonly Brasserie[], apres: readonly Brasserie[]): () => void {
  const table = suivreRetraits(lireTable(), retraits, avant, apres)
  const noms = completerNomsConnus(lireConnus(), [...avant, ...apres])
  const pages = suivrePages(lireJson(PAGES_REUNIES) as Record<string, string>, retraits, avant, apres)
  return () => {
    ecrire(NOMS_DEVENUS, table)
    ecrire(NOMS_CONNUS, { noms })
    ecrire(PAGES_REUNIES, pages)
  }
}

const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 26 })

export function ecrireNomsDevenus(): number {
  if (git('rev-parse', '--is-shallow-repository').trim() === 'true') throw new Error('clone partiel : lancer « git fetch --unshallow » d’abord')
  const lues = validerBrasseries(JSON.parse(readFileSync('data/breweries.json', 'utf8')))
  if (!lues.ok) throw new Error('data/breweries.json invalide')
  const fiches = lues.brasseries
  const ficheDe = new Map(fiches.map((b) => [b.n, b]))
  const memes = memesBrasseries(fiches)
  const actuelle = fichierOsmSchema.parse(JSON.parse(readFileSync(COUCHE_OSM, 'utf8')))
  const encore = new Set(actuelle.brasseries.map(([, osm]) => osm))
  const noms = new Set([...fiches.map((b) => b.n), ...actuelle.brasseries.map(([n]) => n)])
  // Chaque ligne disparue une seule fois : comparer les 49 couches entières
  // aux fiches prenait une minute.
  const lignes = new Map<string, FichierOsm['brasseries'][number]>()
  for (const h of git('log', '--format=%H', '--', COUCHE_OSM).split('\n').filter((x) => x !== '')) {
    const lue = fichierOsmSchema.safeParse(JSON.parse(git('show', `${h}:${COUCHE_OSM}`)))
    if (!lue.success) continue
    for (const l of lue.data.brasseries) if (!noms.has(l[0])) lignes.set(JSON.stringify(l), l)
  }
  const disparues = [...lignes.values()].map((l) => {
    const r = retirerCeQuiADesFiches({ ...actuelle, brasseries: [l] }, fiches, memes).retirees.at(0)
    const fiche = r === undefined ? undefined : ficheDe.get(r.fiche)
    const [nom, osm, commune, , lat, lon] = l
    const sure = fiche !== undefined && (memes.has(osm) || memeBrasserieSurement({ nom, commune, lat, lon }, fiche))
    if (fiche !== undefined && !sure) console.log(`« ${nom} » (${commune}) : pas suivi, trop loin de « ${fiche.n} » pour en être sûr`)
    return { nom, osm, cible: encore.has(osm) ? osm : sure ? fiche.id : undefined }
  })
  // S811 : les noms de chaque version de `data/`, y compris ceux qu'un lot n'a pas écrits.
  const versions = git('log', '--format=%H', '--', 'data/breweries.json').split('\n').filter((x) => x !== '')
  const vues = versions.flatMap((h) => JSON.parse(git('show', `${h}:data/breweries.json`)) as { n: string }[])
  const connus = completerNomsConnus(existsSync(NOMS_CONNUS) ? lireConnus() : [], [...vues, ...fiches])
  ecrire(NOMS_CONNUS, { noms: connus })
  const avant = existsSync(NOMS_DEVENUS) ? lireTable() : {}
  const table = tenirLesNoms({
    avant,
    calculee: relever(disparues),
    disparues,
    connus: new Set(connus),
    cibles: new Set([...fiches.flatMap((b) => b.id ?? []), ...encore]),
    portes: noms,
  })
  // Sa cible n'existe plus, ou deux points ont porté ce nom : dit, jamais muet.
  for (const nom of Object.keys(avant)) if (!(nom in table)) console.log(`« ${nom} » n’est plus suivi (était ${avant[nom] ?? ''})`)
  ecrire(NOMS_DEVENUS, table)
  return Object.keys(table).length
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  console.log(`${NOMS_DEVENUS} : ${String(ecrireNomsDevenus())} nom(s) suivi(s)`)
}
