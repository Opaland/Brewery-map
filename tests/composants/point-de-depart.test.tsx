// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { origineDeCommuneFrance, type Origine } from '../../src/core/origine'

/** S765 : « Autour de moi » est à côté du champ, hors du groupe du point de départ. */
const attente = vi.hoisted(() => ({ repondre: undefined as (() => void) | undefined }))
vi.mock('../../src/localisation', () => ({
  avertissementPrecision: () => null,
  localiser: () =>
    new Promise((r) => {
      attente.repondre = () => {
        r({ point: { lat: 45.76, lon: 4.83 }, precisionM: 10 })
      }
    }),
}))
vi.mock('../../src/communesFrance', () => ({ communesDeFrance: () => Promise.resolve([]) }))
const { PointDeDepart } = await import('../../src/PointDeDepart')

function Bloc() {
  const [origine, setOrigine] = useState<Origine>(origineDeCommuneFrance(['Anse', '69', 45.936, 4.72]))
  return <PointDeDepart origine={origine} onChange={setOrigine} departement={undefined} champ={(bouton) => bouton} />
}
afterEach(cleanup)

it('« Autour de moi » activé au clavier : le focus revient sur « Changer »', async () => {
  render(<Bloc />)
  await userEvent.click(screen.getByTestId('changer-depart'))
  screen.getByTestId('autour-de-moi').focus()
  await userEvent.keyboard('{Enter}')
  attente.repondre?.()
  await waitFor(() => {
    expect(document.activeElement).toBe(screen.getByTestId('changer-depart'))
  })
})
