import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { ecrireEmpreintes } from '../../outils/empreintes'

/** S722 (#277) : de quoi vérifier de l'extérieur ce que la page sert. */
const sha = (x: string) => createHash('sha256').update(x).digest('hex')
let dossier = ''
afterEach(() => {
  rmSync(dossier, { recursive: true, force: true })
})

describe('ecrireEmpreintes', () => {
  it('nomme chaque fichier au format de sha256sum, et build.json dit d’où il vient', () => {
    dossier = mkdtempSync(join(tmpdir(), 'empreintes-'))
    mkdirSync(join(dossier, 'assets'))
    writeFileSync(join(dossier, 'index.html'), 'accueil')
    writeFileSync(join(dossier, 'assets', 'a.js'), 'script')
    ecrireEmpreintes(dossier, { commit: 'abc123', date: '2026-12-27T22:00:00Z', run: '7' })
    const sommes = readFileSync(join(dossier, 'SHA256SUMS'), 'utf8')
    expect(sommes).toBe(`${sha('script')}  assets/a.js\n${sha('accueil')}  index.html\n`)
    expect(JSON.parse(readFileSync(join(dossier, 'build.json'), 'utf8'))).toEqual({ commit: 'abc123', date: '2026-12-27T22:00:00Z', run: '7', sha256sums: sha(sommes) })
    // Relancé, il ne se compte pas lui-même.
    ecrireEmpreintes(dossier, { commit: 'abc123', date: '2026-12-27T22:00:00Z', run: '7' })
    expect(readFileSync(join(dossier, 'SHA256SUMS'), 'utf8')).toBe(sommes)
  })
})
