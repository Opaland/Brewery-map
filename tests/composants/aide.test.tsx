// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { AideDifferee } from '../../src/AideDifferee'
import { ouvrirAide } from '../../src/ouvrirAide'

vi.mock('../../src/Aide', () => {
  throw new Error('fichier disparu après un déploiement')
})
beforeAll(() => {
  // jsdom n'a pas `showModal`.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
})
afterEach(cleanup)

describe('S640, CA7 : l’aide qui ne se charge pas', () => {
  it('le dit dans le panneau, sans démonter la page', async () => {
    // React écrit l'erreur dans la console : attendue ici.
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    render(
      <div>
        <p>la page</p>
        <AideDifferee />
      </div>,
    )
    act(() => {
      ouvrirAide()
    })
    expect((await screen.findByTestId('aide-absente')).textContent).toContain('rechargez la page')
    // Ouvert par un effet, qui passe juste après l'affichage : rouge une fois sur quatre en suite complète.
    await waitFor(() => {
      expect(screen.getByTestId('aide')).toHaveProperty('open', true)
    })
    expect(screen.getByText('la page')).toBeDefined()
  })
})
