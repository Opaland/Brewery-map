/**
 * S509 — le lot des fiches à placer à leur adresse écrite.
 *
 *   npx tsx outils/positions.ts
 *
 * Écrit `curation/s509-a-l-adresse.json` et `.md`. Une proposition par fiche
 * en activité qui a un numéro de rue sans point à l'adresse, si l'IGN rend
 * exactement cette adresse (`positionALAdresse`) **et** si elle est relue
 * aujourd'hui sur une page publique connue de la fiche (`adresseSurLaPage`).
 * Les autres sont listées avec leur raison. Seules les adresses publiques des fiches partent au
 * géocodeur. N'écrit rien dans `data/`.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { lireLot } from '../src/core/curation'
import { distanceKm, kmFr } from '../src/core/distance'
import { adresseDeRue } from '../src/core/fiche'
import { adresseSurLaPage, positionALAdresse } from '../src/core/positions'
import { enActivite } from '../src/core/activite'
import { validerBrasseries } from '../src/core/schema'
import { geocoder } from './geocodeur'
import { lirePage } from './lire-page'
import { fichiersDeLots, lireTexte } from './lots'

const valide = validerBrasseries(JSON.parse(readFileSync('data/breweries.json', 'utf8')))
if (!valide.ok) throw new Error('data/breweries.json invalide')
const aujourdhui = new Date().toISOString().slice(0, 10)

/**
 * Annuaires et guides commerciaux : ni site de la brasserie, ni office, ni
 * registre (DECISIONS #37 ; règle du 21/10). Leurs adresses restent souvent
 * après une fermeture (relecture adverse de S509).
 */
const ANNUAIRES = /privateaser|mesbieres|schlouk|locavor|legaltasaintjulien|brasseries-france/

/**
 * Relecture du 27/12, au registre (SIRENE) et sur les sites : l'adresse est
 * bien écrite sur une page, mais la brasserie n'y est plus, ou c'est douteux.
 */
const ECARTEES: Readonly<Partial<Record<string, string>>> = {
  'Coldie Brewery': 'fermée le 08/12/2022 d’après SIRENE',
  'La Beer Fabrique': 'son site donne le 44 avenue Paul Kruger, à Villeurbanne : déménagement à établir',
  "P'tit Labo (Brasserie de Grenoble)": 'un second établissement de brasserie ouvert le 05/08/2026 au 5 rue Jean Prévost d’après SIRENE : lieu de brassage à établir',
  'Tom & Co': 'fermée le 29/06/2023 d’après SIRENE',
  'Brasserie CCB': 'fermée le 31/10/2023 d’après SIRENE',
  'Brasserie de la Pérouze': 'l’entreprise de brasserie a cessé le 31/12/2024 d’après SIRENE ; la ferme reste',
  'Brasserie Solstice': 'établissement fermé le 15/11/2021 d’après SIRENE ; société passée à Sassenage',
  "Brasserie Kiltin'": 'fermée le 07/10/2025 d’après SIRENE',
}

/** Les pages déjà citées pour une fiche : la sienne, puis celles des lots qui l'ont lue. Pas ce dépôt : il se citerait lui-même. */
const citees = new Map<string, Set<string>>()
const citer = (n: string, ...urls: (string | undefined)[]) => {
  const s = citees.get(n) ?? new Set<string>()
  for (const u of urls) if (u !== undefined && /^https?:/.test(u) && !/data\.geopf\.fr|openstreetmap\.org|github\.(com|io)/.test(u) && !ANNUAIRES.test(u)) s.add(u)
  citees.set(n, s)
}
for (const b of valide.brasseries) citer(b.n, b.src, b.contact?.source, b.contact?.site, ...(b.horaires ?? []).map((h) => h.source))
for (const f of fichiersDeLots()) {
  const l = lireLot(JSON.parse(lireTexte(f)), '9999-12-31')
  if (!l.ok) continue
  for (const p of l.lot.propositions) citer(p.n, ...p.sources)
  for (const a of l.lot.ajouts ?? []) citer(a.fiche.n, ...a.sources)
}
async function pageDeLAdresse(b: { n: string; addr: string; c: string }): Promise<string | undefined> {
  for (const url of citees.get(b.n) ?? []) {
    try {
      const r = await lirePage(url)
      if (r.ok && adresseSurLaPage(r.texte, b)) return url
    } catch {
      // Injoignable : la page suivante.
    }
  }
  return undefined
}

const nonRelues: string[] = []
const propositions = []
const refusees: string[] = []
const ecartees: string[] = []
const placees: { ligne: string; km: number }[] = []
let sansNumero = 0
for (const b of valide.brasseries) {
  if (!enActivite(b) || b.coordPrecision === 'address' || !adresseDeRue(b)) continue
  if (!/\d/.test(b.addr.replace(/\b\d{5}\b.*$/, ''))) {
    sansNumero++
    continue
  }
  const ecart = ECARTEES[b.n]
  if (ecart !== undefined) {
    ecartees.push(`| ${b.n} | ${b.addr} | ${ecart} |`)
    continue
  }
  const { url, reponse } = await geocoder({ q: b.addr.slice(0, 200) })
  const p = positionALAdresse(reponse, b)
  if (!p.ok) {
    refusees.push(`| ${b.n} | ${b.addr} | ${p.raison} |`)
    continue
  }
  const page = await pageDeLAdresse(b)
  if (page === undefined) {
    nonRelues.push(`| ${b.n} | ${b.addr} |`)
    continue
  }
  const km = distanceKm(b, p)
  propositions.push({
    n: b.n,
    changements: { lat: p.lat, lon: p.lon, coordPrecision: 'address' as const },
    verifieLe: aujourdhui,
    sources: [page, url],
    extrait: `« ${b.addr} », l'adresse de la fiche, relue sur la page, rendue au même numéro par le géocodeur de l'IGN : ${String(p.lat)}, ${String(p.lon)}.`,
  })
  placees.push({ ligne: `| ${b.n} | ${b.addr} | ${kmFr(km)} km | <${page}> |`, km })
}

const lot = { lot: 's509-a-l-adresse', propositions }
const lu = lireLot(lot, aujourdhui)
if (!lu.ok) throw new Error(`lot invalide :\n${lu.erreurs.join('\n')}`)
writeFileSync('curation/s509-a-l-adresse.json', `${JSON.stringify(lot, null, 2)}\n`)
writeFileSync(
  'curation/s509-a-l-adresse.md',
  [
    '# S509 — Les fiches placées à leur adresse écrite',
    '',
    `Écrit le ${aujourdhui} par \`npx tsx outils/positions.ts\`. L'adresse ne change pas : seul le point de la carte va du centre de la commune à l'adresse, quand l'IGN rend le même numéro, la même voie, le même code postal, dans la commune de la fiche, et que l'adresse est relue ce jour-là sur une page publique.`,
    '',
    `- ${String(propositions.length)} fiches placées à leur adresse.`,
    `- ${String(nonRelues.length)} fiches que l'IGN place, mais dont l'adresse n'est relue sur aucune page connue : inchangées.`,
    `- ${String(refusees.length)} fiches avec un numéro que l'IGN ne rend pas tel quel : inchangées.`,
    `- ${String(ecartees.length)} fiches écartées à la relecture : fermées ou déménagées.`,
    `- ${String(sansNumero)} fiches sans numéro (rue, lieu-dit) : pas cherchées.`,
    '',
    '## Placées, du plus long déplacement au plus court',
    '',
    '| Fiche | Adresse | Déplacement | Page où l’adresse est relue |',
    '|---|---|---:|---|',
    ...placees.sort((a, b) => b.km - a.km).map((x) => x.ligne),
    '',
    '## Écartées à la relecture : inchangées',
    '',
    '| Fiche | Adresse | Pourquoi |',
    '|---|---|---|',
    ...ecartees,
    '',
    '## Placées par l’IGN, adresse non relue : inchangées',
    '',
    '| Fiche | Adresse |',
    '|---|---|',
    ...nonRelues,
    '',
    '## Non rendues par l’IGN : inchangées',
    '',
    '| Fiche | Adresse | Première réponse de l’IGN |',
    '|---|---|---|',
    ...refusees,
    '',
  ].join('\n'),
)
console.log(`${String(propositions.length)} placées, ${String(nonRelues.length)} non relues, ${String(refusees.length)} refusées, ${String(sansNumero)} sans numéro`)
