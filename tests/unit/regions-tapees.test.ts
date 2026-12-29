import departements from '@etalab/decoupage-administratif/data/departements.json'
import { describe, expect, it } from 'vitest'
import { ORDRE_CATEGORIES } from '../../src/core/categories'
import type { Filtres } from '../../src/core/recherche'
import { regionAProposer } from '../../src/core/region-a-proposer'
import { regionConnue } from '../../src/core/regions'
import { AVANT_2016, codesDeRegion } from '../../src/core/regions-tapees'
import type { Brasserie } from '../../src/core/schema'
import { regionTapee } from '../../src/core/tournures'

const BRETAGNE = ['22', '29', '35', '56']

describe('les régions tapées (S773, #578)', () => {
  it.each([
    ['Bretagne', BRETAGNE],
    ['bretagne ', BRETAGNE],
    ['en Bretagne', BRETAGNE],
    ['la Bretagne', BRETAGNE],
    ['région Bretagne', BRETAGNE],
    ['brasseries en Bretagne', BRETAGNE],
    ['bières de Bretagne', BRETAGNE],
    ['in Brittany', BRETAGNE],
    ['Corse', ['2A', '2B']],
    ['en région PACA', ['04', '05', '06', '13', '83', '84']],
    ["Provence-Alpes-Côte d'Azur", ['04', '05', '06', '13', '83', '84']],
    ['provence alpes cote d’azur', ['04', '05', '06', '13', '83', '84']],
    ['dans les Hauts-de-France', ['02', '59', '60', '62', '80']],
    ['Pays de la Loire', ['44', '49', '53', '72', '85']],
    ['Île-de-France', ['75', '77', '78', '91', '92', '93', '94', '95']],
    ['Alsace', ['67', '68']],
    ['en Alsace', ['67', '68']],
    ["l'Alsace", ['67', '68']],
  ])('« %s »', (texte, codes) => {
    expect(regionTapee(texte)).toEqual(codes)
  })

  // Un département d'outre-mer qui est aussi sa région reste un département (S764) ; « Provence » n'est pas une région.
  it.each(['', 'Bretagn', 'Bretagne-d’Armagnac', 'Lyon', 'Provence', 'France', 'Martinique', 'La Réunion', 'Ardèche', '29', 'à Bretagne', 'constructor'])('« %s » n’en est pas une', (texte) => {
    expect(regionTapee(texte)).toBeUndefined()
  })

  it('mêmes départements que la région écrite sur les pages (§4ter)', () => {
    for (const { code } of departements) {
      const region = regionConnue(code) ?? ''
      const duNom = departements.filter((d) => regionConnue(d.code) === region).map((d) => d.code)
      if (duNom.length > 1) expect(codesDeRegion(region), region).toEqual(duNom)
    }
  })

  it('celles d’avant 2016 redonnent, réunies, les régions d’aujourd’hui, sans trou ni double', () => {
    const codes = Object.values(AVANT_2016).flatMap((c) => c.split(' '))
    expect(new Set(codes).size).toBe(codes.length)
    const fusionnees = new Set(codes.map((c) => regionConnue(c)))
    const attendus = departements.filter((d) => fusionnees.has(regionConnue(d.code))).map((d) => d.code)
    expect([...codes].sort()).toEqual(attendus.sort())
    // Chacune tient dans une seule région d'aujourd'hui.
    for (const [nom, c] of Object.entries(AVANT_2016)) expect(new Set(c.split(' ').map((d) => regionConnue(d))).size, nom).toBe(1)
  })
})

describe('les départements d’une région, avec ou sans style (S773, CA5)', () => {
  const fiche = (n: string, d: string, biere?: 'ipa' | 'blonde' | 'stout'): Brasserie =>
    ({ n, c: 'X', d, lat: 48, lon: -3, cat: 1, beers: biere === undefined ? [] : [{ type: biere }] }) as unknown as Brasserie
  const LISTE = [fiche('A', '29', 'ipa'), fiche('B', '56', 'blonde'), fiche('C', '35'), fiche('D', '69', 'stout')]
  const filtres: Filtres = { categories: ORDRE_CATEGORIES }

  it('« Bretagne » : ceux qui ont des brasseries', () => {
    expect(regionAProposer('Bretagne', LISTE, filtres)).toEqual({ codes: ['29', '35', '56'], styleTape: false })
  })

  it('« ipa en Bretagne » : ceux où le geste en montre une', () => {
    for (const texte of ['ipa en Bretagne', 'Bretagne ipa', 'une ipa de Bretagne', 'ipa in Brittany'])
      expect(regionAProposer(texte, LISTE, filtres), texte).toEqual({ codes: ['29'], styleTape: true, style: 'ipa' })
  })

  it('le style absent de la région n’est pas annoncé ; les filtres comptent', () => {
    expect(regionAProposer('stout en Bretagne', LISTE, filtres)).toEqual({ codes: ['29', '35', '56'], styleTape: true })
    expect(regionAProposer('ipa en Bretagne', LISTE, { categories: [0] })).toEqual({ codes: ['29', '35', '56'], styleTape: true })
  })

  it('rien pour une ville, un style seul, ou une région sans brasserie', () => {
    for (const texte of ['ipa Lyon', 'ipa', 'Lyon', 'ipa en Corse', 'Corse', 'ipa Provence']) expect(regionAProposer(texte, LISTE, filtres), texte).toBeUndefined()
  })
})
