/**
 * S550 — relit chaque source déjà notée dans `data/` (celle de la fiche et,
 * depuis S804, celles de ses horaires et de son contact), sans agent ni
 * recherche, et dit quelles fiches relire en premier (revue stratégique du
 * 26/12, chantier « Tenir à jour »).
 *
 *   npx tsx outils/recontrole.ts            # relit et affiche le bilan
 *   npx tsx outils/recontrole.ts --ecrire   # réécrit curation/RECONTROLE.md
 *
 * Une requête par source (trois, enchaînées, si la page est une vérification
 * de l'âge), par `lirePageAvec` : comptée par hôte, l'en-tête de l'outil,
 * aucun refus contourné. Les sources d'un même hôte (« www. » ou non) se
 * lisent l'une après l'autre, `PAUSE_MS` entre deux.
 * Les pages citées pour l'entrée et les toilettes (S805, #613) se relisent
 * avec elles, et ont leur partie du rapport ; de même les extraits de la
 * visite et de la cuisine (S816, #654).
 * Ne change rien dans `data/`.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { validerBrasseries } from '../src/core/schema'
import { accesARelire, rapportAcces } from './acces-regles'
import { lirePageAvec } from './lire-page'
import { motsARelire, rapportMots } from './mots-regles'
import { aRelire, hoteDe, pagesDesBlocs, rapport, rapportDesBlocs, verdicts, verdictsDesBlocs, type Relecture } from './recontrole-regles'
import { fetchCompte } from './requetes'

/** Au-delà, la source est dite injoignable : un site qui met plus longtemps ne se lit pas non plus à la main. */
const DELAI_MS = 30_000
/** Entre deux requêtes au même hôte (un office de tourisme porte jusqu'à 39 sources). */
const PAUSE_MS = 1_000
/** Hôtes lus en même temps. */
const EN_PARALLELE = 12

const valide = validerBrasseries(JSON.parse(readFileSync('data/breweries.json', 'utf8')))
if (!valide.ok) throw new Error('data/breweries.json invalide')
const fiches = valide.brasseries

const parHote = new Map<string, string[]>()
for (const src of new Set([...aRelire(fiches), ...pagesDesBlocs(fiches).map((p) => p.src), ...accesARelire(fiches), ...motsARelire(fiches)])) {
  const hote = hoteDe(src)
  parHote.set(hote, [...(parHote.get(hote) ?? []), src])
}

const relectures: Relecture[] = []
async function lireHote(sources: readonly string[]) {
  for (const [i, src] of sources.entries()) {
    if (i > 0) await new Promise((r) => setTimeout(r, PAUSE_MS))
    try {
      const page = await lirePageAvec((url, init) => fetchCompte(url, { ...init, signal: AbortSignal.timeout(DELAI_MS) }), src)
      relectures.push({ src, page })
    } catch {
      relectures.push({ src, page: null })
    }
  }
}

const file = [...parHote.values()]
await Promise.all(
  Array.from({ length: EN_PARALLELE }, async () => {
    for (let sources = file.shift(); sources !== undefined; sources = file.shift()) await lireHote(sources)
  }),
)

const date = new Date().toISOString().slice(0, 10)
const acces = rapportAcces(fiches, relectures)
const mots = rapportMots(fiches, relectures)
const texte = rapport(fiches, relectures, date) + rapportDesBlocs(fiches, relectures) + acces.texte + mots.texte
if (process.argv.includes('--ecrire')) {
  writeFileSync('curation/RECONTROLE.md', texte)
  console.log('curation/RECONTROLE.md réécrit.')
}
const bilan = (classees: readonly { verdict: string }[]) => {
  const compte = new Map<string, number>()
  for (const { verdict } of classees) compte.set(verdict, (compte.get(verdict) ?? 0) + 1)
  return [...compte].map(([v, n]) => `${v} : ${String(n)}`).join(' ; ')
}
console.log(`sources — ${bilan(verdicts(fiches, relectures))}`)
console.log(`horaires et contact — ${bilan(verdictsDesBlocs(fiches, relectures))}`)
console.log(acces.bilan)
console.log(mots.bilan)
