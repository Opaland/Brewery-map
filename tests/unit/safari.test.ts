import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/** La porte lance Chromium, qui n'a pas ces défauts : on tient les lignes elles-mêmes (S503, #250). */
describe('S503 : ce que seul Safari montre', () => {
  it('la place dans la page n’est jamais rendue au navigateur, qui la fait sauter sur iPhone', () => {
    expect(readFileSync('src/App.tsx', 'utf8')).not.toMatch(/scrollRestoration\s*=\s*'auto'/)
  })

  it('sur ordinateur, les filtres repliés sont en bloc : une grille y serait coupée entre deux colonnes', () => {
    const css = readFileSync('src/index.css', 'utf8')
    expect(css).toMatch(/\.page \.plus-de-filtres-corps \{ display: block; \}/)
  })
})
