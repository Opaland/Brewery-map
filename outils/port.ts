import { createHash } from 'node:crypto'
import { statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/** Le port du clone principal et de la CI (S302). */
export const PORT_PRINCIPAL = 4317

/**
 * Le port local d'un dossier (S789, #619). Deux arbres de travail sur un
 * seul port : Playwright réutilisait le serveur de l'autre et testait son
 * `dist/`. Dans un arbre de travail (`git worktree`), `.git` est un fichier ;
 * son port se tire alors de son chemin, le même à chaque lancement.
 *
 * De 14317 à 24316, au jugé (AGENTS.md §2) : au-dessus des ports que prennent
 * les outils de développement, sous ceux que Linux donne aux connexions
 * sortantes (32768). Deux arbres au même port restent possibles, une fois sur
 * dix mille : `tests/e2e/dist-a-jour.ts` refuse alors de tester l'autre.
 */
export function portDe(racine: string): number {
  if (statSync(`${racine}/.git`, { throwIfNoEntry: false })?.isFile() !== true) return PORT_PRINCIPAL
  return 14_317 + (createHash('sha256').update(racine).digest().readUInt32BE(0) % 10_000)
}

/** Le port de ce dossier-ci, d'où que la commande soit lancée. */
export const PORT_LOCAL = portDe(fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, ''))

/** L'application servie par `npm run preview`, sans barre finale. */
export const ADRESSE_LOCALE = `http://localhost:${String(PORT_LOCAL)}`
