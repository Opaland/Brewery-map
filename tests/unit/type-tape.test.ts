import { readFileSync } from 'node:fs'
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
    for (const texte of ['ipanema', 'la blonde du coin', 'saison 2', 'ninkasi ipa', 'bière', '']) expect(typeTape(texte), texte).toBeUndefined()
  })

  it('S763 : « sans alcool », dans les deux langues', () => {
    for (const texte of ['sans alcool', 'Bière sans alcool', 'des bières sans alcool', 'alcohol-free', 'alcohol free beer', 'non-alcoholic beers', 'bières sans alcools', 'zéro alcool', 'bière 0%', '0,0', '0.0 %', 'non alcoolisée', 'désalcoolisées', 'no alcohol', 'low-alcohol beer', 'nonalcoholic']) {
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
    expect(typeTape('the  blond beer')).toBe('blonde')
    expect(typeTape('golden ales')).toBe('blonde')
    expect(typeTape('white beer')).toBe('blanche')
    expect(typeTape('red beer')).toBe('ambree')
    expect(typeTape('pilsener')).toBe('lager')
    expect(typeTape('l’IPA')).toBe('ipa')
    expect(typeTape('double IPA')).toBe('ipa')
  })
  it('S763 : « porter » tapé seul est le style : personne ne cherche le verbe', () => {
    for (const texte of ['porter', 'un porter', 'porter beer']) expect(typeTape(texte), texte).toBe('brune')
  })
  it('S763 : aucun nom de brasserie, tapé en entier, n’est pris pour un style', () => {
    const noms = (JSON.parse(readFileSync('data/breweries.json', 'utf8')) as { n: string }[]).map((b) => b.n)
    expect(noms.length).toBeGreaterThan(900)
    expect(noms.filter((n) => typeTape(n) !== undefined)).toEqual([])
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
    for (const texte of ['beer', 'a beer', 'ale', 'ales', 'alcool', '0', '360', 'white', 'golden', 'red', 'blonde ale house', 'the ale']) expect(typeTape(texte), texte).toBeUndefined()
  })
})
