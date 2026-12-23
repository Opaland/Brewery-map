// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { choisirLangue } from '../../src/i18n'
import { MotDuMois } from '../../src/MotDuMois'

/** S381 (#324) : le mot du mois dans « Quoi de neuf ? ». */

const MOT = { mois: '2026-12', redigeLe: '2026-12-04', texte: 'Premier paragraphe.\n\nSecond paragraphe.' }

afterEach(() => {
  cleanup()
  choisirLangue('fr')
})

describe('S381 : le mot du mois', () => {
  it('CA4 : titre, mois, origine, date de rédaction et texte en paragraphes', () => {
    render(<MotDuMois mot={MOT} />)
    expect(screen.getByText('Le mot du mois, décembre 2026')).toBeTruthy()
    expect(screen.getByTestId('mot-du-mois-origine').textContent).toBe(
      'Rédigé le 4 décembre 2026 par une IA (Claude), puis relu par Cédric. Ses chiffres sont ceux de ce jour-là.',
    )
    const paragraphes = screen.getByTestId('mot-du-mois-texte').querySelectorAll('p')
    expect([...paragraphes].map((p) => p.textContent)).toEqual(['Premier paragraphe.', 'Second paragraphe.'])
  })
  it('CA4 : sans mot retenu, rien', () => {
    const { container } = render(<MotDuMois mot={null} />)
    expect(container.innerHTML).toBe('')
  })
  it('CA5 : en anglais, le titre et l’origine sont traduits, le texte reste en français et le dit', () => {
    choisirLangue('en')
    render(<MotDuMois mot={MOT} />)
    expect(screen.getByText('Monthly note, December 2026')).toBeTruthy()
    expect(screen.getByTestId('mot-du-mois-origine').textContent).toBe(
      'Written by an AI (Claude) on 4 December 2026, then reviewed by Cédric. Its figures are as of that date. Available in French only.',
    )
    expect(screen.getByTestId('mot-du-mois-texte').getAttribute('lang')).toBe('fr')
  })
})
