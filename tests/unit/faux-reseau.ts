import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { TSX_CLI } from '../../outils/tsx'

/** Ce qu'une adresse répond ; la clé est l'adresse ou son début. Une adresse absente est injoignable. */
export type Pages = Record<string, { status?: number; texte: string }>

/**
 * S804 — un dossier jetable où lancer un outil sans réseau : `fetch` y est
 * remplacé avant tout le reste, dans l'outil comme dans ceux qu'il lance.
 */
export function dossierSansReseau(fichiers: Record<string, unknown>, pages: Pages) {
  const dossier = mkdtempSync(join(tmpdir(), 'outil-'))
  for (const [nom, contenu] of Object.entries(fichiers)) {
    const chemin = join(dossier, nom)
    mkdirSync(resolve(chemin, '..'), { recursive: true })
    writeFileSync(chemin, JSON.stringify(contenu))
  }
  // `campagne.ts` lance « outils/… » depuis le dossier courant.
  symlinkSync(resolve('outils'), join(dossier, 'outils'), 'junction')
  const faux = join(dossier, 'faux-fetch.mjs')
  writeFileSync(
    faux,
    `const pages = ${JSON.stringify(pages)}
globalThis.fetch = async (url) => {
  const cle = Object.keys(pages).filter((p) => String(url).startsWith(p)).sort((a, b) => b.length - a.length)[0]
  if (cle === undefined) throw new Error('hors du faux réseau : ' + url)
  return new Response(pages[cle].texte, { status: pages[cle].status ?? 200 })
}
`,
  )
  const env = { ...process.env, NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ''} --import=${pathToFileURL(faux).href}` }
  return {
    dossier,
    lancer: (outil: string, ...args: string[]) => {
      const r = spawnSync(process.execPath, [TSX_CLI, resolve('outils', outil), ...args], { cwd: dossier, encoding: 'utf8', env })
      return { code: r.status, sortie: r.stdout, erreurs: r.stderr }
    },
    effacer: () => {
      rmSync(dossier, { recursive: true, force: true })
    },
  }
}

/** Une vraie ligne, sans ce qu'un test pose lui-même. */
export function sansChamps(ligne: object, ...champs: string[]): Record<string, unknown> {
  return Object.fromEntries(Object.entries(ligne).filter(([k]) => !champs.includes(k)))
}
