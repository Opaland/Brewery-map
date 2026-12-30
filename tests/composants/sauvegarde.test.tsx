// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { PREFERENCES_DEFAUT, type Preferences } from '../../src/core/preferences'
import { choisirLangue } from '../../src/i18n'
import { Sauvegarde } from '../../src/Sauvegarde'

/** S790 (#605) : ce que l'écran dit d'une sauvegarde reprise. */
beforeEach(() => {
  choisirLangue('fr')
})
afterEach(cleanup)

const avec = (p: Partial<Preferences>): Preferences => ({ ...PREFERENCES_DEFAUT, ...p })
const phrases = () => [...screen.getByTestId('sauvegarde-etat').querySelectorAll('p')].map((p) => p.textContent)

function ouvrir(contenu: Partial<Preferences>, { actuelles = avec({}), garde = true, enregistreeLe = '2026-10-17' } = {}) {
  const onReprendre = vi.fn<(p: Preferences) => Promise<boolean>>(() => Promise.resolve(garde))
  render(<Sauvegarde actuelles={actuelles} actuels={undefined} onReprendre={onReprendre} />)
  const texte = JSON.stringify({ application: 'mousse-de-poche', version: 1, enregistreeLe, preferences: contenu })
  // jsdom n'a pas `File.text()`.
  const fichier = Object.assign(new File([texte], 's.json'), { text: () => Promise.resolve(texte) })
  fireEvent.change(screen.getByTestId('fichier-sauvegarde'), { target: { files: [fichier] } })
  return onReprendre
}

it('CA6 : dit de quel jour est la sauvegarde ; sans date lisible, n’en invente pas', async () => {
  ouvrir({ favoris: ['A'] })
  await waitFor(() => {
    expect(phrases()).toEqual(['Sauvegarde du 17 octobre 2026.', expect.stringContaining('1 favori(s), 0 visite(s) et 0 note(s) en plus')])
  })
  cleanup()
  ouvrir({ favoris: ['A'] }, { enregistreeLe: 'hier' })
  await waitFor(() => {
    expect(phrases()).toEqual([expect.stringContaining('1 favori(s)')])
  })
})

it('CA1 : l’appareil n’a pas gardé : ni « ajoutée », ni « rien de nouveau »', async () => {
  for (const contenu of [{ favoris: ['A'] }, {}]) {
    ouvrir(contenu, { garde: false })
    await waitFor(() => {
      expect(phrases()).toEqual(['Sauvegarde du 17 octobre 2026.', expect.stringContaining('Cet appareil n’a pas pu la garder')])
    })
    cleanup()
  }
})

it('CA5 : les visites aux dates différentes sont nommées, jamais « tout était déjà là »', async () => {
  const visite = (nom: string, date: string) => ({ nom, date })
  ouvrir(
    { visites: [visite('A', '2026-11-01'), visite('B', '2026-01-01')] },
    { actuelles: avec({ visites: [visite('A', '2026-10-01'), visite('B', '2026-10-01')] }) },
  )
  await waitFor(() => {
    expect(phrases().slice(1)).toEqual(['Visites mises à la date du fichier, plus récente : A (1 novembre 2026, et non 1 octobre 2026).', 'Visites laissées à la date de cet appareil, plus récente : B (1 octobre 2026, et non 1 janvier 2026).'])
  })
  cleanup()
  ouvrir({ visites: [visite('B', '2026-01-01')] }, { actuelles: avec({ visites: [visite('B', '2026-10-01')] }) })
  await waitFor(() => {
    expect(phrases().slice(1)).toEqual(['Sauvegarde lue : rien n’a été ajouté.', 'Visites laissées à la date de cet appareil, plus récente : B (1 octobre 2026, et non 1 janvier 2026).'])
  })
})

it('S801, CA4 : dit avant d’ouvrir que ce qui a été retiré d’un seul côté revient', () => {
  render(<Sauvegarde actuelles={avec({})} actuels={undefined} onReprendre={() => Promise.resolve(true)} />)
  expect(screen.getByTestId('sauvegarde').textContent).toMatch(/Elle n’enlève rien : un favori, une visite ou un bout de note que vous aviez retiré d’un seul côté revient\./)
})

it('CA4 : la note trop longue pour être réunie s’affiche en entier', async () => {
  const longue = 'y'.repeat(400)
  const onReprendre = ouvrir({ notes: [{ nom: 'A', texte: longue }] }, { actuelles: avec({ notes: [{ nom: 'A', texte: 'x'.repeat(400) }] }) })
  await waitFor(() => {
    expect(screen.getByRole('listitem').textContent).toContain(longue)
  })
  expect(phrases()[1]).toBe('Sauvegarde lue : rien n’a été ajouté.')
  expect(onReprendre.mock.calls[0]?.[0].notes).toEqual([{ nom: 'A', texte: 'x'.repeat(400) }])
})
