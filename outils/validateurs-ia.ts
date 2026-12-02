/**
 * S387 (#331) : ce que l'IA écrit dans le dépôt vit sous `curation/ia/`, et
 * chaque fichier y a son validateur (AGENTS.md §13). Un nouveau genre de
 * sortie s'ajoute ici avec le sien ; sans lui, la porte rougit.
 */
import { readFileSync } from 'node:fs'
import { ecarts, faitsDuMois, motDuMoisSchema, sansEcart, type FicheDuMois } from '../src/core/mot-du-mois'
import { NOUVEAUTES } from '../src/core/nouveautes'

export interface ValidateurIa {
  motif: RegExp
  /** Les erreurs du fichier ; vide s'il est valide. */
  valider: (chemin: string) => string[]
}

/** Le mot du mois (S380) : son schéma, ses faits recalculés depuis le dépôt, son texte revérifié. */
export function validerMotDuMois(chemin: string): string[] {
  const r = motDuMoisSchema.safeParse(JSON.parse(readFileSync(chemin, 'utf8')))
  if (!r.success) return [`schéma : ${r.error.message}`]
  if (!chemin.endsWith(`mot-du-mois-${r.data.mois}.json`)) return ['le mois du fichier ne correspond pas à son nom']
  const fiches = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as FicheDuMois[]
  const faits = faitsDuMois(fiches, NOUVEAUTES, r.data.mois)
  if (JSON.stringify(faits) !== JSON.stringify(r.data.faits)) return ['les faits du fichier ne sont pas ceux que le dépôt donne pour ce mois']
  if (sansEcart(ecarts(r.data.texte, faits, fiches)) !== r.data.verifie) return ['le champ verifie ne dit pas ce que la vérification du texte trouve']
  return []
}

export const VALIDATEURS_IA: readonly ValidateurIa[] = [{ motif: /^mot-du-mois-\d{4}-\d{2}\.json$/, valider: validerMotDuMois }]
