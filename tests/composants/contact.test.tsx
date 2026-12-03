// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Contact } from '../../src/Contact'
import type { Brasserie } from '../../src/core/schema'

afterEach(() => {
  cleanup()
})

/**
 * Un numéro cité par la source, sans téléphone vérifié (revue métier S4).
 * Repris de `tests/e2e/fiche.spec.ts` le 21/10 : la dernière fiche réelle
 * dans ce cas (Animus) a reçu sa nouvelle adresse et une note sans numéro ;
 * le comportement reste, la preuve passe sur une fiche d'essai.
 */
describe('Contact', () => {
  const base = { n: 'Essai', c: 'Lyon', d: '69', src: 'https://exemple.fr/' }

  it('une note qui cite un numéro, sans téléphone vérifié : un lien « Appeler », dit non revérifié (S382)', () => {
    render(<Contact brasserie={{ ...base, note: 'Contact : 04 72 00 00 00.' } as unknown as Brasserie} />)
    const lien = screen.getByRole('link', { name: 'Appeler le 04 72 00 00 00 (numéro cité par la source, non revérifié)' })
    expect(lien.getAttribute('href')).toBe('tel:+33472000000')
    expect(screen.queryByText(/plus haut/)).toBeNull()
  })

  it('avec un téléphone vérifié, la phrase ne paraît pas', () => {
    const b = {
      ...base,
      note: 'Contact : 04 72 00 00 00.',
      contact: { tel: '04 72 00 00 00', source: 'https://exemple.fr/', verifieLe: '2026-10-21' },
    } as unknown as Brasserie
    render(<Contact brasserie={b} />)
    expect(screen.queryByText(/numéro cité par la source/)).toBeNull()
    expect(screen.getAllByRole('link')).toHaveLength(1)
  })

  describe('horsActions (S399) : le téléphone et le site sont dans la rangée de tête', () => {
    const avec = (contact: object, note = '') =>
      ({ ...base, note, contact: { source: 'https://exemple.fr/', verifieLe: '2026-10-21', ...contact } }) as unknown as Brasserie

    it('téléphone et site seuls : la partie se tait', () => {
      const { container } = render(<Contact brasserie={avec({ tel: '04 72 00 00 00', site: 'https://exemple.fr/' })} horsActions />)
      expect(container.innerHTML).toBe('')
    })

    it('Untappd seul reste, sans le site', () => {
      render(<Contact brasserie={avec({ site: 'https://exemple.fr/', untappd: 'https://untappd.com/b/x/1' })} horsActions />)
      expect(screen.getAllByRole('link')).toHaveLength(1)
      expect(screen.getByRole('link').getAttribute('href')).toBe('https://untappd.com/b/x/1')
    })

    it('un numéro cité sans téléphone vérifié reste', () => {
      render(<Contact brasserie={avec({ site: 'https://exemple.fr/' }, 'Contact : 04 72 00 00 00.')} horsActions />)
      expect(screen.getByRole('link', { name: /numéro cité par la source/ }).getAttribute('href')).toBe('tel:+33472000000')
    })

    it('sans horsActions (aperçu des lots), tout est dit', () => {
      render(<Contact brasserie={avec({ tel: '04 72 00 00 00', site: 'https://exemple.fr/' })} />)
      expect(screen.getAllByRole('link')).toHaveLength(2)
    })
  })
})
