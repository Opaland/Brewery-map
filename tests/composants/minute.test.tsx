// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { useMinute } from '../../src/crochets'

function Heure({ id }: { id: string }) {
  return <span data-testid={id}>{useMinute().toISOString()}</span>
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-10-16T21:29:10Z'))
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

// S461 (revue adverse) : chaque composant avait sa minuterie, lancée à son
// montage. L'aperçu de la carte, monté après la liste, restait « ouvert »
// près d'une minute après que la ligne disait « fermé ».
test('deux composants montés à des moments différents lisent la même minute', () => {
  render(<Heure id="liste" />)
  // La carte arrive 40 s plus tard.
  act(() => {
    vi.advanceTimersByTime(40_000)
  })
  render(<Heure id="carte" />)
  expect(screen.getByTestId('carte').textContent).toBe(screen.getByTestId('liste').textContent)
  // Au tic de la liste (60 s après son montage), les deux changent ensemble.
  act(() => {
    vi.advanceTimersByTime(20_000)
  })
  expect(screen.getByTestId('liste').textContent).toBe('2026-10-16T21:30:10.000Z')
  expect(screen.getByTestId('carte').textContent).toBe('2026-10-16T21:30:10.000Z')
})
