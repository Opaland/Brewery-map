import { describe, expect, it } from 'vitest'
import { icsDeLEvenement } from '../../src/core/agenda'

/** S417, revue adverse : rien de la donnée n'ouvre une ligne dans le fichier. */
describe('le .ics ne se laisse pas couper', () => {
  const ics = icsDeLEvenement(
    { id: 'a', titre: 't\rX-INJ:1', du: '2027-04-03', lieu: 'l', source: 'https://a.fr/\r\nX-URL:1', verifieLe: '2027-01-02' },
    new Date('2027-01-02T00:00:00Z'),
  )
  it('ni par le titre, ni par la source', () => {
    expect(ics.split(/\r\n|\r|\n/).filter((l) => l.startsWith('X-'))).toEqual([])
  })
})
