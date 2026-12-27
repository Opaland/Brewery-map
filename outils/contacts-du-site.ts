/**
 * S561 — le téléphone que chaque brasserie publie sur son propre site, pour
 * les fiches qui n'en ont pas. Sans agent ni recherche : le site déjà noté,
 * puis deux de ses pages au plus (contact, horaires…).
 *
 *   npx tsx outils/contacts-du-site.ts --etalon          # mesure sur les fiches au numéro déjà vérifié
 *   npx tsx outils/contacts-du-site.ts <lot> [--sauf "Nom A|Nom B"]
 *
 * Écrit `curation/<lot>.json`, un extrait par ligne, à relire avant de
 * l'appliquer : `--sauf` écarte celles dont l'extrait montre un autre usage.
 * Aucun refus contourné (`lirePageAvec`), une requête à la fois par site.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { enActivite } from '../src/core/activite'
import { lireLot } from '../src/core/curation'
import { validerBrasseries, type Brasserie } from '../src/core/schema'
import { pagesDeContact, telephoneDuSite, type PageDuSite, type Trouve } from './contacts-du-site-regles'
import { lirePageAvec } from './lire-page'
import { fetchCompte } from './requetes'

const DELAI_MS = 12_000
const PAUSE_MS = 500
/** Sites lus en même temps ; chacun est seul sur son hôte. */
const EN_PARALLELE = 40

const premier = process.argv.at(2)
const options = process.argv.slice(3)
const etalon = premier === '--etalon'
if (premier === undefined || (!etalon && !/^[\w-]+$/.test(premier))) throw new Error('usage : npx tsx outils/contacts-du-site.ts --etalon | <lot> [--sauf "Nom A|Nom B"]')
const chemin = `curation/${premier}.json`
if (!etalon && existsSync(chemin)) throw new Error(`${chemin} existe déjà`)
const sauf = new Set(options[0] === '--sauf' ? (options[1] ?? '').split('|') : [])

const lues = validerBrasseries(JSON.parse(readFileSync('data/breweries.json', 'utf8')))
if (!lues.ok) throw new Error('data/breweries.json invalide')
const cibles = lues.brasseries.filter((b) => enActivite(b) && b.contact?.site !== undefined && (b.contact.tel !== undefined) === etalon)
const inconnus = [...sauf].filter((n) => !cibles.some((b) => b.n === n))
if (inconnus.length > 0) throw new Error(`--sauf : pas à lire ici, ${inconnus.join(', ')}`)

async function lire(url: string): Promise<PageDuSite | undefined> {
  try {
    const p = await lirePageAvec((u, init) => fetchCompte(u, { ...init, signal: AbortSignal.timeout(DELAI_MS) }), url)
    return p.ok ? { url, html: p.texte } : undefined
  } catch {
    return undefined
  }
}

const trouves = new Map<string, Trouve>()
// Deux fiches d'une même maison peuvent partager un site : un seul fil par hôte.
const parHote = new Map<string, Brasserie[]>()
for (const b of cibles) {
  const hote = new URL(b.contact?.site ?? '').hostname.replace(/^www\./, '')
  parHote.set(hote, [...(parHote.get(hote) ?? []), b])
}
const file = [...parHote.values()]
await Promise.all(
  Array.from({ length: EN_PARALLELE }, async () => {
    for (let groupe = file.shift(); groupe !== undefined; groupe = file.shift()) for (const b of groupe) {
      const accueil = await lire(b.contact?.site ?? '')
      const pages = accueil === undefined ? [] : [accueil]
      for (const url of accueil === undefined ? [] : pagesDeContact(accueil)) {
        await new Promise((r) => setTimeout(r, PAUSE_MS))
        const p = await lire(url)
        if (p !== undefined) pages.push(p)
      }
      trouves.set(b.n, pages.length === 0 ? { raison: 'site non lu' } : telephoneDuSite(pages))
    }
  }),
)

const chiffres = (t: string) => t.replace(/\D/g, '')
if (etalon) {
  const avec = cibles.flatMap((b) => {
    const t = trouves.get(b.n)
    return t !== undefined && 'tel' in t ? [{ b, t }] : []
  })
  const faux = avec.filter(({ b, t }) => chiffres(b.contact?.tel ?? '') !== chiffres(t.tel))
  console.log(`${String(cibles.length)} fiches au numéro vérifié ; un seul numéro sur le site : ${String(avec.length)}, dont ${String(avec.length - faux.length)} le même.`)
  for (const { b, t } of faux) console.log(`- ${b.n} : ${b.contact?.tel ?? ''} vérifié, ${t.tel} lu sur ${t.page.url}`)
} else {
  const aujourdhui = new Date().toISOString().slice(0, 10)
  const proposer = (b: Brasserie, t: Extract<Trouve, { tel: string }>) => ({
    n: b.n,
    changements: { contact: { ...b.contact, tel: t.tel, source: t.page.url, verifieLe: aujourdhui } },
    verifieLe: aujourdhui,
    sources: [t.page.url],
    extrait: t.extrait,
  })
  const propositions = cibles.flatMap((b) => {
    const t = trouves.get(b.n)
    return t !== undefined && 'tel' in t && !sauf.has(b.n) ? [proposer(b, t)] : []
  })
  const lot = { lot: premier, propositions }
  const lu = lireLot(lot, aujourdhui)
  if (!lu.ok) throw new Error(lu.erreurs.join('\n'))
  writeFileSync(chemin, `${JSON.stringify(lot, null, 1)}\n`)
  const raisons = new Map<string, number>()
  for (const t of trouves.values()) if ('raison' in t) {
    const r = /^\d+ numéros/.test(t.raison) ? 'plusieurs numéros' : t.raison.replace(/^.* : /, '')
    raisons.set(r, (raisons.get(r) ?? 0) + 1)
  }
  console.log(`${chemin} : ${String(propositions.length)} proposition(s) sur ${String(cibles.length)} site(s) ; ${[...raisons].map(([r, n]) => `${r} : ${String(n)}`).join(' ; ')} ; écartées à la main : ${String(sauf.size)}.`)
}
