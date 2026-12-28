/**
 * S387 (#331) : valide un fichier écrit par l'IA par le validateur de son
 * genre (`outils/validateurs-ia.ts`) ; le workflow qui propose la PR passe
 * par ici, comme le test de la porte : une seule liste (§4ter).
 *
 *   npx tsx outils/valider-ia.ts curation/ia/<fichier>.json
 *   npx tsx outils/valider-ia.ts --ajoutes origin/main   (CI de PR, S729)
 */
import { basename } from 'node:path'
import { motsAjoutesPerimes, VALIDATEURS_IA } from './validateurs-ia'

const chemin = process.argv[2] ?? ''
if (chemin === '--ajoutes') {
  const perimes = motsAjoutesPerimes(process.argv[3] ?? 'origin/main')
  if (perimes.length > 0) {
    console.error(`Mot du mois à refaire : ${perimes.join(' ; ')}. Le dépôt a changé depuis sa rédaction : relancer le workflow « mot du mois » (un appel à Claude).`)
    process.exit(1)
  }
  console.log('Aucun mot du mois ajouté à refaire.')
  process.exit(0)
}
if (!/^curation\/ia\/[a-z0-9-]+\.json$/.test(chemin)) {
  console.error('Chemin refusé : seul curation/ia/<nom>.json est accepté.')
  process.exit(1)
}
const v = VALIDATEURS_IA.find((x) => x.motif.test(basename(chemin)))
if (v === undefined) {
  console.error(`Aucun validateur pour ${chemin} : un genre de sortie s'ajoute avec le sien (outils/validateurs-ia.ts).`)
  process.exit(1)
}
const erreurs = v.valider(chemin)
if (erreurs.length > 0) {
  console.error(`Fichier invalide : ${erreurs.join(' ; ')}`)
  process.exit(1)
}
console.log(`Fichier valide : ${chemin}`)
