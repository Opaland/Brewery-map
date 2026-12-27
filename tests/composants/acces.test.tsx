// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { Acces } from '../../src/Acces'
import type { Brasserie } from '../../src/core/schema'

afterEach(() => {
  cleanup()
})

const SOURCE = 'https://acceslibre.beta.gouv.fr/app/69-lyon/a/cafeteria/erp/essai/'
const B = { n: 'Essai', c: 'Lyon', d: '69', cat: 1 } as unknown as Brasserie
const acces = { entree: 'plain-pied', source: SOURCE, verifieLe: '2026-12-27' } as const

it('S661 CA2 : l’entrée, sa source, son jour, et la réserve', () => {
  render(<Acces brasserie={{ ...B, acces }} />)
  const bloc = screen.getByTestId('fiche-acces')
  expect(bloc.textContent).toContain('Entrée de plain-pied. Toilettes : à confirmer.')
  expect(bloc.textContent).toMatch(/D’après acceslibre.*lu le 27.*2026.*ne l’avons pas vérifié sur place/)
  expect(bloc.textContent).not.toMatch(/accessible/i)
  expect(screen.getByRole('link').getAttribute('href')).toBe(SOURCE)
})

it('S661 CA2 : sans source, « à confirmer » ; rien en catégorie 0 ni pour une brasserie fermée', () => {
  render(<Acces brasserie={{ ...B, cat: 0 }} />)
  render(<Acces brasserie={{ ...B, acces, fermee: { source: SOURCE, verifieLe: '2026-12-27' } }} />)
  expect(document.body.textContent).toBe('')
  render(<Acces brasserie={B} />)
  expect(screen.getByTestId('fiche-acces-inconnu').textContent).toBe('L’entrée et les toilettes : à confirmer auprès de la brasserie.')
  expect(screen.queryByTestId('fiche-acces')).toBeNull()
})
