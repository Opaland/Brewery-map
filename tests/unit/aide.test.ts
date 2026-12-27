import { readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

/** S610 (CA5) : deux copies finiraient par se contredire (AGENTS.md §4ter). */
it('le texte de confidentialité n’est écrit que dans Confidentialite.tsx', () => {
  const avec = readdirSync('src').filter((f) => f.endsWith('.tsx') && readFileSync(`src/${f}`, 'utf8').includes('ce site n’envoie vos coordonnées à personne'))
  expect(avec).toEqual(['Confidentialite.tsx'])
})
