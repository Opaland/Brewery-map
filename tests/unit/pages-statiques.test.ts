import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { pagesStatiques } from '../../build/pages-statiques'
import type { Brasserie } from '../../src/core/schema'
import fiches from '../../data/breweries.json'

/** S816 CA1 : le build publie les redirections de `curation/pages-reunies.json`. */
it('le build écrit la page de l’ancienne adresse', async () => {
  const dossier = mkdtempSync(join(tmpdir(), 'reunies-'))
  const table = join(dossier, 'pages-reunies.json')
  const cible = (fiches as Brasserie[])[0]?.id ?? ''
  writeFileSync(table, JSON.stringify({ 'une-ancienne': cible }))
  const ecrits: string[] = []
  const greffon = pagesStatiques(table)
  const generer = greffon.generateBundle as unknown as (this: { emitFile: (f: { fileName: string }) => void }) => Promise<void>
  await generer.call({ emitFile: (f) => ecrits.push(f.fileName) })
  rmSync(dossier, { recursive: true, force: true })
  expect(ecrits).toContain('brasseries/une-ancienne/index.html')
}, 30_000)
