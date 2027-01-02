import { estUnAccueil, typeADire } from '../../src/core/bieres'
import { ORDRE_CATEGORIES } from '../../src/core/categories'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { compterTypes, lienDeBiere, TYPES_BIERE } from '../../src/core/bieres'
import { typesCherches } from '../../src/core/styles-de-biere'
import { BRIGNAIS } from '../../src/core/distance'
import { rechercher } from '../../src/core/recherche'
import { typeChercheSchema, type Brasserie } from '../../src/core/schema'
import { LIGNES_REELLES } from './lignes-reelles'

const base = LIGNES_REELLES[0] as unknown as Brasserie
const avecBieres = (n: string, beers: Brasserie['beers'], directoryUrl?: string): Brasserie => ({
  ...base,
  n,
  beers,
  ...(directoryUrl === undefined ? {} : { directoryUrl }),
})

describe('lienDeBiere', () => {
  it('préfère la page de la bière', () => {
    const b = avecBieres('A', [], 'https://annuaire.example/a')
    expect(lienDeBiere({ type: 'ipa', url: 'https://a.example/ipa' }, b)).toEqual({
      url: 'https://a.example/ipa',
      nature: 'produit',
    })
  })

  it('se rabat sur la fiche d’annuaire de la brasserie', () => {
    const b = avecBieres('A', [], 'https://annuaire.example/a')
    expect(lienDeBiere({ type: 'ipa' }, b)).toEqual({
      url: 'https://annuaire.example/a',
      nature: 'annuaire',
    })
  })

  it('sinon, rien : « pas de page à lier », jamais une page d’accueil inventée', () => {
    expect(lienDeBiere({ type: 'ipa' }, avecBieres('A', []))).toBeNull()
  })

  // S295, Karim : 89 bières partageaient l'adresse de toutes les autres bières
  // de leur brasserie ; ce lien n'est pas « la page de la bière ».
  it('une adresse que plusieurs bières de la fiche partagent est la page des bières de la brasserie', () => {
    const commune = 'https://a.example/nos-bieres'
    const b = { ...avecBieres('A', []), beers: [{ type: 'ipa', url: commune }, { type: 'blonde', url: commune }, { type: 'stout', url: 'https://a.example/stout' }] } as Brasserie
    expect(lienDeBiere({ type: 'ipa', url: commune }, b)).toEqual({ url: commune, nature: 'catalogue' })
    expect(lienDeBiere({ type: 'stout', url: 'https://a.example/stout' }, b)).toEqual({ url: 'https://a.example/stout', nature: 'produit' })
  })

  it('S788 (#607) : la page d’accueil du site n’est jamais la page de la bière, même pour une seule', () => {
    const accueil = 'https://a.example/'
    const b = { ...avecBieres('A', []), beers: [{ type: 'ambree', url: accueil }, { type: 'stout', url: 'https://a.example/stout' }] } as Brasserie
    expect(lienDeBiere({ type: 'ambree', url: accueil }, b)).toEqual({ url: accueil, nature: 'catalogue' })
    const fiches = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Brasserie[]
    const fautives = fiches.flatMap((f) => f.beers.map((x) => lienDeBiere(x, f))).filter((l) => l?.nature === 'produit' && estUnAccueil(l.url))
    expect(fautives).toEqual([])
  })
})

describe('les types', () => {
  it('la liste affichée et le schéma disent les mêmes types, dans le même ordre (§4ter)', () => {
    expect(TYPES_BIERE.map((t) => t.type)).toEqual(typeChercheSchema.options)
  })

  it('chaque type du schéma a un libellé et une explication en mots simples', () => {
    for (const t of TYPES_BIERE) {
      expect(t.libelle.length).toBeGreaterThan(0)
      expect(t.explication.length).toBeGreaterThan(0)
    }
  })

  it('compte les brasseries par type, une brasserie une fois par type', () => {
    const lot = [
      avecBieres('A', [{ type: 'ipa' }, { type: 'ipa', libelle: 'NEIPA' }]),
      avecBieres('B', [{ type: 'ipa' }, { type: 'blonde' }]),
      avecBieres('C', []),
    ]
    const n = compterTypes(lot)
    expect(n.get('ipa')).toBe(2)
    expect(n.get('blonde')).toBe(1)
    expect(n.get('stout')).toBe(0)
  })
})

describe('rechercher par type', () => {
  const lot = [
    avecBieres('A', [{ type: 'ipa' }]),
    avecBieres('B', [{ type: 'blonde' }]),
    avecBieres('C', []),
  ]
  const base2 = { origine: BRIGNAIS, rayonKm: 100, texte: '', categories: ORDRE_CATEGORIES }

  it('sans type choisi, tout passe', () => {
    expect(rechercher(lot, base2)).toHaveLength(3)
  })

  it('un type choisi ne garde que les brasseries qui le proposent', () => {
    expect(rechercher(lot, { ...base2, type: 'ipa' }).map((r) => r.brasserie.n)).toEqual(['A'])
  })
})

describe('S609 (#50) : le style que le libellé d’une bière « autre » nomme', () => {
  const de = (libelle: string) => typesCherches({ type: 'autre', libelle }).join()
  it.each([
    ['Triple', 'triple'],
    ['La Belgian Tripel', 'triple'],
    ['Libertane Ambrune Triple', 'triple'],
    ['Tête d’or (American Pale Ale)', 'pale-ale'],
    ['Blonde (Pale Ale)', 'pale-ale'],
    ['ECUME APA', 'pale-ale'],
    ['Pin Pon (Farmhouse Ale - Saison)', 'saison'],
    ['Saison Saint Médard Ambrée (Farmhouse Ale, Saison)', 'saison'],
    // « Briarde » finit par « de » : ce n'est pas « de saison » (S788, #607).
    ['La Briarde saison', 'saison'],
    ['India Pale Ale', 'ipa'],
    ['Indian Pale Ale', 'ipa'],
    ['Triple IPA', 'ipa'],
    ['Triple NEIPA', 'ipa'],
    ['ZEF Black I.P.A.', 'ipa'],
    ['Triple Chocolate Stout', 'stout'],
    ['Blonde de saison', 'blonde'],
    ['Free-Son (Bière Blonde Triple de fermentation haute)', 'triple'],
    ['English Porter', 'brune'],
    ['Guibs Noire – Porter', 'brune'],
    ['Ebrel (bière rousse)', 'ambree'],
    ['La Vermillonne (Red Ale)', 'ambree'],
    ['Weissbier', 'blanche'],
    ['Rose Berliner Weisse', 'sour'],
  ])('« %s » → %s', (libelle, type) => {
    expect(de(libelle)).toBe(type)
  })

  it.each(['Triple fermentation', 'Bière de saison', 'Bière du Triple Salto', 'Duchesse Anne Triple Hops', 'Triple Épices (bière épicée)', 'Harvest (Blonde-ambrée au seigle)', 'Where is Bryan?', 'Triplette'])(
    '« %s » reste « autre »',
    (libelle) => {
      expect(de(libelle)).toBe('autre')
    },
  )

  // S793 (#608) : le type de la source, et le style du filtre que le libellé nomme.
  it.each([
    ['blonde', 'Lancelot Triple', ['blonde', 'triple']],
    ['brune', 'Crat’R Triple Brune', ['brune', 'triple']],
    ['blonde', 'La Pale Ale', ['blonde', 'pale-ale']],
    ['ambree', 'Saison', ['ambree', 'saison']],
    ['blonde', 'Meduz Triple Grain', ['blonde']],
    ['blonde', 'La belle saison', ['blonde']],
    ['ambree', 'La Saison des Amours', ['ambree']],
    ['ipa', 'Triple IPA', ['ipa']],
    // Une couleur nommée n'ajoute rien : seuls les trois styles du filtre.
    ['lager', 'Atlantic Blonde', ['lager']],
  ] as const)('« %s », « %s » → %j', (type, libelle, types) => {
    expect(typesCherches({ type, libelle })).toEqual(types)
  })

  it('sans libellé, le type de la source seul', () => {
    expect(typesCherches({ type: 'blonde' })).toEqual(['blonde'])
  })

  it('une blonde nommée « Triple » : comptée et trouvée sous les deux, une fois chacun', () => {
    const b = avecBieres('A', [{ type: 'blonde', libelle: 'La Triple' }, { type: 'blonde', libelle: 'Triple' }])
    const criteres = { origine: BRIGNAIS, rayonKm: 100, texte: '', categories: ORDRE_CATEGORIES }
    for (const type of ['blonde', 'triple'] as const) {
      expect(compterTypes([b]).get(type)).toBe(1)
      expect(rechercher([b], { ...criteres, type })).toHaveLength(1)
    }
    expect(rechercher([b], { ...criteres, type: 'saison' })).toHaveLength(0)
  })

  it('le compte du filtre et la recherche lisent la même règle', () => {
    const b = avecBieres('A', [{ type: 'autre', libelle: 'La Triple' }])
    expect(compterTypes([b]).get('triple')).toBe(1)
    expect(compterTypes([b]).get('autre')).toBe(0)
  })
})

describe('S572 : le style, dit une fois', () => {
  it('chaque type : tu quand le nom le dit, dit sinon', () => {
    const cas = [
      ['blonde', 'Ma Blonde'], ['lager', 'Hoppy Pils'], ['blanche', 'BLANCHE bio'], ['ipa', 'FADA DIPA'], ['ambree', 'L’Ambrée'],
      ['brune', 'La brune'], ['stout', 'Dry Stout'], ['sour', 'Sour cerise'], ['sans-alcool', 'Blonde sans alcool'],
    ] as const
    for (const [type, libelle] of cas) {
      expect(typeADire({ type, libelle }), libelle).toBe(false)
      expect(typeADire({ type, libelle: 'La Dorée' }), type).toBe(true)
      expect(typeADire({ type }), type).toBe(true)
    }
    expect(typeADire({ type: 'autre', libelle: 'Triple' })).toBe(false)
    expect(typeADire({ type: 'ipa', libelle: 'Municipa' })).toBe(true)
  })

  it('une page d’accueil, et ce qui n’en est pas une', () => {
    for (const u of ['https://a.fr', 'https://a.fr/', 'https://a.fr/index.html', 'https://a.fr/index.php']) expect(estUnAccueil(u), u).toBe(true)
    for (const u of ['https://a.fr/bieres', 'https://a.fr/?p=12', 'https://a.fr/bieres/index.html']) expect(estUnAccueil(u), u).toBe(false)
  })
})
