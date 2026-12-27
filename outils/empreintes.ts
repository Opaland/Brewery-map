/**
 * S722 (#277) : les empreintes de ce qui part sur GitHub Pages. `SHA256SUMS`
 * au format de `sha256sum -c`, et `build.json` qui dit de quel commit et de
 * quel run la page vient. Lancé après le build : le service worker est réécrit
 * à sa fin, et c'est ce qui est servi qui compte.
 *
 *     npx tsx outils/empreintes.ts dist
 */
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

export const SOMMES = 'SHA256SUMS'
export const BUILD = 'build.json'

export const sha256 = (contenu: Buffer | string): string => createHash('sha256').update(contenu).digest('hex')

export interface Origine {
  commit: string
  date: string
  run: string
}

export function ecrireEmpreintes(dossier: string, origine: Origine): void {
  const fichiers = readdirSync(dossier, { recursive: true, encoding: 'utf8' })
    .filter((f) => statSync(join(dossier, f)).isFile())
    .map((f) => relative(dossier, join(dossier, f)).split(sep).join('/'))
    .filter((f) => f !== SOMMES && f !== BUILD)
    .sort()
  const sommes = fichiers.map((f) => `${sha256(readFileSync(join(dossier, f)))}  ${f}\n`).join('')
  writeFileSync(join(dossier, SOMMES), sommes)
  writeFileSync(join(dossier, BUILD), `${JSON.stringify({ ...origine, sha256sums: sha256(sommes) }, null, 2)}\n`)
}

if (process.argv[1].endsWith('empreintes.ts')) {
  const commit = process.env['GITHUB_SHA'] ?? ''
  // Sans commit, `build.json` ne dirait rien : mieux vaut arrêter la publication.
  if (commit === '') throw new Error('GITHUB_SHA vide')
  ecrireEmpreintes(process.argv[2] ?? 'dist', { commit, date: new Date().toISOString(), run: process.env['GITHUB_RUN_ID'] ?? '' })
}
