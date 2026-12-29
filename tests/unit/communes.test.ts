import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import {
  abregee,
  communeCommencePar,
  exactDAbord,
  communeDeBrasseries,
  nomExact,
  chercherCommunes,
  communeLaPlusProche,
  departementsProches,
  indexerCommunes,
  type CommuneFrance,
} from '../../src/core/communes'

/** L'ordre du fichier est celui de la population (outils/communes.ts). */
const LISTE: CommuneFrance[] = [
  ['Lyon', '69', 45.768, 4.835],
  ['Saint-Étienne', '42', 45.434, 4.39],
  ['Brignais', '69', 45.674, 4.754],
  ['Lyons-la-Forêt', '27', 49.398, 1.476],
  ['Château', '71', 46.427, 4.602],
  ['Château', '05', 44.63, 6.5],
  ['Saint-Étienne-de-Saint-Geoirs', '38', 45.339, 5.341],
  ["L'Abergement-Clémenciat", '01', 46.156, 4.926],
  ['Villefranche-sur-Saône', '69', 45.989, 4.719],
]
const INDEX = indexerCommunes(LISTE)
const noms = (t: string, max?: number) => chercherCommunes(INDEX, t, max).map((c) => `${c[0]} (${c[1]})`)

describe('chercher une commune de France', () => {
  it('par le début du nom, la plus peuplée d’abord', () => {
    expect(noms('lyo')).toEqual(['Lyon (69)', 'Lyons-la-Forêt (27)'])
  })

  it('sans accents, tirets ni apostrophes, et « st » pour « saint »', () => {
    expect(noms('st etienne')).toEqual(['Saint-Étienne (42)', 'Saint-Étienne-de-Saint-Geoirs (38)'])
    expect(noms('labergement')).toEqual(["L'Abergement-Clémenciat (01)"])
    expect(noms('villefranche sur saone')).toEqual(['Villefranche-sur-Saône (69)'])
  })

  it('les homonymes se départagent par le département ou le code postal', () => {
    expect(noms('chateau')).toEqual(['Château (71)', 'Château (05)'])
    expect(noms('chateau 71')).toEqual(['Château (71)'])
    expect(noms('chateau 05000')).toEqual(['Château (05)'])
  })

  it('un mot au milieu du nom trouve aussi, après les débuts de nom', () => {
    expect(noms('saone')).toEqual(['Villefranche-sur-Saône (69)'])
    expect(noms('geoirs')).toEqual(['Saint-Étienne-de-Saint-Geoirs (38)'])
  })

  it('rien pour un texte vide ou d’une lettre ; au plus « max » réponses', () => {
    expect(noms('')).toEqual([])
    expect(noms('l')).toEqual([])
    expect(noms('ch', 1)).toEqual(['Château (71)'])
  })
})

describe('le vrai fichier des communes', () => {
  const vraies = JSON.parse(readFileSync('public/communes-france.json', 'utf8')) as CommuneFrance[]
  const index = indexerCommunes(vraies)

  it('couvre la France : plus de 34 000 communes, chacune avec un point plausible', () => {
    expect(vraies.length).toBeGreaterThan(34_000)
    for (const [nom, dep, lat, lon] of vraies) {
      expect(nom.length, dep).toBeGreaterThan(0)
      expect(Math.abs(lat), nom).toBeLessThanOrEqual(90)
      expect(Math.abs(lon), nom).toBeLessThanOrEqual(180)
    }
  })

  it('les codes postaux corses (20xxx) désignent 2A ou 2B (revue code S21)', () => {
    expect(chercherCommunes(index, 'ajaccio 20000', 1)[0]?.slice(0, 2)).toEqual(['Ajaccio', '2A'])
    expect(chercherCommunes(index, 'bastia 20200', 1)[0]?.slice(0, 2)).toEqual(['Bastia', '2B'])
  })

  it('« ste » cherche « Sainte », pas « Saint-Étienne » (revue code S21)', () => {
    const premiere = chercherCommunes(index, 'ste', 1)[0]?.[0] ?? ''
    expect(premiere.startsWith('Sainte')).toBe(true)
  })

  it('trouve des communes de partout, loin de Brignais', () => {
    expect(chercherCommunes(index, 'brest', 1)[0]?.[0]).toBe('Brest')
    expect(chercherCommunes(index, 'ajaccio', 1)[0]?.[1]).toBe('2A')
    expect(chercherCommunes(index, 'brignais', 1)[0]?.slice(0, 2)).toEqual(['Brignais', '69'])
  })
})

describe('chercher d’abord près du départ (demande de Cédric du 16/10)', () => {
  const RECTANGLES = {
    '69': [45.45, 4.24, 46.31, 5.16],
    '42': [45.23, 3.69, 46.28, 4.76],
    '59': [50.02, 2.07, 51.09, 4.23],
  } as Record<string, [number, number, number, number]>
  const LYON = { lat: 45.768, lon: 4.835 }

  it('les départements à moins de 100 km du départ, et eux seuls', () => {
    expect(departementsProches(RECTANGLES, LYON, 100).sort()).toEqual(['42', '69'])
    expect(departementsProches(RECTANGLES, { lat: 50.63, lon: 3.06 }, 100)).toEqual(['59'])
  })

  it('près du départ, la plus proche d’abord', () => {
    const proches = indexerCommunes([
      ['Bron', '69', 45.738, 4.913],
      ['Brignais', '69', 45.674, 4.754],
      ['Brindas', '69', 45.72, 4.795],
    ])
    expect(chercherCommunes(proches, 'bri', 8, LYON).map((c) => c[0])).toEqual(['Brindas', 'Brignais'])
  })

  it('la commune la plus proche d’une position, calculée dans le téléphone', () => {
    const tassin = { lat: 45.762, lon: 4.78 }
    expect(communeLaPlusProche(LISTE, tassin)?.[0]).toBe('Lyon')
    expect(communeLaPlusProche([], tassin)).toBeUndefined()
  })
})

describe('S390 (#334) : le nom exact de la commune d’abord', () => {
  const paris: CommuneFrance = ['Paris', '75', 48.86, 2.35]
  const parisHopital: CommuneFrance = ['Paris-l’Hôpital', '71', 46.91, 4.63]
  const saintFlour: CommuneFrance = ['Saint-Flour', '15', 45.03, 3.09]
  const saintFlourEtang: CommuneFrance = ['Saint-Flour-l’Étang', '63', 45.71, 3.51]
  const lAbergement: CommuneFrance = ['L’Abergement-de-Varey', '01', 46.0, 5.4]

  it('reconnaît le nom tapé, sans accents, casse, tirets ni apostrophes', () => {
    expect(nomExact(paris, 'paris')).toBe(true)
    expect(nomExact(paris, 'PARIS ')).toBe(true)
    expect(nomExact(saintFlour, 'saint flour')).toBe(true)
    expect(nomExact(saintFlour, 'St-Flour')).toBe(true)
    expect(nomExact(lAbergement, "l'abergement de varey")).toBe(true)
    expect(nomExact(lAbergement, 'l abergement de varey')).toBe(true)
  })

  it('refuse un nom qui seulement commence pareil', () => {
    expect(nomExact(parisHopital, 'paris')).toBe(false)
    expect(nomExact(saintFlourEtang, 'saint-flour')).toBe(false)
    expect(nomExact(paris, 'pari')).toBe(false)
  })

  it('ne colle pas deux mots en un (code review du 03/12)', () => {
    const laBastide: CommuneFrance = ['La Bastide', '83', 43.73, 6.62]
    const laroche: CommuneFrance = ['Laroche', '89', 47.98, 3.46]
    expect(nomExact(laBastide, 'labastide')).toBe(false)
    expect(nomExact(laroche, 'la roche')).toBe(false)
    expect(nomExact(laBastide, 'la bastide')).toBe(true)
  })

  it('un département tapé doit correspondre', () => {
    expect(nomExact(paris, 'Paris 75')).toBe(true)
    expect(nomExact(paris, 'Paris 71')).toBe(false)
  })

  it('met les noms exacts en tête et garde l’ordre des autres', () => {
    expect(exactDAbord([parisHopital, saintFlour, paris], 'paris')).toEqual([paris, parisHopital, saintFlour])
    expect(exactDAbord([parisHopital, saintFlourEtang], 'paris')).toEqual([parisHopital, saintFlourEtang])
  })
})

describe('S437 (#463) : un texte tapé commence-t-il le nom d’une commune ?', () => {
  const index = indexerCommunes([
    ['Vannes', '56', 47.66, -2.76],
    ['Quimper', '29', 48.0, -4.1],
    ['L\'Abergement-Clémenciat', '01', 46.15, 4.92],
    ['Saint-Étienne', '42', 45.43, 4.39],
  ])

  it('oui pour les premiers mots entiers d’un nom, sans casse ni accent, apostrophe comprise', () => {
    expect(communeCommencePar(index, 'Vannes')).toBe(true)
    expect(communeCommencePar(index, 'vannes ')).toBe(true)
    expect(communeCommencePar(index, 'labergement')).toBe(true)
    expect(communeCommencePar(index, 'saint etienne')).toBe(true)
    expect(communeCommencePar(index, 'Saint')).toBe(true)
  })

  it('non pour un début de mot, un mot du milieu, un texte inconnu, ou moins de trois lettres', () => {
    // « lager » proposait un départ par Lagery (revue adverse S437).
    expect(communeCommencePar(index, 'vann')).toBe(false)
    expect(communeCommencePar(index, 'etienne')).toBe(false)
    expect(communeCommencePar(index, 'zzzzqq')).toBe(false)
    expect(communeCommencePar(index, 'va')).toBe(false)
    expect(communeCommencePar(index, '')).toBe(false)
  })

  it('un numéro de département ou un code postal restreint', () => {
    expect(communeCommencePar(index, 'Vannes 56')).toBe(true)
    expect(communeCommencePar(index, '56000 Vannes')).toBe(true)
    expect(communeCommencePar(index, 'Vannes 29')).toBe(false)
  })
})

describe('abregee (S727, #478) : un nom composé qu’on abrège', () => {
  const index = indexerCommunes([
    ['Aix-en-Provence', '13', 43.5, 5.4],
    ['Lyon', '69', 45.7, 4.8],
    ['Aix', '19', 45.6, 2.4],
    ['Lyons-la-Forêt', '27', 49.4, 1.5],
    ['Vienne', '38', 45.5, 4.9],
    ['Vienne-en-Val', '45', 47.8, 2.1],
    ['Mont-de-Marsan', '40', 43.9, -0.5],
    ['Mont', '64', 43.4, -0.6],
  ])
  it('la commune plus peuplée que l’homonyme exact', () => {
    expect(abregee(index, 'aix')?.[0]).toBe('Aix-en-Provence')
  })
  it('rien quand l’exacte est la plus peuplée, qu’un département la désigne, ou pour un début vague', () => {
    for (const texte of ['lyon', 'vienne', 'aix 19', 'mont', 'ai', '']) expect(abregee(index, texte), texte).toBeUndefined()
  })
})

describe('communeDeBrasseries (S772, #586) : la règle de nomExact, sur les fiches', () => {
  const fiches = [
    { c: 'Saint-Étienne', d: '42' },
    { c: 'Quimperlé', d: '29' },
    { c: "L'Abergement-de-Varey", d: '01' },
  ]

  it('« st », le département et l’apostrophe comptent comme pour une commune', () => {
    for (const texte of ['saint etienne', 'st etienne', 'St-Étienne 42', '42000 saint-etienne', "l'abergement de varey"]) {
      expect(communeDeBrasseries(fiches, texte), texte).toBe(true)
    }
    for (const texte of ['st etienne 69', 'etienne', 'saint', '42', '']) expect(communeDeBrasseries(fiches, texte), texte).toBe(false)
  })

  it('avec `debut`, le début du nom suffit ; un département seul ne nomme rien', () => {
    expect(communeDeBrasseries(fiches, 'quimper', true)).toBe(true)
    expect(communeDeBrasseries(fiches, 'quimper')).toBe(false)
    expect(communeDeBrasseries(fiches, 'st etie', true)).toBe(true)
    expect(communeDeBrasseries(fiches, '29', true)).toBe(false)
  })
})
