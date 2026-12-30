// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { InvitationBrasserie } from '../../src/Fiche'
import type { Brasserie } from '../../src/core/schema'
import { lienSignalement } from '../../src/core/signalement'

afterEach(() => {
  cleanup()
})

const B = { n: 'Essai', c: 'Lyon', d: '69', cat: 0, conf: '', lat: 45.76, lon: 4.83, addr: '1 rue de l’Essai, 69001 Lyon', note: '', src: '', beers: [], coordPrecision: 'address' } as unknown as Brasserie

/** S500 (#412) : une fiche « À confirmer » invite la brasserie à la compléter. */
describe('S500 : l’invitation à la brasserie', () => {
  it('CA1 : catégorie 0 en activité : la phrase, et le lien de signalement de cette fiche', () => {
    render(<InvitationBrasserie brasserie={B} />)
    const bloc = screen.getByTestId('fiche-invitation')
    expect(bloc.textContent).toContain('Vous êtes cette brasserie ?')
    expect(bloc.textContent).toContain('compte GitHub')
    expect(bloc.textContent).toContain('public')
    const lien = bloc.querySelector('a')
    expect(lien?.textContent).toContain('Compléter cette fiche')
    expect(lien?.getAttribute('href')).toBe(lienSignalement(B))
    expect(lien?.getAttribute('rel')).toBe('noopener noreferrer')
  })

  it('S808 (#439) : une fiche établie invite à la corriger ; une fermée n’invite à rien', () => {
    for (const cat of [1, 2, 3, 4]) {
      const { unmount } = render(<InvitationBrasserie brasserie={{ ...B, cat } as Brasserie} />)
      const bloc = screen.getByTestId('fiche-invitation')
      expect(bloc.textContent, String(cat)).toContain('Vous êtes cette brasserie ?')
      expect(bloc.textContent).toContain('compte GitHub gratuit, message public')
      expect(bloc.querySelector('a')?.textContent).toContain('Corriger cette fiche')
      expect(bloc.querySelector('a')?.getAttribute('href')).toBe(lienSignalement({ ...B, cat } as Brasserie))
      unmount()
    }
    render(<InvitationBrasserie brasserie={{ ...B, fermee: { source: 'https://exemple.test/', verifieLe: '2026-11-01' } }} />)
    expect(screen.queryByTestId('fiche-invitation')).toBeNull()
  })
})
