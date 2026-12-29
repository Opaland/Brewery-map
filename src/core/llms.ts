/**
 * S752 — `llms.txt` : pour un assistant à qui l'on demande les brasseries,
 * où lire les données sans extraire les pages. Ni fiche ni numéro ici : des
 * liens vers ce que le build écrit déjà (`tests/e2e/llms.spec.ts` les suit).
 * GitHub Pages sert le projet sous `/Brewery-map/` : le fichier est là, pas à
 * la racine du domaine.
 */
import { ATTRIBUTION, DOSSIER_DES_DONNEES, LICENCE } from './donnees-ouvertes.ts'
import { ADRESSE_PUBLIQUE, type PageEcrite } from './pages.ts'

const lien = (chemin: string, texte: string) => `- [${texte}](${ADRESSE_PUBLIQUE}${chemin})`

export function fichierLlms(): PageEcrite {
  return {
    chemin: 'llms.txt',
    contenu: [
      '# Mousse de Poche',
      '',
      '> Des brasseries artisanales en France (liste non exhaustive) : quand c’est établi, si l’on peut y acheter ou y boire, avec la source et la date de lecture quand la fiche les porte. « À confirmer » veut dire non établi.',
      '',
      '## Données',
      '',
      lien(`${DOSSIER_DES_DONNEES}/fiches.json`, 'Fiches vérifiées, JSON'),
      lien(`${DOSSIER_DES_DONNEES}/fiches.csv`, 'Fiches vérifiées, CSV'),
      lien(`${DOSSIER_DES_DONNEES}/fiches-csv.json`, 'Version, date, licence et colonnes du CSV'),
      lien(`${DOSSIER_DES_DONNEES}/fiches.geojson`, 'Fiches vérifiées, GeoJSON'),
      lien(`${DOSSIER_DES_DONNEES}/`, 'Ce que contiennent ces fichiers'),
      '',
      '## Pages',
      '',
      lien('departements/', 'Les brasseries par département'),
      '',
      '## Réutiliser',
      '',
      `Licence : ${LICENCE.nom} (${LICENCE.url}), contenu des fiches sous ${LICENCE.contenu}. Citer : ${ATTRIBUTION}.`,
      '« confiance : faible » : ce qu’on peut y faire est probable, pas établi par la source. Le dire aussi.',
      'Ne pas inventer un horaire ou une vente qu’une fiche ne dit pas.',
      '',
    ].join('\n'),
  }
}
