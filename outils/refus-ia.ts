/**
 * Les refus des passages précédents (S451, #425) : les fichiers de relecture
 * de `curation/ia/`, et l'historique de `curation/refus-ia/` pour le
 * lancement du 25/12, qui n'avait écrit aucun fichier.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { datesDeRefus } from '../src/core/relecture-ia'

const DOSSIERS = { categories: /^relecture-a-confirmer-\d{4}-\d{2}-\d{2}\.json$/, bieres: /^bieres-\d{4}-\d{2}-\d{2}\.json$/ } as const

type Passage = Parameters<typeof datesDeRefus>[0][number]

export function lireRefus(genre: keyof typeof DOSSIERS, racine = '.'): Map<string, string> {
  const lire = (dossier: string, motif: RegExp): Passage[] =>
    existsSync(`${racine}/${dossier}`)
      ? readdirSync(`${racine}/${dossier}`)
          .filter((f) => motif.test(f))
          .map((f) => JSON.parse(readFileSync(`${racine}/${dossier}/${f}`, 'utf8')) as Passage)
      : []
  return datesDeRefus([...lire('curation/ia', DOSSIERS[genre]), ...lire('curation/refus-ia', new RegExp(`^${genre}-.*\\.json$`))])
}
