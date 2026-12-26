// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { PHRASE_DU_RETOUR } from '../../src/core/itineraire'
import type { Brasserie } from '../../src/core/schema'
import { YAller } from '../../src/YAller'

afterEach(() => {
  cleanup()
})

const B = { n: 'Essai', c: 'Lyon', d: '69', cat: 1, lat: 45.76, lon: 4.83, addr: '1 rue de l’Essai, 69001 Lyon', note: '' } as unknown as Brasserie

/** S410 (#379) : penser au retour, là où l'on choisit son itinéraire. */
describe('S410 : la phrase du retour dans « Y aller »', () => {
  it('une fiche en activité la montre avant les liens d’itinéraire, sans lien dedans', () => {
    render(<YAller brasserie={B} />)
    const phrase = screen.getByTestId('y-aller-retour')
    expect(phrase.textContent).toBe(PHRASE_DU_RETOUR)
    expect(phrase.querySelector('a')).toBeNull()
    const liens = screen.getByTestId('fiche-y-aller').querySelector('ul')
    expect(liens).not.toBeNull()
    expect(phrase.compareDocumentPosition(liens as Node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('une fiche fermée ne la montre pas', () => {
    render(<YAller brasserie={{ ...B, fermee: { source: 'https://exemple.test/', verifieLe: '2026-11-01' } }} />)
    expect(screen.queryByTestId('y-aller-retour')).toBeNull()
    expect(screen.getByTestId('y-aller-confidentialite')).toBeTruthy()
  })
})
