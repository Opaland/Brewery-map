import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { PORT_PRINCIPAL, portDe } from '../../outils/port'
import configPlaywright from '../../playwright.config'
import configVite from '../../vite.config'

/**
 * S302 (W8) : le 19/10, sur le PC fixe, `vite preview` de Sentiers (dépôt
 * frère) tenait déjà le port par défaut de Vite, 4173. Playwright, qui
 * réutilise un serveur déjà lancé hors CI, a testé Sentiers : 209 e2e rouges
 * sur 222, pour rien. Mousse de Poche sert donc sur un port à elle, et
 * `strictPort` refuse de démarrer ailleurs plutôt que de glisser au port
 * suivant. S789 (#619) : chaque arbre de travail a le sien, écrit une seule
 * fois, dans `outils/port.ts`.
 */
describe('le port local', () => {
  const racine = mkdtempSync(join(tmpdir(), 's789-port-'))
  afterAll(() => {
    rmSync(racine, { recursive: true, force: true })
  })
  /** Un dossier dont `.git` est celui d'un clone (dossier) ou d'un arbre de travail (fichier). */
  const arbre = (nom: string, git: 'clone' | 'arbre' | 'rien') => {
    const d = join(racine, nom)
    mkdirSync(d)
    if (git === 'clone') mkdirSync(join(d, '.git'))
    if (git === 'arbre') writeFileSync(join(d, '.git'), `gitdir: /ailleurs/${nom}\n`)
    return d
  }

  it('4317 pour le clone principal, la CI et une copie sans git', () => {
    expect(PORT_PRINCIPAL).toBe(4317)
    expect(portDe(arbre('clone', 'clone'))).toBe(4317)
    expect(portDe(arbre('copie', 'rien'))).toBe(4317)
  })

  it('un arbre de travail a le sien, toujours le même, hors des ports réservés et éphémères', () => {
    const [a, b] = [arbre('lot-a', 'arbre'), arbre('lot-b', 'arbre')]
    expect(portDe(a)).toBe(portDe(a))
    expect(portDe(a)).not.toBe(portDe(b))
    for (const port of [portDe(a), portDe(b)]) {
      expect(port).toBeGreaterThanOrEqual(14_317)
      expect(port).toBeLessThan(24_317)
    }
  })

  it('l’aperçu le prend et refuse de démarrer s’il est pris ; Playwright vise le même', () => {
    const ici = portDe(process.cwd())
    expect(configVite.preview).toMatchObject({ port: ici, strictPort: true })
    expect(configPlaywright.use?.baseURL).toBe(`http://localhost:${String(ici)}`)
    expect(configPlaywright.webServer).toMatchObject({ command: 'npm run preview', url: `http://localhost:${String(ici)}` })
  })

  it('nulle part ailleurs un port écrit en dur', () => {
    const ecrits = execFileSync(
      'git',
      ['grep', '-n', '--untracked', '-E', 'localhost:[0-9]+|--port', '--', 'outils', 'tests', 'src', 'playwright.config.ts', 'vite.config.ts', 'package.json', ':!tests/unit/port-local.test.ts'],
      { encoding: 'utf8' },
    )
      .split('\n')
      .filter((l) => l !== '' && !/^[^:]+:\d+:\s*(\*|\/\/)/.test(l))
    expect(ecrits).toEqual([])
  })
})
