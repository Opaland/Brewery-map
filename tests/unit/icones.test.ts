import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * S398 (#348, D9) : les icônes sont dessinées par `src/Icone.tsx`, plus par la
 * police du téléphone. Aucun glyphe de geste ne reste dans `src/`, textes
 * traduits compris.
 */
const GLYPHES = /[★☆✎✓✔]/u

function fichiers(dossier: string): string[] {
  return readdirSync(dossier, { withFileTypes: true }).flatMap((e) => {
    const chemin = join(dossier, e.name)
    if (e.isDirectory()) return fichiers(chemin)
    return /\.(tsx?|css|html)$/.test(e.name) ? [chemin] : []
  })
}

describe('icônes (S398)', () => {
  it('aucun glyphe ★ ☆ ✎ ✓ dans src/ (CSS compris), index.html et le README', () => {
    const fautifs = [...fichiers('src'), 'index.html', 'README.md'].flatMap((f) =>
      readFileSync(f, 'utf8')
        .split('\n')
        .map((ligne, i) => (GLYPHES.test(ligne) ? `${f}:${String(i + 1)}` : ''))
        .filter((x) => x !== ''),
    )
    expect(fautifs).toEqual([])
  })
})
