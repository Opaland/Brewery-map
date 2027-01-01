/**
 * S419 — l'arrêt de transport le plus proche de chaque fiche.
 *
 *   npx tsx outils/arrets.ts <…export-AAAA-MM-JJ.csv> [sortie] [fiches]
 *
 * L'export « Arrêts de transport en France » se prend à la main sur
 * data.gouv.fr (Licence Ouverte 2.0, quelques centaines de Mo) et ne va pas
 * dans le dépôt. Écrit `src/donnees-transport/arrets.json` : les seules fiches
 * qui ont un arrêt à 500 m ou moins (`src/core/arrets.ts`), et la date de
 * l'export lu. Aucune requête réseau ; n'écrit rien dans `data/`.
 */
import { closeSync, openSync, readFileSync, readSync, writeFileSync } from 'node:fs'
import { StringDecoder } from 'node:string_decoder'
import { type Arret, arretsLesPlusProches, dateDeLExport, lecteurDArrets } from '../src/core/arrets'
import type { Brasserie } from '../src/core/schema'

const [csv = '', sortie = 'src/donnees-transport/arrets.json', donnees = 'data/breweries.json'] = process.argv.slice(2)
if (csv === '') throw new Error('usage : npx tsx outils/arrets.ts <export-AAAA-MM-JJ.csv> [sortie] [fiches]')
const date = dateDeLExport(csv)

/** Les lignes d'un gros fichier, sans le charger en entier. */
function* lignes(chemin: string): Generator<string> {
  const fichier = openSync(chemin, 'r')
  const tampon = Buffer.alloc(1 << 20)
  const decodeur = new StringDecoder('utf8')
  let reste = ''
  try {
    for (let lus = readSync(fichier, tampon); lus > 0; lus = readSync(fichier, tampon)) {
      const morceaux = (reste + decodeur.write(tampon.subarray(0, lus))).split('\n')
      reste = morceaux.pop() ?? ''
      for (const m of morceaux) yield m.replace(/\r$/, '')
    }
    reste += decodeur.end()
    if (reste !== '') yield reste
  } finally {
    closeSync(fichier)
  }
}

function* arrets(chemin: string): Generator<Arret> {
  let lire: ReturnType<typeof lecteurDArrets> | undefined
  let enCours = ''
  for (const ligne of lignes(chemin)) {
    enCours = enCours === '' ? ligne : `${enCours}\n${ligne}`
    // Un nombre impair de guillemets : le champ continue à la ligne suivante.
    if (((enCours.match(/"/g)?.length ?? 0) & 1) === 1) continue
    if (lire === undefined) lire = lecteurDArrets(enCours)
    else {
      const a = lire(enCours)
      if (a !== undefined) yield a
    }
    enCours = ''
  }
  if (enCours !== '') throw new Error('export tronqué : un champ entre guillemets n’est pas refermé')
}

const fiches = arretsLesPlusProches(JSON.parse(readFileSync(donnees, 'utf8')) as Brasserie[], arrets(csv))
// Une fiche par ligne : un nouvel export se relit dans son diff.
const corps = Object.entries(fiches).map(([n, a]) => `    ${JSON.stringify(n)}: ${JSON.stringify(a)}`)
writeFileSync(sortie, `{\n  "export": ${JSON.stringify(date)},\n  "fiches": {\n${corps.join(',\n')}\n  }\n}\n`)
console.log(`${sortie} : export du ${date}, ${String(corps.length)} fiches avec un arrêt à 500 m ou moins.`)
