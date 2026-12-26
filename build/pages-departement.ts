import { readFile } from 'node:fs/promises'
import path from 'node:path'
import type { Plugin } from 'vite'
import { pagesStatiques } from '../src/core/pages-departement.ts'
import { validerBrasseries } from '../src/core/schema.ts'

/**
 * Écrit dans `dist/` les pages par département, leur sommaire, leur feuille
 * de style et `sitemap.xml` (S411, `src/core/pages-departement.ts`).
 *
 * Le fichier est relu et validé ici : ces pages ne passent pas par l'import
 * que garde `validerDonnees`, et un contrôle vit là où l'action se produit
 * (§6quater). Une ligne invalide fait échouer le build.
 *
 * Elles ne sont pas précachées (`build/precache-sw.ts` nomme ses fichiers
 * un à un) : elles servent à arriver, pas à rester hors ligne.
 */
export function pagesDepartement(fichier = 'data/breweries.json'): Plugin {
  return {
    name: 'mousse-pages-departement',
    apply: 'build',
    async generateBundle() {
      const verdict = validerBrasseries(JSON.parse(await readFile(path.resolve(fichier), 'utf-8')))
      if (!verdict.ok) {
        this.error(`${fichier} : ${String(verdict.erreurs.length)} erreur(s) de schéma\n  ${verdict.erreurs.slice(0, 20).join('\n  ')}`)
      }
      for (const page of pagesStatiques(verdict.brasseries)) {
        this.emitFile({ type: 'asset', fileName: page.chemin, source: page.contenu })
      }
    },
  }
}
