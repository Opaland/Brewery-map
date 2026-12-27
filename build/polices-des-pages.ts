import type { Plugin } from 'vite'

/**
 * La police des titres sur les pages publiques (S607, #470). Le build hache le
 * nom du fichier de Fraunces ; cette feuille, au nom fixe, le retrouve pour
 * les pages, qui n'ont pas de script. Le même fichier que l'application.
 */
export function feuilleDesPolices(fichiers: readonly string[]): string {
  const trouves = fichiers.filter((f) => /(?:^|\/)fraunces-[^/]*\.woff2$/.test(f))
  if (trouves.length !== 1) throw new Error(`mousse-polices-des-pages : un seul fichier Fraunces attendu, ${String(trouves.length)} trouvé(s).`)
  return `@font-face { font-family: 'Fraunces Variable'; font-style: normal; font-weight: 100 900; font-display: swap; src: url('${trouves.join('')}') format('woff2'); }\n`
}

export function policesDesPages(): Plugin {
  return {
    name: 'mousse-polices-des-pages',
    apply: 'build',
    generateBundle(_options, bundle) {
      this.emitFile({ type: 'asset', fileName: 'polices.css', source: feuilleDesPolices(Object.keys(bundle)) })
    },
  }
}
