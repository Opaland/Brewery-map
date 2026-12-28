import { describe, expect, it } from 'vitest'
import { TYPES_BIERE } from '../../src/core/bieres'
import { typeTape } from '../../src/core/styles-de-biere'
import { EN } from '../../src/textes/en'

/** S721 (#549) : un style tapé seul mène au filtre par type. */
describe('typeTape', () => {
  it('lit le style tapé seul, avec ou sans « bière » et article', () => {
    expect(typeTape('IPA')).toBe('ipa')
    expect(typeTape('des stouts')).toBe('stout')
    expect(typeTape('bière blanche')).toBe('blanche')
    expect(typeTape(' Ambrées ')).toBe('ambree')
    expect(typeTape('pale ale')).toBe('pale-ale')
    expect(typeTape('triple')).toBe('triple')
  })
  it('ne devine pas dans un nom ni une phrase', () => {
    for (const texte of ['ipanema', 'la blonde du coin', 'saison 2', 'porter', 'ninkasi ipa', 'bière', '']) expect(typeTape(texte), texte).toBeUndefined()
  })

  it('S763 : « sans alcool », dans les deux langues', () => {
    for (const texte of ['sans alcool', 'Bière sans alcool', 'des bières sans alcool', 'alcohol-free', 'alcohol free beer', 'non-alcoholic beers']) {
      expect(typeTape(texte), texte).toBe('sans-alcool')
    }
  })
  it('S763 : l’article, « beer » et « ale » anglais autour du style', () => {
    expect(typeTape('an IPA')).toBe('ipa')
    expect(typeTape('wheat beer')).toBe('blanche')
    expect(typeTape('a blonde ale')).toBe('blonde')
    expect(typeTape('amber ales')).toBe('ambree')
    expect(typeTape('brown')).toBe('brune')
    expect(typeTape('sour beers')).toBe('sour')
    expect(typeTape('a pale ale')).toBe('pale-ale')
  })
  it('S763 : chaque libellé du filtre, tapé tel quel, mène à son type', () => {
    for (const { type, libelle } of TYPES_BIERE) {
      // « Lager / Pils » : deux mots pour un type, chacun se tape seul.
      for (const mot of [libelle, EN[libelle] ?? libelle].flatMap((l) => l.split(' / '))) {
        expect(typeTape(mot), mot).toBe(type === 'autre' ? undefined : type)
      }
    }
  })
  it('S763 : « beer », « ale » ou « alcool » seuls ne disent aucun style', () => {
    for (const texte of ['beer', 'a beer', 'ale', 'ales', 'alcool', 'blonde ale house', 'the ale']) expect(typeTape(texte), texte).toBeUndefined()
  })
})
