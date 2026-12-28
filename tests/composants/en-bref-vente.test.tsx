// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { Brasserie } from '../../src/core/schema'
import { EnBref } from '../../src/EnBref'
import { Horaires } from '../../src/Horaires'

afterEach(() => {
  cleanup()
})

const source = 'https://exemple.test/'
const accueil = { nature: 'accueil', jeu: [['18:00', '23:00']], source, verifieLe: '2026-12-01' }
const vente = { nature: 'vente', jeu: [['10:00', '19:00']], source, verifieLe: '2026-12-01' }
const fiche = (horaires: unknown[]) => ({ n: 'Essai', c: 'Lyon', d: '69', cat: 1, lat: 45.76, lon: 4.83, addr: '1 rue de l’Essai', note: '', beers: [], src: '', horaires }) as unknown as Brasserie
// Jeudi 10 décembre 2026 à 15 h, puis à 19 h 30, à Paris.
const JEUDI_15H = new Date('2026-12-10T14:00:00Z')
const JEUDI_19H30 = new Date('2026-12-10T18:30:00Z')
const bar = () => screen.getByTestId('en-bref-maintenant').textContent
const boutique = () => screen.queryByTestId('en-bref-maintenant-vente')?.textContent ?? null

describe('S742 (#551) : bar fermé, « En bref » dit aussi la vente', () => {
  it('CA1 : les deux lignes, le bar d’abord', () => {
    render(<EnBref brasserie={fiche([accueil, vente])} maintenant={JEUDI_15H} />)
    expect(bar()).toContain('accueil du public : fermé')
    expect(boutique()).toContain('vente : ouvert jusqu’à 19 h')
  })

  it('CA1 : boutique fermée aussi, elle dit quand elle rouvre', () => {
    render(<EnBref brasserie={fiche([accueil, vente])} maintenant={JEUDI_19H30} />)
    // Le bar est ouvert à 19 h 30 : voir CA2. À 9 h, les deux sont fermés.
    cleanup()
    render(<EnBref brasserie={fiche([accueil, vente])} maintenant={new Date('2026-12-10T08:00:00Z')} />)
    expect(boutique()).toContain('vente : fermé')
    expect(boutique()).toContain('Prochaine ouverture')
  })

  it('CA2 : bar ouvert, ou sans grille de vente : une seule ligne', () => {
    render(<EnBref brasserie={fiche([accueil, vente])} maintenant={JEUDI_19H30} />)
    expect(boutique()).toBeNull()
    cleanup()
    render(<EnBref brasserie={fiche([accueil])} maintenant={JEUDI_15H} />)
    expect(boutique()).toBeNull()
    cleanup()
    // Une vente seulement de saison, hors saison en décembre : rien à en dire.
    render(<EnBref brasserie={fiche([accueil, { ...vente, periode: { du: '07-01', au: '08-31' } }])} maintenant={JEUDI_15H} />)
    expect(boutique()).toBeNull()
  })

  it('CA3 : le tableau ne redit pas la vente qu’« En bref » dit', () => {
    render(<Horaires brasserie={fiche([accueil, vente])} maintenant={JEUDI_15H} />)
    expect(screen.queryByTestId('horaires-maintenant')).toBeNull()
    cleanup()
    // Bar ouvert : la vente n’est pas dans « En bref », le tableau la dit.
    render(<Horaires brasserie={fiche([accueil, vente])} maintenant={JEUDI_19H30} />)
    expect(screen.getByTestId('horaires-maintenant').textContent).toContain('vente')
  })
})
