// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { Brasserie } from '../../src/core/schema'
import { EnBref } from '../../src/EnBref'
import { Horaires } from '../../src/Horaires'

afterEach(() => {
  cleanup()
})

const bloc = (nature: 'accueil' | 'vente') => ({ nature, ven: [['10:00', '18:00']], remarque: 'Fermé les jours fériés.', source: 'https://exemple.test/', verifieLe: '2026-12-01' })
const B = { n: 'Essai', c: 'Lyon', d: '69', cat: 1, lat: 45.76, lon: 4.83, addr: '1 rue de l’Essai, 69001 Lyon', note: '', beers: [], src: '', horaires: [bloc('accueil'), bloc('vente')] } as unknown as Brasserie
// Vendredi 1er janvier 2027, midi à Paris.
const JOUR_DE_L_AN = new Date('2027-01-01T11:00:00Z')
const PHRASE = 'fermé aujourd’hui, jour férié (jour de l’an), d’après la source.'

describe('S501 (#298) : la fiche nomme le jour férié où la source la dit fermée', () => {
  it('dans « En bref », pour l’accueil', () => {
    render(<EnBref brasserie={B} maintenant={JOUR_DE_L_AN} />)
    expect(screen.getByTestId('en-bref-maintenant').textContent).toContain(PHRASE)
  })

  it('dans « En bref », pour la vente, le bar fermé (S742)', () => {
    render(<EnBref brasserie={B} maintenant={JOUR_DE_L_AN} />)
    expect(screen.getByTestId('en-bref-maintenant-vente').textContent).toContain(PHRASE)
  })

  it('dans le tableau, pour la vente, le bar ouvert', () => {
    const barOuvert = { ...B, horaires: [{ ...bloc('accueil'), remarque: undefined }, bloc('vente')] } as unknown as Brasserie
    render(<Horaires brasserie={barOuvert} maintenant={JOUR_DE_L_AN} />)
    expect(screen.getByTestId('horaires-maintenant').textContent).toContain(PHRASE)
  })
})
