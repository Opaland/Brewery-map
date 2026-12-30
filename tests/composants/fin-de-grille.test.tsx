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

  it('CA3 : à huit jours, sans date ou avec une suite, le tableau est comme avant', () => {
    const cas: [Brasserie, string, string][] = [
      [fiche(bloc(FIN_2026)), '2026-12-23', 'D’après la source, ils valent jusqu’au 31 décembre 2026.'],
      [fiche(bloc({})), '2026-12-29', 'Ils peuvent avoir changé depuis : la source ne dit pas jusqu’à quand ils valent.'],
      [fiche(bloc(FIN_2026), bloc({})), '2026-12-29', 'D’après la source, ils valent jusqu’au 31 décembre 2026.'],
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

describe('S806 (#595) : le lendemain de la fin, et le dernier soir', () => {
  const FIN_2026 = { jusquau: '2026-12-31' }
  const PASSEE = 'La source les donnait jusqu’au 31 décembre 2026 : ils ne valent peut-être plus.'
  const dates = (texte: string | null) => (texte ?? '').split('31 décembre 2026').length - 1

  it('CA7 : finie, la grille le dit à la place de la veille, au-dessus du tableau, une fois', () => {
    for (const jour of ['2027-01-01', '2027-03-15']) {
      render(<Horaires brasserie={fiche(bloc(FIN_2026))} maintenant={midi(jour)} />)
      const phrase = screen.getByTestId('horaires-fin-proche')
      expect(phrase.textContent).toBe(PASSEE)
      expect(phrase.className).toBe('horaires-remarque')
      expect(phrase.compareDocumentPosition(screen.getByRole('table')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(screen.queryByTestId('horaires-validite')).toBeNull()
      expect(dates(screen.getByTestId('fiche-horaires').textContent)).toBe(1)
      cleanup()
    }
  })

  it('S808 (#642) : accueil et vente finis, la date une fois par tableau', () => {
    render(<Horaires brasserie={fiche(bloc(FIN_2026), bloc({ nature: 'vente', ...FIN_2026 }))} maintenant={midi('2027-02-01')} />)
    const blocs = [...screen.getByTestId('fiche-horaires').querySelectorAll('.horaires-bloc')]
    expect(blocs.map((b) => dates(b.textContent))).toEqual([1, 1])
  })

  it('CA7 : une fermeture passée, sans tableau, le dit toujours dessous', () => {
    const fermee = bloc({ mar: [], lun: [], mer: [], jeu: [], ven: [], sam: [], dim: [], periode: { du: '12-20', au: '12-31' }, ...FIN_2026 })
    render(<Horaires brasserie={fiche(fermee)} maintenant={midi('2027-01-02')} />)
    expect(screen.queryByTestId('horaires-fin-proche')).toBeNull()
    expect(screen.getByTestId('horaires-validite').textContent).toBe(PASSEE)
  })

  // Toute la semaine dite, pour un « fermé » que la source écrit.
  const semaine = { lun: [], mer: [], jeu: [['17:00', '20:00']], ven: [], sam: [], dim: [], ...FIN_2026 }
  const SUITE = 'La source ne donne ses horaires que jusqu’au 31 décembre 2026.'

  it('CA8 : le dernier créneau passé, « En bref » n’écrit la date qu’une fois', () => {
    const b = fiche(bloc(semaine))
    // Jeudi 31/12, 19 h à Paris : ouvert encore, la fin se dit seule ; puis 21 h.
    for (const [instant, dite] of [['2026-12-31T18:00:00Z', FIN], ['2026-12-31T20:00:00Z', SUITE]] as const) {
      render(<EnBref brasserie={b} maintenant={new Date(instant)} />)
      const texte = screen.getByTestId('en-bref-maintenant').textContent
      expect(texte).toContain(dite)
      expect(dates(texte)).toBe(1)
      cleanup()
    }
  })

  it('CA8 : le tableau, lui, la garde en évidence', () => {
    render(<Horaires brasserie={fiche(bloc(semaine))} maintenant={new Date('2026-12-31T20:00:00Z')} />)
    expect(screen.getByTestId('horaires-fin-proche').textContent).toBe(FIN)
  })
})
