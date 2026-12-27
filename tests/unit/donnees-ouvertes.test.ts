import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CATEGORIES } from '../../src/core/categories'
import {
  ATTRIBUTION,
  DOSSIER_DES_DONNEES,
  LICENCE,
  celluleCsv,
  dateDesDonnees,
  exportCsv,
  exportGeoJson,
  exportJson,
  ficheOuverte,
  fichiersDesDonnees,
  pageDesDonnees,
  sansNumero,
  VERSION_DU_SCHEMA,
} from '../../src/core/donnees-ouvertes'
import { MOTIF_DU_NUMERO } from '../../src/core/fiche'
import { precisionSchema, type Brasserie } from '../../src/core/schema'
import { DOSSIER, pagesDepartements } from '../../build/pages-departements'
import { DOSSIER_DES_BRASSERIES } from '../../src/core/pages'

const FICHES = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Brasserie[]
const base = FICHES.find((b) => b.n === 'Ninkasi Brignais') as Brasserie

/** Relit un CSV (RFC 4180) : la preuve qu'un tableur le relira. */
function lireCsv(texte: string): string[][] {
  const lignes: string[][] = []
  let ligne: string[] = []
  let cellule = ''
  let entre = false
  for (let i = texte.charCodeAt(0) === 0xfeff ? 1 : 0; i < texte.length; i++) {
    const c = texte[i]
    if (entre) {
      if (c === '"' && texte[i + 1] === '"') { cellule += '"'; i++ }
      else if (c === '"') entre = false
      else cellule += c
    } else if (c === '"') entre = true
    else if (c === ',') { ligne.push(cellule); cellule = '' }
    else if (c === '\r' && texte[i + 1] === '\n') { ligne.push(cellule); lignes.push(ligne); ligne = []; cellule = ''; i++ }
    else cellule += c
  }
  return lignes
}

describe('S408 (#377) : les données ouvertes', () => {
  const json = exportJson(FICHES)
  const csv = exportCsv(FICHES)
  const geo = exportGeoJson(FICHES)

  it('CA1 : trois fichiers et une page, chacun avec autant de fiches que data/', () => {
    const chemins = fichiersDesDonnees(FICHES).map((f) => f.chemin)
    expect(chemins).toEqual([`${DOSSIER_DES_DONNEES}/fiches.json`, `${DOSSIER_DES_DONNEES}/fiches.csv`, `${DOSSIER_DES_DONNEES}/fiches.geojson`, `${DOSSIER_DES_DONNEES}/index.html`])
    expect((JSON.parse(json) as { fiches: unknown[] }).fiches).toHaveLength(FICHES.length)
    expect(lireCsv(csv)).toHaveLength(FICHES.length + 1)
    expect((JSON.parse(geo) as { features: unknown[] }).features).toHaveLength(FICHES.length)
  })

  it('CA2 : aucun numéro de téléphone, ni au contact ni dans une note', () => {
    // La garde regarde bien quelque chose : les données en portent.
    expect(FICHES.some((b) => b.contact?.tel !== undefined)).toBe(true)
    expect(FICHES.some((b) => new RegExp(MOTIF_DU_NUMERO.source).test(b.note))).toBe(true)
    for (const [nom, texte] of [['json', json], ['csv', csv], ['geojson', geo]] as const) {
      expect(texte.match(new RegExp(MOTIF_DU_NUMERO.source, 'g')) ?? [], nom).toEqual([])
      expect(texte, nom).not.toMatch(/"tel"|\btel:/)
    }
    expect(sansNumero('Appeler le 06.70.07.73.61 avant.')).toBe('Appeler le [numéro : voir la fiche] avant.')
    expect(sansNumero('Créée en 2019, 69530 Brignais.')).toBe('Créée en 2019, 69530 Brignais.')
  })

  it('CA3 : chaque fiche porte sa source et sa date, ou les dit absentes ; licence et attribution', () => {
    const lu = JSON.parse(json) as { licence: unknown; attribution: string; date: string; fiches: Record<string, unknown>[] }
    expect(lu.licence).toEqual(LICENCE)
    expect(lu.attribution).toBe(ATTRIBUTION)
    // La citation de data/LICENCE.md, puis OpenStreetMap (décision du 04/12) : rien d'autre à recopier.
    expect(readFileSync('data/LICENCE.md', 'utf8')).toContain('citer « Mousse de Poche (https://opaland.github.io/Brewery-map/) »')
    expect(ATTRIBUTION).toBe('Mousse de Poche (https://opaland.github.io/Brewery-map/) ; © contributeurs OpenStreetMap')
    expect(lu.date).toBe(dateDesDonnees(FICHES))
    for (const f of lu.fiches) {
      expect(f).toHaveProperty('source')
      expect(f).toHaveProperty('verifie_le')
    }
    const sans = FICHES.find((b) => b.src === '') as Brasserie
    expect(ficheOuverte(sans).source).toBeNull()
    expect(ficheOuverte(base).source).toBe(base.src)
    expect(ficheOuverte(base).categorie_libelle).toBe(CATEGORIES[base.cat])
    expect(ficheOuverte(base).page).toBe('https://opaland.github.io/Brewery-map/brasseries/69-brignais-ninkasi-brignais/')
    // S492 : l'`id` figé, dans les trois fichiers.
    expect(ficheOuverte(base).id).toBe('69-brignais-ninkasi-brignais')
    expect(new Set((JSON.parse(json) as { fiches: { id: string }[] }).fiches.map((f) => f.id)).size).toBe(FICHES.length)
    expect(lireCsv(csv)[0][0]).toBe('id')
    const g = JSON.parse(geo) as { licence: unknown; attribution: string }
    expect(g.licence).toEqual(LICENCE)
    expect(g.attribution).toBe(ATTRIBUTION)
    const page = fichiersDesDonnees(FICHES).at(-1)?.contenu ?? ''
    expect(page).toContain('Open Database License')
    expect(page).toContain('contributeurs OpenStreetMap')
    for (const f of ['fiches.json', 'fiches.csv', 'fiches.geojson']) expect(page).toContain(`href="${f}"`)
  })

  it('CA3 : rien d’embelli — une fermée dit sa fermeture, un « À confirmer » reste à 0', () => {
    const fermee = FICHES.find((b) => b.fermee !== undefined)
    expect(fermee?.fermee).toBeDefined()
    if (fermee?.fermee === undefined) return
    expect(ficheOuverte(fermee).fermee).toEqual({ source: fermee.fermee.source, verifie_le: fermee.fermee.verifieLe })
    expect(ficheOuverte(base).fermee).toBeNull()
    const aConfirmer = FICHES.find((b) => b.cat === 0) as Brasserie
    expect(ficheOuverte(aConfirmer).categorie).toBe(0)
    expect(ficheOuverte(aConfirmer).confiance).toBeNull()
  })

  it('CA4 : le CSV se relit, guillemets, virgules et retours à la ligne compris', () => {
    const piege = { ...base, n: 'La "Mousse", dite', note: 'Ligne une\nligne deux, « ok »' }
    const lignes = lireCsv(exportCsv([piege]))
    const entete = lignes[0] ?? []
    const ligne = lignes[1] ?? []
    expect(entete.slice(0, 2)).toEqual(['id', 'nom'])
    expect(ligne[1]).toBe('La "Mousse", dite')
    expect(ligne[entete.indexOf('note')]).toBe('Ligne une\nligne deux, « ok »')
    expect(new Set(lireCsv(csv).map((l) => l.length)).size).toBe(1)
    expect(csv.charCodeAt(0)).toBe(0xfeff)
  })

  it('CA4 : une cellule qui commencerait une formule est neutralisée', () => {
    for (const debut of ['=', '+', '-', '@', '\t', '\r']) expect(celluleCsv(`${debut}SOMME(A1)`).replace(/^"/, '').startsWith("'")).toBe(true)
    expect(celluleCsv('Brasserie')).toBe('Brasserie')
    // Une longitude négative reste un nombre.
    expect(celluleCsv(-1.5)).toBe('-1.5')
  })

  it('CA5 : le GeoJSON est en longitude, latitude, et dit la précision du point', () => {
    const g = JSON.parse(exportGeoJson([base])) as { type: string; features: { type: string; geometry: { type: string; coordinates: number[] }; properties: Record<string, unknown> }[] }
    expect(g.type).toBe('FeatureCollection')
    expect(g.features[0]?.geometry).toEqual({ type: 'Point', coordinates: [base.lon, base.lat] })
    expect(g.features[0]?.properties.precision).toBe(base.coordPrecision)
    expect(g.features[0]?.properties).not.toHaveProperty('latitude')
  })

  it('la date est celle de la lecture la plus récente, pas celle du build', () => {
    const nue = { ...base, contact: undefined, horaires: undefined }
    expect(dateDesDonnees([{ ...nue, verifieLe: '2026-01-02' }, { ...nue, verifieLe: '2026-03-04' }])).toBe('2026-03-04')
    // Une lecture d'horaires plus récente que la fiche compte aussi.
    expect(dateDesDonnees([base])).toBe([base.verifieLe, base.contact?.verifieLe, ...(base.horaires ?? []).map((h) => h.verifieLe)].filter((d) => d !== undefined).sort().at(-1))
    expect(exportJson(FICHES)).toBe(json)
  })

  it('CA7 : la page des données est au plan du site', () => {
    const plan = pagesDepartements(FICHES).find((p) => p.chemin === 'sitemap.xml')?.contenu ?? ''
    expect(plan).toContain(`<loc>https://opaland.github.io/Brewery-map/${DOSSIER_DES_DONNEES}/</loc>`)
  })

  it('revue adverse : chaque champ vient de data/, sans rien ajouter (toutes les fiches)', () => {
    for (const b of FICHES) {
      const f = ficheOuverte(b)
      expect([f.nom, f.commune, f.departement, f.adresse, f.latitude, f.longitude, f.precision, f.categorie]).toEqual([b.n, b.c, b.d, b.addr, b.lat, b.lon, b.coordPrecision, b.cat])
      expect(f.verifie_le, b.n).toBe(b.verifieLe ?? null)
      expect(f.site, b.n).toBe(b.contact?.site ?? null)
      expect(f.untappd, b.n).toBe(b.contact?.untappd ?? null)
      // La source des liens suit les liens (222 fiches ont un contact lu ailleurs que la fiche).
      expect([f.contact_source, f.contact_verifie_le], b.n).toEqual(f.site === null && f.untappd === null ? [null, null] : [b.contact?.source, b.contact?.verifieLe])
      expect(f.bieres.map((x) => x.type)).toEqual(b.beers.map((x) => x.type))
      expect(f.horaires?.length ?? 0).toBe(b.horaires?.length ?? 0)
    }
  })

  it('revue adverse : un numéro est retiré d’une remarque d’horaires et d’un libellé de bière aussi', () => {
    const b: Brasserie = {
      ...base,
      beers: [{ type: 'blonde', libelle: 'La 06 70 07 73 61' }],
      horaires: (base.horaires ?? []).map((h) => ({ ...h, remarque: 'Sur rendez-vous au 04.72.50.88.53' })),
    }
    const texte = JSON.stringify(ficheOuverte(b))
    expect(b.horaires?.length).toBeGreaterThan(0)
    expect(texte).not.toMatch(/73 61|88\.53/)
    expect(texte.match(/\[numéro : voir la fiche\]/g)).toHaveLength(1 + (b.horaires?.length ?? 0))
  })

  it('revue adverse : les écritures que les liens « Appeler » ne lisent pas sont retirées aussi', () => {
    for (const n of ['06-70-07-73-61', '+33 6 70 07 73 61', '+33670077361', '0033 6 70 07 73 61', '06\u00a070\u00a007\u00a073\u00a061', '06\u202f70\u202f07\u202f73\u202f61', '06/70/07/73/61', '+33 (0)6 70 07 73 61']) {
      expect(sansNumero(`Joindre le ${n} le matin.`), n).toBe('Joindre le [numéro : voir la fiche] le matin.')
    }
    // Ni une date, ni un code postal, ni un SIRET (S425, B3).
    for (const sur of ['Relevé du 05.12.2026 14h.', '69530 Brignais', 'SIRET 81234567800012', 'de 10:00 à 00:30', 'le 05-12-2026 à 14-16 h']) expect(sansNumero(sur), sur).toBe(sur)
  })

  it('revue adverse : dans les données, aucun texte libre ne garde dix chiffres qui feraient un numéro, quelle que soit l’écriture', () => {
    // Un détecteur indépendant de `sansNumero`, plus large : séparateurs mêlés compris.
    // Une date (« 05.12.2026 », « 03-31/10/2026 ») n'est pas un numéro.
    const large = /(?:\+33|0033|(?<!\d)0)(?:[\s\u00a0\u202f.\-/()]*\d){9}(?!\d)/g
    const restes = FICHES.map(ficheOuverte).flatMap((f) =>
      [f.note, ...f.bieres.map((x) => x.libelle ?? ''), ...(f.horaires ?? []).map((h) => (h as { remarque?: string }).remarque ?? '')]
        .flatMap((t) => (t.match(large) ?? []).filter((m) => !/^\d{2}[./-]\d{2}[./-]\d{4}/.test(m) && !/\d{2}[./-]\d{4}$/.test(m)))
        .map((m) => `${f.nom} : ${m}`),
    )
    expect(restes).toEqual([])
  })

  it('revue adverse : la page ne promet pas une source par fiche, et décrit ce qu’elle publie', () => {
    const page = pageDesDonnees(FICHES)
    expect(FICHES.some((b) => b.src === '')).toBe(true)
    expect(`${page} ${ATTRIBUTION}`).not.toMatch(/[Cc]haque fiche cite sa source|la source de chaque fiche|géocodées par l’IGN/)
    expect(page).toContain('Database Contents License')
    for (const mot of ['heures-non-precisees', 'accueil', 'vente', 'UTF-8', 'contact_source', 'version']) expect(page, mot).toContain(mot)
    expect((JSON.parse(exportJson(FICHES)) as { version: number }).version).toBe(VERSION_DU_SCHEMA)
  })

  it('§4ter : le service worker ne sert pas l’application à la place des pages statiques, données comprises', () => {
    const sw = readFileSync('public/sw.js', 'utf8')
    const motif = /estApplication = !\/\^\(([^)]+)\)\\\/\//.exec(sw)?.[1]
    expect(motif?.split('|')).toContain(DOSSIER_DES_DONNEES)
    // La liste entière : `tests/unit/couverture.test.ts`.
    expect(motif?.split('|')).toEqual(expect.arrayContaining([DOSSIER, DOSSIER_DES_BRASSERIES]))
  })
})

it('la page des données explique chaque valeur de « precision » (S557 : « osm » y manquait)', () => {
  const page = pageDesDonnees(FICHES)
  for (const p of precisionSchema.options) expect(page).toContain(`« ${p} »,`)
})
