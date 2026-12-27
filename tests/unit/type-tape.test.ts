import { describe, expect, it } from 'vitest'
import { typeTape } from '../../src/core/styles-de-biere'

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
})
