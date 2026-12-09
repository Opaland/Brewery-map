/**
 * S380 — Le mot du mois, rédigé par Claude, proposé à Cédric.
 *
 *   npx tsx outils/mot-du-mois.ts [AAAA-MM]          rédige (mois courant par défaut)
 *   npx tsx outils/mot-du-mois.ts --valider <fichier> vérifie un fichier proposé
 *
 * Écrit `curation/ia/mot-du-mois-AAAA-MM.json`, jamais `data/`. Sans clé
 * `ANTHROPIC_API_KEY`, s'arrête sans erreur en disant où l'ajouter. Ce qui
 * part chez Anthropic : les faits agrégés du mois et des noms de brasseries
 * publics ; aucune position, aucune donnée de personne.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { faitsDuMois, motDuMoisSchema, type FicheDuMois, type MotDuMois } from '../src/core/mot-du-mois'
import { NOUVEAUTES } from '../src/core/nouveautes'
import { cleDisponible, clientClaude, messageSansCle } from './claude'
import { rediger } from './mot-du-mois-redaction'
import { validerMotDuMois } from './validateurs-ia'

const args = process.argv.slice(2)

if (args[0] === '--valider') {
  // Le validateur partagé (S387, outils/validateurs-ia.ts) : même liste que la porte.
  const chemin = args[1]
  if (!chemin || !/^curation\/ia\/mot-du-mois-\d{4}-\d{2}\.json$/.test(chemin)) {
    console.error('Chemin refusé : seul curation/ia/mot-du-mois-AAAA-MM.json est accepté.')
    process.exit(1)
  }
  const erreurs = validerMotDuMois(chemin)
  if (erreurs.length > 0) {
    console.error(`Fichier invalide : ${erreurs.join(' ; ')}`)
    process.exit(1)
  }
  console.log(`Fichier valide : ${chemin}`)
  process.exit(0)
}

const mois = args[0] ?? new Date().toISOString().slice(0, 7)
if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mois)) {
  console.error(`Mois illisible : « ${mois} » (attendu AAAA-MM).`)
  process.exit(1)
}

if (!cleDisponible()) {
  console.log(messageSansCle())
  process.exit(0)
}

const fiches = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as FicheDuMois[]
const faits = faitsDuMois(fiches, NOUVEAUTES, mois)
if (faits.nouveautes.length === 0 && faits.fichesDuMoisEnTout === 0) {
  console.log(`Rien de neuf en ${mois} : aucun mot du mois.`)
  process.exit(0)
}

// Le seul point d'appel, plafonné (S387, AGENTS.md §13).
const resultat = await rediger(clientClaude(), faits, fiches)

if (resultat.statut === 'refus') {
  console.log(`Le modèle a décliné (catégorie : ${resultat.raison}) : rien n’est écrit.`)
  process.exit(0)
}

// S409 : un registre encore refusé après la réécriture n'est pas écrit ; le run
// échoue, visiblement (revue adverse). Le journal est public : un compte, pas le texte.
if (resultat.registreRestant.length > 0) {
  console.error(
    `Grille « Loi Évin » : ${resultat.registreRestant.length} défaut(s) restant(s) après la réécriture ; rien n’est écrit ` +
      `(${resultat.usage.requetes} requête(s), environ ${resultat.usage.coutUsd} $).`,
  )
  process.exit(1)
}

const fichier: MotDuMois = motDuMoisSchema.parse({
  mois,
  genereLe: new Date().toISOString(),
  modele: resultat.modele,
  redigePar: 'IA (Claude), relu par Cédric avant toute publication',
  texte: resultat.texte,
  verifie: resultat.verifie,
  ecartsRestants: resultat.ecartsRestants,
  faits,
  usage: resultat.usage,
})
mkdirSync('curation/ia', { recursive: true })
const chemin = `curation/ia/mot-du-mois-${mois}.json`
writeFileSync(chemin, `${JSON.stringify(fichier, null, 2)}\n`)
// Le journal du run est public : des comptes, pas le texte.
console.log(
  `${chemin} écrit : ${fichier.verifie ? 'vérifié' : 'NON vérifié (écarts restants)'}, ` +
    `${fichier.usage.requetes} requête(s), environ ${fichier.usage.coutUsd} $.`,
)
