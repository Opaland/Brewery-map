// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import Aide from '../../src/Aide'
import { ENTREES_DAIDE } from '../../src/core/aide'
import { CATEGORIES } from '../../src/core/categories'

// jsdom n'a pas `showModal` : l'ouverture vraie se prouve à l'écran (tests/e2e/aide.spec.ts).
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  Element.prototype.scrollIntoView = vi.fn()
})
afterEach(cleanup)

describe('l’aide (S610, #345)', () => {
  it('CA4 : définit les cinq catégories, ni plus ni moins', () => {
    render(<Aide onFermer={vi.fn()} />)
    const termes = within(screen.getByTestId('aide-partie-categories')).getAllByRole('term').map((e) => e.textContent.trim())
    expect([...termes].sort()).toEqual(Object.values(CATEGORIES).sort())
    const sens = within(screen.getByTestId('aide-partie-categories')).getAllByRole('definition').map((e) => e.textContent)
    expect(new Set(sens).size).toBe(5)
  })

  it('CA2 : le focus va au titre de l’entrée demandée', () => {
    for (const entree of ENTREES_DAIDE) {
      render(<Aide entree={entree} onFermer={vi.fn()} />)
      expect(document.activeElement?.id).toBe(`aide-${entree}`)
      cleanup()
    }
  })
})
