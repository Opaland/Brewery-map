import { readFile } from 'node:fs/promises'
import path from 'node:path'
import type { Plugin } from 'vite'
import { nouveautesDuDepot } from './nouveautes.ts'
import { DOSSIER_DE_LA_COUVERTURE, pageDeCouverture } from '../src/core/couverture.ts'
import { fichiersDesDonnees } from '../src/core/donnees-ouvertes.ts'
import { fichierLlms } from '../src/core/llms.ts'
import { pageHorsLigne, pageIntrouvable, pagesDeBrasseries, pagesReunies } from '../src/core/pages.ts'
import type { Brasserie } from '../src/core/schema.ts'

/**
 * Écrit une page par brasserie (`brasseries/<id>/`, S411, #380), à partir de
 * `data/breweries.json` seulement : la couche OpenStreetMap, non vérifiée,
 * n'a pas de page. Les pages par département et le plan du site, qui les
 * nomme toutes, viennent de `build/pages-departements.ts` (S432).
 *
 * Hors du précache : `build/precache-sw.ts` nomme ses fichiers un par un,
 * ces pages n'y sont pas (sauf le repli hors ligne, S803), et le premier écran ne les charge pas. L'adresse
 * est l'`id` figé de la fiche (S492) ; une fiche sans `id` arrête le build
 * (§6quater).
 */
export function pagesStatiques(reunies = 'curation/pages-reunies.json'): Plugin {
  return {
    name: 'mousse-pages-statiques',
    apply: 'build',
    async generateBundle() {
      // Le même fichier que l'application, que `validerDonnees` a déjà fait
      // échouer s'il était invalide (§6quater).
      const fiches = JSON.parse(await readFile(path.resolve('data/breweries.json'), 'utf8')) as Brasserie[]
      for (const page of pagesDeBrasseries(fiches)) this.emitFile({ type: 'asset', fileName: page.chemin, source: page.contenu })
      // Les adresses des fiches réunies à une autre (S816, #654).
      const table = JSON.parse(await readFile(path.resolve(reunies), 'utf8')) as Record<string, string>
      for (const page of pagesReunies(table, fiches)) this.emitFile({ type: 'asset', fileName: page.chemin, source: page.contenu })
      for (const page of [pageIntrouvable(), pageHorsLigne()]) this.emitFile({ type: 'asset', fileName: page.chemin, source: page.contenu })
      // Les données ouvertes (S408, #377) : trois fichiers et leur page, hors du précache eux aussi.
      for (const f of fichiersDesDonnees(fiches)) this.emitFile({ type: 'asset', fileName: f.chemin, source: f.contenu })
      // Le plan pour les assistants (S752).
      const llms = fichierLlms()
      this.emitFile({ type: 'asset', fileName: llms.chemin, source: llms.contenu })
      // La couverture par département (S406, #375).
      this.emitFile({ type: 'asset', fileName: `${DOSSIER_DE_LA_COUVERTURE}/index.html`, source: pageDeCouverture(fiches) })
      // Les nouveautés du mois, par région (S617, #49).
      for (const page of nouveautesDuDepot(fiches)) this.emitFile({ type: 'asset', fileName: page.chemin, source: page.contenu })
    },
  }
}
