import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  ATTRIBUTION,
  COLONNES_DU_CSV,
  exportCsv,
  exportGeoJson,
  exportJson,
  ficheOuverte,
  fichiersDesDonnees,
  LICENCE,
  LICENCE_D_ACCESLIBRE,
  MENTION_ACCES,
  pageDesDonnees,
  VERSION_DU_SCHEMA,
} from '../../src/core/donnees-ouvertes'
import { fichierLlms } from '../../src/core/llms'
import { accesSchema, biereSchema, cuisineSchema, dansLaPeriode, horairesSchema, visiteSchema, type Brasserie } from '../../src/core/schema'

/**
 * S791 (#610) : le format publié, figé. Un test rouge ici veut dire qu'un
 * script de quelqu'un peut se tromper. La règle, écrite aussi sur la page :
 * - une clé ou une colonne **ajoutée** (la colonne à la fin) : l'écrire ici, la version ne bouge pas ;
 * - renommée, retirée, déplacée, ou d'un autre sens : version + 1, et une ligne dans `VERSIONS`.
 */
const VERSION = 2
const COLONNES = [
  'id', 'nom', 'commune', 'departement', 'adresse', 'latitude', 'longitude', 'precision', 'categorie', 'categorie_libelle', 'confiance',
  'note', 'source', 'verifie_le', 'site', 'untappd', 'contact_source', 'contact_verifie_le', 'bieres', 'horaires_connus',
  'acces_entree', 'acces_toilettes', 'acces_source', 'acces_verifie_le', 'cuisine_extrait', 'cuisine_source', 'cuisine_verifie_le',
  'fermee_source', 'fermee_verifie_le', 'page',
  // S415 : à la fin, la version ne bouge pas.
  'visite_possible', 'visite_extrait', 'visite_source', 'visite_verifie_le',
  // S412 : de même.
  'osm', 'wikidata',
]
const ENTETE = ['titre', 'version', 'licence', 'attribution', 'date', 'documentation']
const CLES = [
  'id', 'nom', 'commune', 'departement', 'adresse', 'latitude', 'longitude', 'precision', 'categorie', 'categorie_libelle', 'confiance',
  'note', 'source', 'verifie_le', 'site', 'untappd', 'contact_source', 'contact_verifie_le', 'bieres', 'horaires', 'acces', 'cuisine', 'fermee', 'page', 'visite', 'osm', 'wikidata',
]
const JOURS = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim']
const IMBRIQUEES = {
  bieres: ['type', 'libelle', 'url'],
  horaires: ['nature', ...JOURS, 'periode', 'jusquau', 'remarque', 'source', 'verifie_le'],
  acces: ['entree', 'marches', 'rampe', 'toilettes', 'extrait', 'source', 'verifie_le'],
  cuisine: ['extrait', 'source', 'verifie_le'],
  fermee: ['source', 'verifie_le'],
  visite: ['possible', 'extrait', 'source', 'verifie_le'],
} as const

const FICHES = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Brasserie[]
const triees = (cles: Iterable<string>) => [...cles].sort()
type Lue = Record<string, unknown>
const lues = (JSON.parse(exportJson(FICHES)) as { fiches: Lue[] }).fiches

/** `data/` n'a encore aucune `cuisine` : l'exemple vit dans le test. */
const AVEC_CUISINE = { ...ficheOuverte({ ...FICHES[0], cuisine: { extrait: 'Planches et burgers', source: 'https://exemple.fr/', verifieLe: '2026-12-01' } }) } as Lue
/** De même pour un accès lu sur le site de la brasserie (S805). */
const AVEC_ACCES = { ...ficheOuverte({ ...FICHES[0], acces: { entree: 'plain-pied', extrait: 'De plain-pied, appelez le 06 12 34 56 78', source: 'https://exemple.fr/', verifieLe: '2026-12-30' } }) } as Lue

describe('CA7 : le format figé', () => {
  it('la version, et les colonnes du CSV dans leur ordre', () => {
    expect(VERSION_DU_SCHEMA).toBe(VERSION)
    expect(COLONNES_DU_CSV).toEqual(COLONNES)
    expect(exportCsv([]).replace(/^\uFEFF/, '').trimEnd().split(',')).toEqual(COLONNES)
  })

  it('les clés du JSON et du GeoJSON, sur chaque fiche', () => {
    expect(Object.keys(JSON.parse(exportJson(FICHES)) as object)).toEqual([...ENTETE, 'fiches'])
    for (const f of lues) expect(Object.keys(f)).toEqual(CLES)
    const geo = JSON.parse(exportGeoJson(FICHES)) as { features: { properties: object }[] }
    expect(Object.keys(geo)).toEqual(['type', ...ENTETE, 'features'])
    for (const f of geo.features) expect(Object.keys(f.properties)).toEqual(CLES.filter((c) => c !== 'latitude' && c !== 'longitude'))
  })

  it('les clés imbriquées : toutes celles des données, et rien d’autre', () => {
    for (const [cle, attendues] of Object.entries(IMBRIQUEES)) {
      const vues = new Set([...lues, AVEC_CUISINE, AVEC_ACCES].flatMap((f) => [f[cle] ?? []].flat() as object[]).flatMap((x) => Object.keys(x)))
      expect(triees(vues), cle).toEqual(triees(attendues))
    }
  })

  it('S805 CA8 : l’extrait du site part sans numéro, et rien ne le remplace pour acceslibre', () => {
    expect((AVEC_ACCES['acces'] as Lue)['extrait']).toBe('De plain-pied, appelez le [numéro : voir la fiche]')
    for (const f of lues) if (String((f['acces'] as Lue | null)?.['source']).includes('acceslibre')) expect(f['acces']).not.toHaveProperty('extrait')
  })

  it('un champ nouveau du schéma se voit ici avant d’être publié', () => {
    const publiees = (o: object) => triees(Object.keys(o).map((c) => (c === 'verifieLe' ? 'verifie_le' : c)))
    // `remarqueSimple` est posée au build pour l'application, jamais dans `data/` (S768) : l'export ne la voit pas.
    expect(publiees(horairesSchema.element.shape)).toEqual(triees([...IMBRIQUEES.horaires, 'remarqueSimple']))
    expect(publiees(accesSchema.shape)).toEqual(triees(IMBRIQUEES.acces))
    expect(publiees(cuisineSchema.shape)).toEqual(triees(IMBRIQUEES.cuisine))
    expect(publiees(visiteSchema.shape)).toEqual(triees(IMBRIQUEES.visite))
    expect(publiees(biereSchema.shape)).toEqual(triees(IMBRIQUEES.bieres))
  })
})

describe('CA8 : la page des données', () => {
  const page = pageDesDonnees(FICHES)
  const texte = page.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

  it('nomme chaque clé et chaque colonne', () => {
    for (const mot of [...COLONNES, ...CLES, ...Object.values(IMBRIQUEES).flat()]) expect(texte, mot).toMatch(new RegExp(`(?<![a-z_])${mot}(?![a-z_])`))
  })

  it('écrit la règle de version, et ce que la version courante a changé', () => {
    expect(texte).toContain('Version actuelle : 2')
    expect(texte).toContain('ajoutée à la fin')
    expect(texte).toContain('renommé, retiré, déplacé ou qui change de sens')
    for (const mot of ['acces_', 'cuisine_', 'horaires_connus']) expect(texte.split('Version 2')[1], mot).toContain(mot)
  })

  it('S805 CA8 : un ajout sans changement de version se dit aussi, daté', () => {
    expect(texte.split('Ajouté depuis, sans changer la version')[1]).toMatch(/30 décembre 2026, « extrait » dans « acces ».*Le CSV ne change pas/)
    expect(texte.split('Ajouté depuis, sans changer la version')[1]).toContain('« visite » (JSON et GeoJSON) et ses quatre colonnes « visite_… », à la fin du CSV')
  })

  it('S412 CA7 : « osm » et « wikidata » s’ajoutent, datés, et portent ce que dit la fiche', () => {
    expect(texte.split('Ajouté depuis, sans changer la version')[1]).toMatch(/30 décembre 2026, « osm » et « wikidata ».*deux dernières colonnes/)
    const lien = FICHES.find((b) => b.wikidata !== undefined)
    if (lien?.osm === undefined) throw new Error('aucune fiche avec « wikidata »')
    expect(ficheOuverte(lien)).toMatchObject({ osm: lien.osm, wikidata: lien.wikidata })
    expect(exportCsv([lien]).trimEnd().endsWith(`,${lien.osm},${lien.wikidata ?? ''}`)).toBe(true)
    expect(ficheOuverte({ ...lien, osm: undefined, wikidata: undefined })).toMatchObject({ osm: null, wikidata: null })
  })

  it('dit ce que « horaires_connus » compte, et le fichier s’y tient', () => {
    expect(texte).toContain('« non » quand rien n’est connu, ou seulement des fermetures datées')
    const base = FICHES[0]
    const bloc = { nature: 'accueil' as const, lun: [], mar: [], mer: [], jeu: [], ven: [], sam: [], dim: [], periode: { du: '12-24', au: '01-03' }, source: 'https://exemple.fr/', verifieLe: '2026-12-01' }
    const connus = (horaires: Brasserie['horaires']) => /,(oui|non),/.exec(exportCsv([{ ...base, note: 'x', horaires }]).split('\r\n')[1] ?? '')?.[1]
    expect(connus([bloc])).toBe('non')
    expect(connus([{ ...bloc, sam: [['15:00', '20:00']] }])).toBe('oui')
    expect(connus(undefined)).toBe('non')
  })

  it('dit les bornes d’une période, comme l’application les lit', () => {
    expect(texte).toContain('ces deux jours compris')
    expect(texte).toContain('peut passer le 1er janvier')
    const fetes = { du: '12-24', au: '01-03' }
    expect(['12-23', '12-24', '12-31', '01-03', '01-04'].map((j) => dansLaPeriode(fetes, j))).toEqual([false, true, true, true, false])
  })

  it('lie la licence d’acceslibre, et demande sa mention à qui reprend l’accès, à eux seuls', () => {
    expect(page).toContain(`<a href="${LICENCE_D_ACCESLIBRE.url}"`)
    expect(readFileSync('data/LICENCE.md', 'utf8')).toContain(LICENCE_D_ACCESLIBRE.url)
    expect(page).toContain(`si vous reprenez ces champs, ajoutez « ${MENTION_ACCES} »`)
    expect(readFileSync('data/LICENCE.md', 'utf8')).toContain(`« ${MENTION_ACCES} »`)
    expect(ATTRIBUTION).not.toMatch(/acceslibre/)
    // S805 : ce qui vient du site d'une brasserie n'est pas crédité à acceslibre.
    expect(texte).toContain('dont la source est une page d’acceslibre')
    expect(texte).toContain('Ceux dont la source est le site d’une brasserie n’en viennent pas')
  })

  it('S805 CA8 : le premier accès lu sur un site fait corriger `data/LICENCE.md`, qui crédite tout à acceslibre', () => {
    const duSite = FICHES.filter((b) => b.acces?.extrait !== undefined)
    if (duSite.length > 0) expect(readFileSync('data/LICENCE.md', 'utf8')).toContain('site d’une brasserie')
  })
})

describe('CA9 : le CSV et son compagnon', () => {
  it('version, date, licence, attribution et colonnes, les mêmes que le JSON', () => {
    const compagnon = JSON.parse(fichiersDesDonnees(FICHES).find((f) => f.chemin === 'donnees/fiches-csv.json')?.contenu ?? '{}') as Record<string, unknown>
    const json = JSON.parse(exportJson(FICHES)) as Record<string, unknown>
    for (const cle of ENTETE) expect(compagnon[cle], cle).toEqual(json[cle])
    expect(compagnon).toMatchObject({ version: VERSION, licence: LICENCE, fichier: 'fiches.csv', colonnes: COLONNES })
  })

  it('la page et llms.txt y mènent', () => {
    expect(pageDesDonnees(FICHES)).toContain('href="fiches-csv.json"')
    expect(fichierLlms().contenu).toContain('donnees/fiches-csv.json')
  })
})
