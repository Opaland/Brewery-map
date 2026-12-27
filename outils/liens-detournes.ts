/**
 * S574 — relit un lien par hôte cité par la carte (`data/` et couche
 * OpenStreetMap) et liste les pages qui parlent de jeux d'argent, d'escorte
 * ou d'un domaine à vendre. N'écrit rien : un hôte confirmé à l'œil s'ajoute
 * à `src/core/sites-detournes.ts`, puis `npx tsx outils/osm-retirer.ts`.
 *
 *   npx tsx outils/liens-detournes.ts
 */
import { readFileSync } from 'node:fs'
import { lirePageAvec, lirePagesDe, type PageLue } from './lire-page'
import { liensDe, raisonDeRelire } from './liens-detournes-regles'
import { COUCHE_OSM } from './noms-devenus'
import { hoteDe } from './recontrole-regles'
import { fetchCompte } from './requetes'

const parHote = new Map<string, string>()
for (const lien of liensDe([JSON.parse(readFileSync('data/breweries.json', 'utf8')), JSON.parse(readFileSync(COUCHE_OSM, 'utf8'))])) {
  const hote = hoteDe(lien)
  if (!parHote.has(hote)) parHote.set(hote, lien)
}
const urls = [...parHote.values()]
const lire = (url: string) => lirePageAvec((u, init) => fetchCompte(u, { ...init, signal: AbortSignal.timeout(20_000) }), url)
const page = lirePagesDe(urls, lire)
/** L'état d'une page qui n'a pas pu être lue. */
const etat = (lue: PageLue | null) => (lue === null ? 'sans réponse' : (lue.raison ?? `HTTP ${String(lue.status)}`))
const suspects: string[] = []
const nonLus: string[] = []
await Promise.all(
  urls.map(async (url) => {
    let lue = await page(url).catch(() => null)
    // Un domaine racheté répond souvent « introuvable » à l'ancienne page, et sert le casino à sa racine.
    if (lue?.ok !== true) {
      const racine = await lire(new URL('/', url).href).catch(() => null)
      lue = racine?.ok === true ? racine : lue
    }
    if (lue?.ok !== true) nonLus.push(`${url} : ${etat(lue)}`)
    else {
      const raison = raisonDeRelire(lue.texte)
      if (raison !== undefined) suspects.push(`${url} : ${raison}`)
    }
  }),
)
console.log('À relire à l’œil :', ...suspects.sort().map((s) => `\n  ${s}`))
console.log('Non lus, ni la page ni la racine :', ...nonLus.sort().map((s) => `\n  ${s}`))
console.log(`${String(urls.length)} hôtes, ${String(suspects.length)} à relire, ${String(nonLus.length)} non lus.`)
