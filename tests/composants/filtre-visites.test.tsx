// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { FiltreVisites } from '../../src/FiltreVisites'
import { choisirLangue } from '../../src/i18n'

afterEach(() => {
  cleanup()
  choisirLangue('fr')
})

it.each([
  ['fr', 'Seulement les brasseries qui se visitent (18 dans toute la France)'],
  ['en', 'Only the breweries you can tour (18 in all of France)'],
] as const)('S816 CA3 : le compte du filtre dit qu’il porte sur toute la France (%s)', (langue, attendu) => {
  choisirLangue(langue)
  render(<FiltreVisites renseignees={19} possibles={18} total={900} entier valeur={false} onChange={() => undefined} />)
  expect(screen.getByRole('checkbox').closest('label')?.textContent).toBe(attendu)
})

it('S816 CA3 : tant que toutes les fiches ne sont pas là, le compte ne dit pas « toute la France »', () => {
  render(<FiltreVisites renseignees={5} possibles={5} total={80} entier={false} valeur={false} onChange={() => undefined} />)
  expect(screen.getByRole('checkbox').closest('label')?.textContent).toBe('Seulement les brasseries qui se visitent (5)')
})
