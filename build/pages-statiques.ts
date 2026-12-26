import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { Plugin } from 'vite'
import { toutesLesPages } from '../src/core/pages.ts'
import { validerBrasseries } from '../src/core/schema.ts'

/**
 * Écrit dans `dist/` une page par brasserie (`b/<id>/`), une par département
 * (`d/<code>/`), leur sommaire et `sitemap.xml` (S411, #380), à partir de
 * `data/breweries.json` seulement : la couche OpenStreetMap, non vérifiée,
 * n'a pas de page.
 *
 * Après le bundle, et hors du précache : `build/precache-sw.ts` nomme ses
 * fichiers un par un, ces pages n'y sont pas, et le premier écran ne les
 * charge pas. Deux noms qui donneraient la même adresse arrêtent le build
 * (`identifiants`, §6quater).
 */
export function pagesStatiques(): Plugin {
  return {
    name: 'mousse-pages-statiques',
    apply: 'build',
    async closeBundle() {
      const r = validerBrasseries(JSON.parse(await readFile(path.resolve('data/breweries.json'), 'utf8')))
      if (!r.ok) throw new Error('mousse-pages-statiques : data/breweries.json invalide')
      const dist = path.resolve('dist')
      const { fichiers } = toutesLesPages(r.brasseries)
      for (const [chemin, contenu] of fichiers) {
        const cible = path.join(dist, chemin)
        await mkdir(path.dirname(cible), { recursive: true })
        await writeFile(cible, contenu)
      }
    },
  }
}
