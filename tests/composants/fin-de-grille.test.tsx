// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { Brasserie } from '../../src/core/schema'
import { EnBref } from '../../src/EnBref'

afterEach(() => {
  cleanup()
})

const bloc = (plus: object) => ({ nature: 'accueil', mar: [['10:00', '18:00']], source: 'https://exemple.test/', verifieLe: '2026-12-01', ...plus })
const fiche = (...horaires: object[]) => ({ n: 'Essai', c: 'Lyon', d: '69', cat: 1, addr: 'Lyon', note: '', beers: [], src: '', horaires }) as unknown as Brasserie
const midi = (jour: string) => new Date(`${jour}T11:00:00Z`)
const lire = (b: Brasserie, jour: string) => {
  render(<EnBref brasserie={b} maintenant={midi(jour)} />)
  return screen.getByTestId('en-bref-maintenant').textContent
}
const FIN = 'Ces horaires s’arrêtent le 31 décembre 2026.'

describe('S702 (#432) : la grille s’arrête bientôt', () => {
  it('CA1 : à sept jours de la fin, et le dernier jour', () => {
    expect(lire(fiche(bloc({ jusquau: '2026-12-31' })), '2026-12-24')).toContain(FIN)
    cleanup()
    expect(lire(fiche(bloc({ jusquau: '2026-12-31' })), '2026-12-31')).toContain(FIN)
  })

  it('CA2 : rien à huit jours, ni sans date, ni quand une autre grille prend la suite, ni une fois finie', () => {
    const cas: [Brasserie, string][] = [
      [fiche(bloc({ jusquau: '2026-12-31' })), '2026-12-23'],
      [fiche(bloc({})), '2026-12-29'],
      [fiche(bloc({ jusquau: '2026-12-31' }), bloc({})), '2026-12-29'],
      [fiche(bloc({ jusquau: '2026-12-31' })), '2027-01-02'],
    ]
    for (const [b, jour] of cas) {
      expect(lire(b, jour)).not.toContain('Ces horaires s’arrêtent')
      cleanup()
    }
  })
})
