// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import type { Brasserie } from '../../src/core/schema'
import { Visite } from '../../src/Visite'

afterEach(() => {
  cleanup()
})

const SOURCE = 'https://www.exemple.fr/visites'
const B = { n: 'Essai', c: 'Lyon', d: '69', cat: 0 } as unknown as Brasserie
const bloc = (possible: 'oui' | 'sur-reservation' | 'non') => ({ possible, extrait: 'mots de la page', source: SOURCE, verifieLe: '2026-12-30' })

it.each([
  ['oui', 'La brasserie se visite. Avant de venir, demandez s’il faut réserver.'],
  ['sur-reservation', 'La brasserie se visite, sur réservation.'],
  ['non', 'La brasserie ne se visite pas.'],
] as const)('S415 CA5 : %s, avec les mots, la page et le jour', (possible, phrase) => {
  render(<Visite brasserie={{ ...B, visite: bloc(possible) }} />)
  const texte = screen.getByTestId('fiche-visite').textContent
  expect(texte).toContain(`Visite de la brasserie${phrase}« mots de la page »D’après exemple.fr`)
  expect(texte).toMatch(/, lu le 30.*2026\.$/)
  expect(screen.getByRole('link').getAttribute('href')).toBe(SOURCE)
})

it('S415 CA5 : rien sans `visite`, ni pour une brasserie fermée', () => {
  render(<Visite brasserie={B} />)
  render(<Visite brasserie={{ ...B, visite: bloc('oui'), fermee: { source: SOURCE, verifieLe: '2026-12-30' } }} />)
  expect(document.body.textContent).toBe('')
})
