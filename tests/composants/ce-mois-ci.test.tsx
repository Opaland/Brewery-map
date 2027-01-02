// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import CeMoisCi from '../../src/CeMoisCi'
import type { EvenementAffiche } from '../../src/core/evenements'
import { choisirLangue } from '../../src/i18n'

/** S417 (#386) : « Ce mois-ci », absente quand il n'y a rien, dite au lecteur d'écran. */
const EVENEMENT: EvenementAffiche = {
  id: '2027-04-portes-ouvertes',
  titre: 'Portes ouvertes',
  du: '2027-04-03',
  au: '2027-04-04',
  lieu: '3 rue Parmentier, Sours',
  fiche: '28-sours-la-ferme',
  nomDeFiche: 'La Ferme',
  source: 'https://exemple.fr/portes',
  verifieLe: '2027-01-02',
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2027-04-01T10:00:00'))
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  choisirLangue('fr')
})

describe('« Ce mois-ci »', () => {
  it('CA4 : rien à montrer, rien du tout', () => {
    expect(render(<CeMoisCi evenements={[]} />).container.innerHTML).toBe('')
    cleanup()
    vi.setSystemTime(new Date('2027-05-01T10:00:00'))
    expect(render(<CeMoisCi evenements={[EVENEMENT]} />).container.innerHTML).toBe('')
  })

  it('CA6 : les dates, le lieu, la fiche et l’annonce ; le bouton dit lequel', () => {
    render(<CeMoisCi evenements={[EVENEMENT]} />)
    expect(screen.getByText('Fêtes de la bière et portes ouvertes ce mois-ci (1)')).toBeTruthy()
    expect(screen.getByTestId('ce-mois-ci').textContent).toMatch(/Du samedi 3 avril 2027 au dimanche 4 avril 2027/)
    expect(screen.getByRole('link', { name: /La Ferme/ }).getAttribute('href')).toBe('./brasseries/28-sours-la-ferme/')
    const annonce = screen.getByRole('link', { name: /annonce.*Portes ouvertes.*nouvel onglet/i })
    expect(annonce.getAttribute('href')).toBe('https://exemple.fr/portes')
    expect(screen.getByRole('button', { name: /^Ajouter à mon agenda ?: Portes ouvertes$/ })).toBeTruthy()
  })

  it('la précision de la source se lit sous les dates', () => {
    render(<CeMoisCi evenements={[{ ...EVENEMENT, precision: 'Vendredi : réservé aux professionnels.' }]} />)
    expect(screen.getByText('Vendredi : réservé aux professionnels.').getAttribute('lang')).toBe('fr')
    expect(screen.getByTestId('ce-mois-ci').textContent).toContain('Heures : voir l’annonce, avant de vous déplacer.')
  })

  it('CA5 : le bouton remet un .ics fabriqué ici, sans requête', async () => {
    const requete = vi.spyOn(globalThis, 'fetch')
    const blobs: Blob[] = []
    URL.createObjectURL = vi.fn((b: Blob) => (blobs.push(b), 'blob:x'))
    URL.revokeObjectURL = vi.fn()
    const noms: string[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      noms.push(this.download)
    })
    render(<CeMoisCi evenements={[EVENEMENT]} />)
    await userEvent.click(screen.getByRole('button', { name: /agenda/ }))
    expect(noms).toEqual(['2027-04-portes-ouvertes.ics'])
    expect(blobs[0]?.type).toBe('text/calendar;charset=utf-8')
    expect(screen.getByRole('status').textContent).toMatch(/téléchargements/)
    expect(requete).not.toHaveBeenCalled()
  })

  it('CA7 : en anglais, les mots de la source restent marqués en français', () => {
    choisirLangue('en')
    render(<CeMoisCi evenements={[EVENEMENT]} />)
    expect(screen.getByText('Beer festivals and open days this month (1)')).toBeTruthy()
    expect(screen.getByText('Portes ouvertes').getAttribute('lang')).toBe('fr')
    expect(screen.getByText('3 rue Parmentier, Sours').getAttribute('lang')).toBe('fr')
    expect(screen.getByRole('button', { name: /^Add to my calendar/ })).toBeTruthy()
  })
})
