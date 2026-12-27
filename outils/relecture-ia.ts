/**
 * S403 (#328), partie 1 — La catégorie des « À confirmer », proposée par Claude.
 *
 *   npx tsx outils/relecture-ia.ts                       rédige (date du jour)
 *   npx tsx outils/relecture-ia.ts --valider <fichier>   vérifie un fichier proposé
 *   npx tsx outils/relecture-ia.ts lot <fichier>         en tire le lot de curation
 *
 * Écrit `curation/ia/relecture-a-confirmer-AAAA-MM-JJ.json`, jamais `data/`. Sans
 * clé `ANTHROPIC_API_KEY`, s'arrête sans erreur en disant où l'ajouter. Ce
 * qui part chez Anthropic : le nom, la commune, la note et les liens publics
 * des fiches à relire ; aucune position, aucune donnée de personne. Les pages
 * sont lues par Anthropic (outil `web_fetch`), sur les sites de la fiche.
 *
 * Le lot (`curation/ia-relecture-AAAA-MM-JJ.json`) se relit ensuite par
 * `outils/curation.ts controler`, sur la page source de chaque proposition.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fichesARelire, hotesPartages, refusRetenus, nomDuLotDeRelecture, type FichierDeRelecture } from '../src/core/relecture-ia'
import { validerBrasseries } from '../src/core/schema'
import { cleDisponible, clientClaude, messageSansCle } from './claude'
import { dateDuLancement } from './date-ia'
import { lireRefus } from './refus-ia'
import { proposerCategories } from './relecture-ia-redaction'
import { validerRelecture } from './validateurs-ia'

const CHEMIN = /^curation\/ia\/relecture-a-confirmer-(\d{4}-\d{2}-\d{2})\.json$/
const args = process.argv.slice(2)

function cheminVerifie(chemin: string | undefined): string {
  if (chemin === undefined || !CHEMIN.test(chemin)) {
    console.error('Chemin refusé : seul curation/ia/relecture-a-confirmer-AAAA-MM-JJ.json est accepté.')
    process.exit(1)
  }
  const erreurs = validerRelecture(chemin)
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
  const fichier = JSON.parse(readFileSync(chemin, 'utf8')) as FichierDeRelecture
  const sortie = `curation/${nomDuLotDeRelecture(fichier.date)}.json`
  if (existsSync(sortie)) {
    console.error(`${sortie} existe déjà : rien n’est écrasé.`)
    process.exit(1)
  }
  // S451 : un passage qui n'a que des refus les garde, sans lot à relire.
  if (fichier.lot.propositions.length === 0) {
    console.log('Aucune catégorie proposée : pas de lot, les refus restent dans le fichier.')
    process.exit(0)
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
const fiches = fichesARelire(v.brasseries, undefined, lireRefus('categories'))
if (fiches.length === 0) {
  console.log('Aucune fiche « À confirmer » à relire : rien n’est demandé.')
  process.exit(0)
}

const date = dateDuLancement()
if (existsSync(`curation/ia/relecture-a-confirmer-${date}.json`)) {
  console.error(`curation/ia/relecture-a-confirmer-${date}.json existe déjà : rien n’est demandé ni écrasé.`)
  process.exit(1)
}
// Le seul point d'appel, plafonné (S387, AGENTS.md §13).
const r = await proposerCategories(clientClaude(), fiches, date, hotesPartages(v.brasseries))
const fichier: FichierDeRelecture = {
  date,
  modele: r.modele,
  usage: r.usage,
  lot: { lot: nomDuLotDeRelecture(date), propositions: r.propositions },
  refus: r.refus,
}
const chemin = `curation/ia/relecture-a-confirmer-${date}.json`
if (r.propositions.length === 0 && refusRetenus(r.refus).length === 0) {
  // Rien à relire ni à retenir : aucun fichier, donc aucune PR.
  console.log(`Aucune catégorie proposée (${String(r.refus.length)} refus, environ ${String(r.usage.coutUsd)} $) :`)
  for (const x of r.refus) console.log(`- ${x.n} : ${x.raison}`)
  process.exit(0)
}
mkdirSync('curation/ia', { recursive: true })
writeFileSync(chemin, `${JSON.stringify(fichier, null, 2)}\n`)
console.log(
  `Écrit : ${chemin} — ${String(r.propositions.length)} catégories proposées, ${String(r.refus.length)} refus, ` +
    `${String(r.usage.requetes)} requêtes, environ ${String(r.usage.coutUsd)} $.`,
)
