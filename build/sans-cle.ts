import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import type { Plugin } from 'vite'

/**
 * S387 (#331, absorbe #321) : la clé d'API d'Anthropic n'entre jamais dans la
 * page (AGENTS.md §13). Une fois le build fini, chaque fichier publié de
 * `dist/` est relu, y compris ceux que Vite copie de `public/` sans les
 * passer par le bundle (revue adverse et Léa, S387) et le `sw.js` écrit par
 * un autre plugin : la garde vit là où l'action se produit (§6quater).
 */
const MOTIFS = ['sk-ant-', 'api.anthropic.com', 'ANTHROPIC_API_KEY'] as const
/** Les fichiers binaires (images, polices) ne portent pas de texte à relire. */
const BINAIRES = /\.(png|jpe?g|gif|webp|avif|ico|woff2?|ttf|otf|pbf)$/i

export function fuitesDeCle(texte: string): string[] {
  return MOTIFS.filter((m) => texte.includes(m))
}

/** Chaque fichier texte du dossier (récursif) qui contient une fuite, avec ce qu'il contient. */
export function fichiersAvecFuite(dossier: string): string[] {
  const fautifs: string[] = []
  const parcourir = (d: string) => {
    for (const nom of readdirSync(d)) {
      const chemin = join(d, nom)
      if (statSync(chemin).isDirectory()) parcourir(chemin)
      else if (!BINAIRES.test(nom)) {
        const f = fuitesDeCle(readFileSync(chemin, 'utf8'))
        if (f.length > 0) fautifs.push(`${relative(dossier, chemin)} (${f.join(', ')})`)
      }
    }
  }
  parcourir(dossier)
  return fautifs
}

export function sansCle(): Plugin {
  let dist = 'dist'
  let ecrit = false
  return {
    name: 'mousse-sans-cle',
    apply: 'build',
    // Après les autres plugins : le service worker est écrit à leur fermeture.
    enforce: 'post',
    configResolved(config) {
      dist = resolve(config.root, config.build.outDir)
    },
    buildStart() {
      ecrit = false
    },
    writeBundle() {
      ecrit = true
    },
    closeBundle: {
      order: 'post',
      handler() {
        // Un build qui a échoué avant d'écrire n'a rien publié : lire un
        // `dist/` absent remplaçait son message (S506, #442). Seulement dans
        // ce cas : un build qui a écrit et dont le dossier manque échoue,
        // la garde ne se tait jamais sur un doute (revue adverse).
        if (!ecrit && !existsSync(dist)) return
        const fautifs = fichiersAvecFuite(dist)
        if (fautifs.length > 0) throw new Error(`La clé d'API n'entre jamais dans la page (AGENTS.md §13) : ${fautifs.join(' ; ')}`)
      },
    },
  }
}
