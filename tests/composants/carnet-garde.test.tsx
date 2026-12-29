// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, useState } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { PREFERENCES_DEFAUT } from '../../src/core/preferences'
import { choisirLangue } from '../../src/i18n'
import EcranCarnet from '../../src/EcranCarnet'

/** S790 (#605) : les visites et notes d'une brasserie disparue, et le carnet vide. */
beforeEach(() => {
  choisirLangue('fr')
})
afterEach(cleanup)

const DISPARUE = 'Brasserie disparue'

function Ecran({ ecrit = true, disparues = [DISPARUE], stockage = true, onRetirer = () => undefined }: { ecrit?: boolean; disparues?: string[]; stockage?: boolean; onRetirer?: () => void }) {
  const [noms, setNoms] = useState(disparues)
  return (
    <EcranCarnet
      carnet={{ entrees: [], pret: true, titre: createRef<HTMLHeadingElement>(), onVoir: () => undefined }}
      garde={{
        fichesFavorites: [],
        choix: { depart: undefined, cochees: undefined, onChoisir: () => undefined },
        orphelins: [],
        onRetirerOrphelins: () => undefined,
        carnetOrphelins: noms,
        onRetirerCarnetOrphelins: () => {
          onRetirer()
          setNoms([])
          return Promise.resolve(ecrit)
        },
        stockageDisponible: stockage,
        versionFuture: false,
        montre: true,
        onEffacer: () => undefined,
      }}
      sauvegarde={{
        actuelles: { ...PREFERENCES_DEFAUT, visites: [{ nom: DISPARUE, date: '2026-10-01' }], notes: [{ nom: DISPARUE, texte: 'La blanche,\nau fond' }] },
        actuels: undefined,
        onReprendre: () => Promise.resolve(true),
      }}
    />
  )
}

it('CA7 : la date et la note se lisent avant d’effacer ; « Annuler » a le focus et n’efface rien', async () => {
  const onRetirer = vi.fn()
  render(<Ecran onRetirer={onRetirer} />)
  const bloc = screen.getByTestId('carnet-orphelins')
  expect(bloc.textContent).toContain('Visitée le 1 octobre 2026')
  expect(bloc.textContent).toContain('La blanche,\nau fond')
  screen.getByTestId('retirer-carnet-orphelins').focus()
  // Deux « Entrée » de suite : la seconde tombe sur « Annuler ».
  await userEvent.keyboard('{Enter}')
  expect(document.activeElement).toBe(screen.getByTestId('annuler-carnet-orphelins'))
  await userEvent.keyboard('{Enter}')
  expect(document.activeElement).toBe(screen.getByTestId('retirer-carnet-orphelins'))
  expect(onRetirer).not.toHaveBeenCalled()
})

it.each([
  [true, 'sont effacées de cet appareil'],
  [false, 'n’a pas pu enregistrer l’effacement'],
])('CA8 : effacées (écrit : %s), le focus va à la phrase qui le dit', async (ecrit, phrase) => {
  render(<Ecran ecrit={ecrit} />)
  await userEvent.click(screen.getByTestId('retirer-carnet-orphelins'))
  const oui = screen.getByTestId<HTMLButtonElement>('confirmer-carnet-orphelins')
  await waitFor(() => {
    expect(oui.disabled).toBe(false)
  })
  oui.focus()
  await userEvent.keyboard('{Enter}')
  await waitFor(() => {
    expect(document.activeElement).toBe(screen.getByTestId('carnet-orphelins-dit'))
  })
  expect(document.activeElement?.textContent).toContain(phrase)
  expect(screen.queryByTestId('carnet-orphelins')).toBeNull()
})

it('CA9 : un navigateur qui ne garde rien ne promet pas de reprendre une sauvegarde', () => {
  render(<Ecran disparues={[]} stockage={false} />)
  expect(screen.getByTestId('carnet-vide')).toBeTruthy()
  expect(screen.queryByTestId('carnet-reprise')).toBeNull()
})

it('un toucher juste après le dépli garde la question ; replier la retire', () => {
  render(<Ecran />)
  // Le navigateur n'émet `toggle` qu'après coup : le toucher peut le devancer
  // (vu en CI le 29/12, la question disparaissait).
  const repli = screen.getByTestId('tout-effacer').closest('details') as HTMLDetailsElement
  repli.open = true
  fireEvent.click(screen.getByTestId('tout-effacer'))
  fireEvent(repli, new Event('toggle'))
  expect(screen.queryByTestId('annuler-effacer')).not.toBeNull()
  repli.open = false
  fireEvent(repli, new Event('toggle'))
  expect(screen.queryByTestId('annuler-effacer')).toBeNull()
})
