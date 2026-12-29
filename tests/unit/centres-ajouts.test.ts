import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { TSX_CLI } from '../../outils/tsx'

/** Lance l'outil sur un lot posé dans un dossier à part. */
function lancer(contenu: string): { code: number | null; dit: string; apres: string } {
  const racine = mkdtempSync(join(tmpdir(), 's789-'))
  try {
    mkdirSync(join(racine, 'curation'))
    const chemin = join(racine, 'curation/dep-99.json')
    writeFileSync(chemin, contenu)
    const r = spawnSync(process.execPath, [TSX_CLI, resolve('outils/centres-ajouts.ts'), '99'], { cwd: racine, encoding: 'utf8' })
    return { code: r.status, dit: r.stderr, apres: readFileSync(chemin, 'utf8') }
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
}

/** S789 (#619) : un lot écrit par des agents se lit par son schéma, avant toute requête. */
describe('outils/centres-ajouts.ts', () => {
  it('refuse un lot invalide en nommant le champ, sans une requête ni une écriture', () => {
    // La précision « commune » enverrait au géocodeur un nom qui n'en est pas un.
    const brut = JSON.stringify({ lot: 'essai', propositions: [], ajouts: [{ fiche: { n: 'Essai', c: 12, coordPrecision: 'commune' }, sources: [] }] })
    const r = lancer(brut)
    expect(r.code).toBe(1)
    expect(r.dit).toContain('curation/dep-99.json invalide')
    expect(r.dit).toContain('ajouts.0.fiche.c')
    expect(r.dit).not.toContain('Requêtes envoyées')
    expect(r.apres).toBe(brut)
  }, 20_000)

  it('un lot valide sans rien à placer passe, à l’identique', () => {
    const brut = `${JSON.stringify({ lot: 'essai', propositions: [] }, null, 1)}\n`
    const r = lancer(brut)
    expect(r.dit).toBe('')
    expect(r.code).toBe(0)
    expect(r.apres).toBe(brut)
  }, 20_000)
})
