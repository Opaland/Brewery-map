import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { Plugin } from 'vite'
import { motDuMoisPublie } from '../src/core/mot-du-mois.ts'

/**
 * S381 (#324) : `virtual:mot-du-mois` rend le dernier mot du mois accepté,
 * lu dans `curation/ia/` au build. La page ne lit qu'un fichier du dépôt,
 * jamais l'API (AGENTS.md §13) ; seuls le mois, la date de rédaction et le
 * texte y entrent (`motDuMoisPublie`).
 */
const ID = 'virtual:mot-du-mois'
const RESOLU = `\0${ID}`
const MOTIF = /^mot-du-mois-.*\.json$/

/** Le code du module, pour un dossier donné (testé sans Vite). */
export function moduleDuMotDuMois(dossier: string): string {
  const noms = existsSync(dossier) ? readdirSync(dossier).filter((n) => MOTIF.test(n)) : []
  const lire = (nom: string): unknown => {
    try {
      return JSON.parse(readFileSync(join(dossier, nom), 'utf8')) as unknown
    } catch (e) {
      throw new Error(`${nom} : JSON illisible (${(e as Error).message})`, { cause: e })
    }
  }
  const mot = motDuMoisPublie(noms.map((nom) => ({ nom, contenu: lire(nom) })))
  return `export default ${JSON.stringify(mot)}`
}

export function motDuMois(): Plugin {
  let dossier = 'curation/ia'
  return {
    name: 'mousse-mot-du-mois',
    configResolved(config) {
      dossier = resolve(config.root, 'curation/ia')
    },
    resolveId(id) {
      return id === ID ? RESOLU : null
    },
    load(id) {
      if (id !== RESOLU) return null
      if (existsSync(dossier)) {
        this.addWatchFile(dossier)
        for (const n of readdirSync(dossier)) if (MOTIF.test(n)) this.addWatchFile(join(dossier, n))
      }
      return moduleDuMotDuMois(dossier)
    },
  }
}
