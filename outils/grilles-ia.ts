/**
 * S402 (#327) — Les grilles d'horaires tirées des notes, proposées par Claude.
 *
 *   npx tsx outils/grilles-ia.ts                       rédige (date du jour)
 *   npx tsx outils/grilles-ia.ts --valider <fichier>   vérifie un fichier proposé
 *   npx tsx outils/grilles-ia.ts lot <fichier>         en tire le lot de curation
 *
 * Écrit `curation/ia/grilles-horaires-AAAA-MM-JJ.json`, jamais `data/`. Sans
 * clé `ANTHROPIC_API_KEY`, s'arrête sans erreur en disant où l'ajouter. Ce
 * qui part chez Anthropic : le nom, la catégorie, la note et les liens
 * publics des fiches à griller ; aucune position, aucune donnée de personne.
 *
 * Le lot (`curation/ia-grilles-AAAA-MM-JJ.json`) se relit ensuite par
 * `outils/curation.ts controler`, sur la page source de chaque bloc.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fichesAGriller, nomDuLotDeGrilles, type FichierDeGrilles } from '../src/core/grilles-ia'
import { validerBrasseries } from '../src/core/schema'
import { cleDisponible, clientClaude, messageSansCle } from './claude'
import { dateDuLancement } from './date-ia'
import { proposerGrilles } from './grilles-ia-redaction'
import { validerGrilles } from './validateurs-ia'

const CHEMIN = /^curation\/ia\/grilles-horaires-(\d{4}-\d{2}-\d{2})\.json$/
const args = process.argv.slice(2)

function cheminVerifie(chemin: string | undefined): string {
  if (chemin === undefined || !CHEMIN.test(chemin)) {
    console.error('Chemin refusé : seul curation/ia/grilles-horaires-AAAA-MM-JJ.json est accepté.')
    process.exit(1)
  }
  const erreurs = validerGrilles(chemin)
  if (erreurs.length > 0) {
    console.error(`Fichier invalide :\n${erreurs.join('\n')}`)
    process.exit(1)
  }
  return chemin
}

if (args[0] === '--valider') {
  console.log(`Fichier valide : ${cheminVerifie(args[1])}`)
  process.exit(0)
}

if (args[0] === 'lot') {
  const chemin = cheminVerifie(args[1])
  const fichier = JSON.parse(readFileSync(chemin, 'utf8')) as FichierDeGrilles
  const sortie = `curation/${nomDuLotDeGrilles(fichier.date)}.json`
  if (existsSync(sortie)) {
    console.error(`${sortie} existe déjà : rien n’est écrasé.`)
    process.exit(1)
  }
  writeFileSync(sortie, `${JSON.stringify(fichier.lot, null, 2)}\n`)
  console.log(`Lot écrit : ${sortie} (${String(fichier.lot.propositions.length)} propositions). Suite : npx tsx outils/curation.ts controler ${sortie}`)
  process.exit(0)
}

if (args.length > 0) {
  console.error(`Argument inconnu : ${args.join(' ')}`)
  process.exit(2)
}

if (!cleDisponible()) {
  console.log(messageSansCle())
  process.exit(0)
}

const v = validerBrasseries(JSON.parse(readFileSync('data/breweries.json', 'utf8')))
if (!v.ok) {
  console.error(`data/breweries.json est invalide :\n${v.erreurs.join('\n')}`)
  process.exit(1)
}
const fiches = fichesAGriller(v.brasseries)
if (fiches.length === 0) {
  console.log('Aucune fiche à griller : rien n’est demandé.')
  process.exit(0)
}

const date = dateDuLancement()
if (existsSync(`curation/ia/grilles-horaires-${date}.json`)) {
  console.error(`curation/ia/grilles-horaires-${date}.json existe déjà : rien n’est demandé ni écrasé.`)
  process.exit(1)
}
// Le seul point d'appel, plafonné (S387, AGENTS.md §13).
const r = await proposerGrilles(clientClaude(), fiches, date)
const fichier: FichierDeGrilles = {
  date,
  modele: r.modele,
  usage: r.usage,
  lot: { lot: nomDuLotDeGrilles(date), propositions: r.propositions },
  refus: r.refus,
}
const chemin = `curation/ia/grilles-horaires-${date}.json`
if (r.propositions.length === 0) {
  // Rien à relire : aucun fichier, donc aucune PR. Les refus restent dans le journal.
  console.log(`Aucune grille proposée (${String(r.refus.length)} refus, environ ${String(r.usage.coutUsd)} $) :`)
  for (const x of r.refus) console.log(`- ${x.n} : ${x.raison}`)
  process.exit(0)
}
mkdirSync('curation/ia', { recursive: true })
writeFileSync(chemin, `${JSON.stringify(fichier, null, 2)}\n`)
console.log(
  `Écrit : ${chemin} — ${String(r.propositions.length)} grilles proposées, ${String(r.refus.length)} refus, ` +
    `${String(r.usage.requetes)} requêtes, environ ${String(r.usage.coutUsd)} $.`,
)
