import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { PHRASE_DU_RETOUR } from '../../src/core/itineraire'
import { tournuresRefusees } from '../../src/core/registre-evin'
import { EN } from '../../src/textes/en'

/** S410 (#379) : la phrase du retour, près de « Y aller » et de la tournée. */
describe('S410 : la phrase du retour', () => {
  it('est une phrase seule, sans lien ni adresse (décision de Cédric du 04/12)', () => {
    expect(PHRASE_DU_RETOUR).toBe('Pensez au retour : prévoyez qui conduit, ou prenez les transports.')
    expect(PHRASE_DU_RETOUR).not.toMatch(/https?:|www\./)
  })

  it('passe la grille « Loi Évin » de S409, sans y être exemptée', () => {
    expect(tournuresRefusees(PHRASE_DU_RETOUR)).toEqual([])
  })

  it('a sa traduction anglaise', () => {
    expect(EN[PHRASE_DU_RETOUR]).toMatch(/way back|drive/i)
  })

  it('§4 : écrite une seule fois dans src/ (hors traduction)', () => {
    const fichiers = [...readdirSync('src').filter((f) => /\.tsx?$/.test(f)).map((f) => `src/${f}`), ...readdirSync('src/core').map((f) => `src/core/${f}`)]
    const qui = fichiers.filter((f) => readFileSync(f, 'utf8').includes('Pensez au retour'))
    expect(qui).toEqual(['src/core/itineraire.ts'])
  })
})
