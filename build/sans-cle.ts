import type { Plugin } from 'vite'

/**
 * S387 (#331, absorbe #321) : la clé d'API d'Anthropic n'entre jamais dans la
 * page (AGENTS.md §13). Le build refuse tout fichier publié qui contient un
 * morceau de clé, son nom ou l'adresse de l'API : la garde vit là où
 * l'action se produit (§6quater).
 */
const MOTIFS = ['sk-ant-', 'api.anthropic.com', 'ANTHROPIC_API_KEY'] as const

export function fuitesDeCle(texte: string): string[] {
  return MOTIFS.filter((m) => texte.includes(m))
}

export function sansCle(): Plugin {
  return {
    name: 'mousse-sans-cle',
    apply: 'build',
    generateBundle(_options, bundle) {
      for (const [nom, sortie] of Object.entries(bundle)) {
        const texte = sortie.type === 'chunk' ? sortie.code : typeof sortie.source === 'string' ? sortie.source : Buffer.from(sortie.source).toString('utf8')
        const f = fuitesDeCle(texte)
        if (f.length > 0) this.error(`${nom} contient ${f.join(', ')} : la clé d'API n'entre jamais dans la page (AGENTS.md §13).`)
      }
    },
  }
}
