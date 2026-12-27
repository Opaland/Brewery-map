import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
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
  let serveur = false
  return {
    name: 'mousse-mot-du-mois',
    configResolved(config) {
      serveur = config.command === 'serve'
      dossier = resolve(config.root, 'curation/ia')
    },
    resolveId(id) {
      return id === ID ? RESOLU : null
    },
    load(id) {
      if (id !== RESOLU) return null
      // Pour `vite build --watch` seulement : au serveur, il empêchait le
      // rafraîchissement ci-dessous (test rouge avec).
      if (!serveur && existsSync(dossier)) {
        this.addWatchFile(dossier)
        for (const n of readdirSync(dossier)) if (MOTIF.test(n)) this.addWatchFile(join(dossier, n))
      }
      return moduleDuMotDuMois(dossier)
    },
    // En développement (S506, #442) : `addWatchFile` ne suffit pas pour un
    // module virtuel ; modifié, ajouté ou retiré, le mot ne changeait qu'au
    // redémarrage du serveur.
    configureServer(server) {
      const rafraichir = (fichier: string) => {
        if (dirname(fichier) !== dossier || !MOTIF.test(basename(fichier))) return
        const module = server.moduleGraph.getModuleById(RESOLU)
        if (module === undefined) return
        server.moduleGraph.invalidateModule(module)
        server.ws.send({ type: 'full-reload' })
      }
      server.watcher.add(dossier)
      for (const e of ['add', 'change', 'unlink'] as const) server.watcher.on(e, rafraichir)
    },
  }
}
