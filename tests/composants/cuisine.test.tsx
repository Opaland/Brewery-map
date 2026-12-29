// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import type { Brasserie } from '../../src/core/schema'
import { Cuisine } from '../../src/Cuisine'

afterEach(() => {
  cleanup()
})

const SOURCE = 'https://www.exemple.fr/restaurant'
const B = { n: 'Essai', c: 'Lyon', d: '69', cat: 1 } as unknown as Brasserie
const cuisine = { extrait: 'burgers et frites maison', source: SOURCE, verifieLe: '2026-12-29' }

it('S780 CA2 : les mots du site, la page et le jour', () => {
  render(<Cuisine brasserie={{ ...B, cuisine }} />)
  const bloc = screen.getByTestId('fiche-cuisine')
  expect(bloc.textContent).toMatch(/^Cuisine sur place« burgers et frites maison »D’après exemple\.fr.*, lu le 29.*2026\.$/)
  expect(screen.getByRole('link').getAttribute('href')).toBe(SOURCE)
})

it('S780 CA2 : rien sans `cuisine`, ni pour une brasserie fermée', () => {
  render(<Cuisine brasserie={B} />)
  render(<Cuisine brasserie={{ ...B, cuisine, fermee: { source: SOURCE, verifieLe: '2026-12-29' } }} />)
  expect(document.body.textContent).toBe('')
})
