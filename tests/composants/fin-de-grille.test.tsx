// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { Brasserie } from '../../src/core/schema'
import { EnBref } from '../../src/EnBref'
import { Horaires } from '../../src/Horaires'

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

describe('S774 (#552) : le tableau des horaires le dit aussi', () => {
  const FIN_2026 = { jusquau: '2026-12-31' }
  const tableau = (b: Brasserie, jour: string) => {
    render(<Horaires brasserie={b} maintenant={midi(jour)} />)
  }

  it('CA1, CA2 : au-dessus du tableau, et la date une seule fois', () => {
    for (const jour of ['2026-12-24', '2026-12-31']) {
      tableau(fiche(bloc(FIN_2026)), jour)
      const phrase = screen.getByTestId('horaires-fin-proche')
      expect(phrase.textContent).toBe(FIN)
      expect(phrase.compareDocumentPosition(screen.getByRole('table')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(screen.getByTestId('fiche-horaires').textContent.split('31 décembre 2026')).toHaveLength(2)
      cleanup()
    }
  })

  it('CA3 : à huit jours, sans date, avec une suite ou une fois finie, le tableau est comme avant', () => {
    const cas: [Brasserie, string, string][] = [
      [fiche(bloc(FIN_2026)), '2026-12-23', 'D’après la source, ils valent jusqu’au 31 décembre 2026.'],
      [fiche(bloc({})), '2026-12-29', 'Ils peuvent avoir changé depuis : la source ne dit pas jusqu’à quand ils valent.'],
      [fiche(bloc(FIN_2026), bloc({})), '2026-12-29', 'D’après la source, ils valent jusqu’au 31 décembre 2026.'],
      [fiche(bloc(FIN_2026)), '2027-01-02', 'La source les donnait jusqu’au 31 décembre 2026 : ils ne valent peut-être plus.'],
    ]
    for (const [b, jour, bas] of cas) {
      tableau(b, jour)
      expect(screen.queryByTestId('horaires-fin-proche')).toBeNull()
      expect(screen.getAllByTestId('horaires-validite')[0]?.textContent).toBe(bas)
      cleanup()
    }
  })

  it('CA4 : la vente s’arrête, l’accueil continue : un seul des deux blocs le dit', () => {
    tableau(fiche(bloc({}), bloc({ nature: 'vente', ...FIN_2026 })), '2026-12-29')
    const phrases = screen.getAllByTestId('horaires-fin-proche')
    expect(phrases).toHaveLength(1)
    expect(phrases[0]?.closest('.horaires-bloc')?.querySelector('caption')?.textContent).toBe('Horaires de vente')
  })

  it('CA4 : une autre saison de la même nature ne reprend pas la phrase', () => {
    const hiver = bloc({ periode: { du: '10-01', au: '12-31' }, ...FIN_2026 })
    const ete = bloc({ periode: { du: '05-01', au: '09-30' } })
    tableau(fiche(ete, hiver), '2026-12-29')
    const phrases = screen.getAllByTestId('horaires-fin-proche')
    expect(phrases).toHaveLength(1)
    expect(phrases[0]?.closest('.horaires-bloc')?.querySelector('caption')?.textContent).toContain('1er octobre')
  })
})
