// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { MiseAJour } from '../../src/MiseAJour'
import { surveillerMiseAJour } from '../../src/nouvelleVersion'

// Une version qui attendait déjà s'annonce au « load », avant que l'écran
// n'écoute : aux ouvertures suivantes, le bandeau ne venait plus (S803).
it('une version annoncée avant l’écran se voit quand il arrive', () => {
  vi.stubGlobal('navigator', {
    onLine: true,
    serviceWorker: { controller: {}, addEventListener: vi.fn() },
  })
  surveillerMiseAJour({ waiting: {}, installing: null, addEventListener: vi.fn() } as unknown as ServiceWorkerRegistration)
  vi.unstubAllGlobals()
  render(<MiseAJour />)
  expect(screen.getByTestId('mise-a-jour')).toBeTruthy()
})
