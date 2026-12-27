// @vitest-environment jsdom
import { act, cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AideDifferee } from '../../src/AideDifferee'
import { ouvrirAide } from '../../src/ouvrirAide'

vi.mock('../../src/Aide', () => {
  throw new Error('fichier disparu après un déploiement')
})
afterEach(cleanup)

describe('S640, CA7 : l’aide qui ne se charge pas', () => {
  it('le dit à la page, sans la démonter', async () => {
    // React écrit l'erreur dans la console : attendue ici.
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const onEchec = vi.fn()
    const { container } = render(
      <div>
        <p>la page</p>
        <AideDifferee onEchec={onEchec} />
      </div>,
    )
    act(() => {
      ouvrirAide()
    })
    await waitFor(() => {
      expect(onEchec).toHaveBeenCalledTimes(1)
    })
    expect(container.textContent).toBe('la page')
  })
})
