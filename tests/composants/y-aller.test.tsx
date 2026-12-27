// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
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

/** S405 (#374) : à pied, à vélo, en transports. */
describe('S405 : le mode de trajet dans « Y aller »', () => {
  const href = (nom: RegExp) => screen.getByRole('link', { name: nom }).getAttribute('href')

  it('le choix a une étiquette, et change les liens sans perdre le focus', () => {
    render(<YAller brasserie={B} />)
    const choix = screen.getByLabelText<HTMLSelectElement>('Trajet')
    expect(choix.value).toBe('')
    expect([...choix.options].map((o) => o.textContent)).toEqual(['Au choix de l’application', 'À pied', 'À vélo', 'En transports', 'En voiture'])
    expect(href(/^Google Maps/)).not.toContain('travelmode')
    expect(screen.queryByTestId('y-aller-sans-trajet')).toBeNull()
    choix.focus()
    fireEvent.change(choix, { target: { value: 'transports' } })
    expect(document.activeElement).toBe(choix)
    expect(href(/^Google Maps/)).toContain('&travelmode=transit')
    expect(href(/^Plans/)).toContain('&dirflg=r')
    expect(screen.queryByRole('link', { name: /^Waze/ })).toBeNull()
  })

  it('CA4 : l’écran nomme l’application à qui le choix n’est pas transmis', () => {
    render(<YAller brasserie={B} />)
    fireEvent.change(screen.getByLabelText('Trajet'), { target: { value: 'velo' } })
    expect(screen.getByTestId('y-aller-sans-trajet').textContent).toBe('Trajet à choisir dans l’application elle-même : Plans (Apple), Autre application (Android).')
    fireEvent.change(screen.getByLabelText('Trajet'), { target: { value: '' } })
    expect(screen.queryByTestId('y-aller-sans-trajet')).toBeNull()
  })
})
