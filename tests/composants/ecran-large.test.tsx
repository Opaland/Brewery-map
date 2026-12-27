// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { useLayoutEffect } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { useEcranLarge } from '../../src/crochets'

/**
 * S629 (#250) : la largeur lue au premier rendu restait pour toute la visite
 * si elle changeait avant l'abonnement, ou si le navigateur ne l'annonçait
 * pas. Ici la requête n'annonce jamais rien : le pire des cas.
 */
let large = false
beforeEach(() => {
  large = false
  window.matchMedia = ((q: string) => ({ get matches() { return large }, media: q, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia
})
afterEach(() => {
  cleanup()
})

function Ecran({ pendant }: { pendant?: () => void }) {
  const ordinateur = useEcranLarge()
  // Après le rendu, avant l'abonnement.
  useLayoutEffect(() => {
    pendant?.()
  }, [pendant])
  return <p>{ordinateur ? 'ordinateur' : 'téléphone'}</p>
}

describe('useEcranLarge', () => {
  it('CA1 : une largeur changée entre le rendu et l’abonnement est suivie', () => {
    render(<Ecran pendant={() => { large = true }} />)
    expect(screen.getByText('ordinateur')).toBeTruthy()
  })

  it('CA2 : une requête muette, le redimensionnement suffit, dans les deux sens', () => {
    render(<Ecran />)
    expect(screen.getByText('téléphone')).toBeTruthy()
    for (const [vers, dit] of [[true, 'ordinateur'], [false, 'téléphone']] as const) {
      large = vers
      act(() => { window.dispatchEvent(new Event('resize')) })
      expect(screen.getByText(dit)).toBeTruthy()
    }
  })
})
