/**
 * S387 (#331) : ce que l'IA écrit dans le dépôt vit sous `curation/ia/`, et
 * chaque fichier y a son validateur (AGENTS.md §13). Un nouveau genre de
 * sortie s'ajoute ici avec le sien ; sans lui, la porte rougit.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ecarts, faitsDuMois, faitsSchema, motDuMoisSchema, sansEcart, type FicheDuMois } from '../src/core/mot-du-mois'
import { NOUVEAUTES } from '../src/core/nouveautes'

/**
 * Quand on valide (S422) :
 * - `redaction` : au moment où le texte naît (workflow, `outils/valider-ia.ts`,
 *   `outils/mot-du-mois.ts --valider`) ; les faits doivent être ceux que le
 *   dépôt donne à cet instant ;
 * - `archive` : dans la porte, une fois le fichier relu et mergé ; le dépôt a
 *   pu changer depuis (une fiche ajoutée le lendemain). Les faits figés se
 *   comparent alors au dépôt **tel qu'il était au dernier commit du fichier**
 *   (`data/` et « Quoi de neuf » relus dans git), jamais à eux-mêmes : un
 *   fichier ne se certifie pas seul (revue adverse S422). Un fichier non
 *   committé, ou changé depuis son commit, se compare au dépôt du jour.
 *   Sans historique (clone superficiel), la validation échoue : la porte de
 *   la CI clone tout (`fetch-depth: 0`).
 */
export type MomentIa = 'redaction' | 'archive'

export interface ValidateurIa {
  motif: RegExp
  /** Les erreurs du fichier ; vide s'il est valide. */
  valider: (chemin: string, moment?: MomentIa, racine?: string) => string[]
}

/**
 * Le mot du mois (S380) : son schéma, ses faits, son texte revérifié.
 * `racine` : le dépôt où relire `data/` et l'historique (les tests en créent un).
 */
export function validerMotDuMois(chemin: string, moment: MomentIa = 'redaction', racine = '.'): string[] {
  const r = motDuMoisSchema.safeParse(JSON.parse(readFileSync(chemin, 'utf8')))
  if (!r.success) return [`schéma : ${r.error.message}`]
  if (!chemin.endsWith(`mot-du-mois-${r.data.mois}.json`)) return ['le mois du fichier ne correspond pas à son nom']
  const fiches = JSON.parse(readFileSync(join(racine, 'data/breweries.json'), 'utf8')) as FicheDuMois[]
  const figes = faitsSchema.safeParse(r.data.faits)
  if (!figes.success) return [`faits : ${figes.error.message}`]
  if (figes.data.mois !== r.data.mois) return ['le mois des faits ne correspond pas à celui du fichier']
  const depot = moment === 'archive' ? depotAuCommit(chemin, racine, fiches) : { fiches, nouveautes: NOUVEAUTES }
  if (typeof depot === 'string') return [depot]
  const faits = faitsDuMois(depot.fiches, depot.nouveautes, r.data.mois)
  if (JSON.stringify(faits) !== JSON.stringify(r.data.faits)) return ['les faits du fichier ne sont pas ceux que le dépôt donne pour ce mois']
  if (sansEcart(ecarts(r.data.texte, figes.data, depot.fiches)) !== r.data.verifie) return ['le champ verifie ne dit pas ce que la vérification du texte trouve']
  return []
}

const git = (racine: string, args: string[]) => execFileSync('git', ['-C', racine, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })

/**
 * Le dépôt au dernier commit du fichier : `data/` relu dans git, et les
 * nouveautés d'aujourd'hui dont la ligne existait déjà dans
 * `src/core/nouveautes.ts` à ce commit (elles ne font que s'ajouter).
 */
function depotAuCommit(
  chemin: string,
  racine: string,
  duJour: FicheDuMois[],
): { fiches: FicheDuMois[]; nouveautes: typeof NOUVEAUTES } | string {
  let commit: string
  try {
    commit = git(racine, ['log', '-1', '--format=%H', '--', chemin]).trim()
    if (commit === '' || git(racine, ['status', '--porcelain', '--', chemin]).trim() !== '') {
      return { fiches: duJour, nouveautes: NOUVEAUTES }
    }
    const fiches = JSON.parse(git(racine, ['show', `${commit}:data/breweries.json`])) as FicheDuMois[]
    const source = git(racine, ['show', `${commit}:src/core/nouveautes.ts`])
    const nouveautes = NOUVEAUTES.filter((n) => source.includes(`date: '${n.date}', texte: '${n.texte}'`))
    return { fiches, nouveautes }
  } catch {
    return 'historique git illisible : impossible de relire le dépôt au commit du fichier'
  }
}

export const VALIDATEURS_IA: readonly ValidateurIa[] = [{ motif: /^mot-du-mois-\d{4}-\d{2}\.json$/, valider: validerMotDuMois }]
