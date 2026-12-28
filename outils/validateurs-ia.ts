/**
 * S387 (#331) : ce que l'IA écrit dans le dépôt vit sous `curation/ia/`, et
 * chaque fichier y a son validateur (AGENTS.md §13). Un nouveau genre de
 * sortie s'ajoute ici avec le sien ; sans lui, la porte rougit.
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import { ecarts, faitsDuMois, faitsSchema, motDuMoisSchema, sansEcart, type FicheDuMois } from '../src/core/mot-du-mois'
import { NOUVEAUTES } from '../src/core/nouveautes'
import { erreursDeRegistre, nomsDesFaits } from '../src/core/registre-evin'
import { erreursDuFichierDeGrilles } from '../src/core/grilles-ia'
import { erreursDuFichierDeBieres } from '../src/core/bieres-ia'
import { erreursDuFichierDeRelecture } from '../src/core/relecture-ia'
import type { Brasserie } from '../src/core/schema'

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
 *   Seul un changement de **contenu** compte (S738, `memeContenu`) : un
 *   reformatage garde le commit où les valeurs ont été écrites.
 *   Sans historique (clone superficiel), la validation échoue : la porte de
 *   la CI clone tout (`fetch-depth: 0`).
 */
export type MomentIa = 'redaction' | 'archive'

/** L'empreinte d'un texte : 16 chiffres hexadécimaux de son SHA-256. */
export const empreinteDuTexte = (texte: string): string => createHash('sha256').update(texte).digest('hex').slice(0, 16)

/**
 * La grille « Loi Évin » (S409) juge tout texte, sauf les archives relues
 * avant elle, nommées ici par mois et par l'empreinte de leur texte : le mot
 * de décembre, mergé le 04/12 avec l'accord de Cédric. Un texte modifié perd
 * l'exemption ; une date `genereLe` ne la donne pas, car le fichier l'écrit
 * lui-même (code review du 09/12).
 */
export const ARCHIVES_AVANT_GRILLE: Readonly<Record<string, string>> = { '2026-12': '93e5cd674e142f36' }

/**
 * Les archives dont les faits comptaient encore les fiches fermées (avant
 * S424, #414), nommées de même par mois et par l'empreinte de leur texte :
 * leurs faits se recalculent comme alors. Une rédaction n'en profite jamais.
 */
export const ARCHIVES_FERMEES_COMPRISES: Readonly<Record<string, string>> = { '2026-12': '93e5cd674e142f36' }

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
  const fermeesComprises = moment === 'archive' && ARCHIVES_FERMEES_COMPRISES[r.data.mois] === empreinteDuTexte(r.data.texte)
  const faits = faitsDuMois(depot.fiches, depot.nouveautes, r.data.mois, { fermeesComprises })
  if (canonique(faits) !== canonique(r.data.faits)) return ['les faits du fichier ne sont pas ceux que le dépôt donne pour ce mois']
  if (sansEcart(ecarts(r.data.texte, figes.data, depot.fiches)) !== r.data.verifie) return ['le champ verifie ne dit pas ce que la vérification du texte trouve']
  if (moment === 'redaction' || ARCHIVES_AVANT_GRILLE[r.data.mois] !== empreinteDuTexte(r.data.texte)) return erreursDeRegistre(r.data.texte, nomsDesFaits(figes.data))
  return []
}

const git = (racine: string, args: string[]) => execFileSync('git', ['-C', racine, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })

/**
 * Le dépôt au dernier commit du fichier : `data/` et « Quoi de neuf »
 * (`src/core/nouveautes.ts`) relus dans git, tels qu'ils étaient alors. La
 * liste se lit en exécutant le module de ce commit (il n'importe rien), pas
 * en cherchant ses lignes : une entrée reformatée, corrigée ou retirée depuis
 * ne change pas les faits de l'archive (code review du 07/12).
 */
function depotAuCommit(
  chemin: string,
  racine: string,
  duJour: FicheDuMois[],
): { fiches: FicheDuMois[]; nouveautes: typeof NOUVEAUTES } | string {
  return relireAuCommit(chemin, racine, { fiches: duJour, nouveautes: NOUVEAUTES }, (commit) => ({
    fiches: JSON.parse(git(racine, ['show', `${commit}:data/breweries.json`])) as FicheDuMois[],
    nouveautes: nouveautesDuSource(git(racine, ['show', `${commit}:src/core/nouveautes.ts`])),
  }))
}

/** Les valeurs d'un JSON, clés triées : ni les blancs ni leur ordre n'y comptent. */
const canonique = (v: unknown): string =>
  JSON.stringify(v, (_, x: unknown) =>
    x !== null && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x,
  )

/**
 * S738 (#563) : deux versions d'un fichier JSON disent la même chose. Une
 * version absente ou illisible ne ressemble à aucune : le fichier est rejugé.
 */
function memeContenu(a: () => string, b: () => string): boolean {
  try {
    return canonique(JSON.parse(a())) === canonique(JSON.parse(b()))
  } catch {
    return false
  }
}

/**
 * Ce que `lire` relit au commit qui a écrit le contenu actuel du fichier
 * `chemin` ; `duJour` si ce contenu n'est pas committé. Une seule règle pour
 * tous les validateurs d'archive (§4).
 */
function relireAuCommit<T>(chemin: string, racine: string, duJour: T, lire: (commit: string) => T): T | string {
  try {
    const commits = git(racine, ['log', '--format=%H', '--', chemin]).split('\n').filter((c) => c !== '')
    // Le chemin tel que git le nomme depuis sa racine, sous Windows aussi.
    const suivi = git(racine, ['ls-files', '--full-name', '--', chemin]).trim()
    const au = (rev: string) => () => git(racine, ['show', `${rev}:${suivi}`])
    const dernier = commits.at(0)
    if (dernier === undefined || !memeContenu(() => readFileSync(chemin, 'utf8'), au(dernier))) return duJour
    return lire(commits.find((c) => !memeContenu(au(c), au(`${c}^`))) ?? dernier)
  } catch {
    return 'historique git illisible : impossible de relire le dépôt au commit du fichier'
  }
}

/**
 * Les grilles d'horaires proposées par Claude (S402) : le fichier est rejugé
 * contre `data/` (`erreursDuFichierDeGrilles`). En archive, contre `data/`
 * au commit du fichier : une grille appliquée ensuite rendrait sinon la fiche
 * « déjà grillée ».
 */
export function validerGrilles(chemin: string, moment: MomentIa = 'redaction', racine = '.'): string[] {
  let brut: unknown
  try {
    brut = JSON.parse(readFileSync(chemin, 'utf8'))
  } catch {
    return ['JSON illisible']
  }
  const date = /grilles-horaires-(\d{4}-\d{2}-\d{2})\.json$/.exec(chemin)?.[1]
  if (date === undefined || (brut as { date?: unknown } | null)?.date !== date) return ['la date du fichier ne correspond pas à son nom']
  const duJour = JSON.parse(readFileSync(join(racine, 'data/breweries.json'), 'utf8')) as Brasserie[]
  const fiches =
    moment === 'archive'
      ? relireAuCommit(chemin, racine, duJour, (commit) => JSON.parse(git(racine, ['show', `${commit}:data/breweries.json`])) as Brasserie[])
      : duJour
  if (typeof fiches === 'string') return [fiches]
  return erreursDuFichierDeGrilles(brut, fiches)
}

/**
 * Les catégories des « À confirmer » proposées par Claude (S403) : le fichier
 * est rejugé contre `data/` (`erreursDuFichierDeRelecture`). En archive,
 * contre `data/` au commit du fichier : une catégorie appliquée ensuite
 * rendrait sinon la fiche « déjà classée ».
 */
export function validerRelecture(chemin: string, moment: MomentIa = 'redaction', racine = '.'): string[] {
  return validerContreLesFiches(chemin, /relecture-a-confirmer-(\d{4}-\d{2}-\d{2})\.json$/, erreursDuFichierDeRelecture, moment, racine)
}

/**
 * Les bières proposées par Claude (S428) : le fichier est rejugé contre
 * `data/` (`erreursDuFichierDeBieres`), au commit du fichier en archive, comme
 * la relecture : des bières appliquées ensuite rendraient la fiche « déjà
 * pourvue ».
 */
export function validerBieres(chemin: string, moment: MomentIa = 'redaction', racine = '.'): string[] {
  return validerContreLesFiches(chemin, /bieres-(\d{4}-\d{2}-\d{2})\.json$/, erreursDuFichierDeBieres, moment, racine)
}

/** Un fichier daté, rejugé contre `data/` du jour, ou de son commit en archive. */
function validerContreLesFiches(
  chemin: string,
  motif: RegExp,
  erreurs: (brut: unknown, fiches: readonly Brasserie[]) => string[],
  moment: MomentIa,
  racine: string,
): string[] {
  let brut: unknown
  try {
    brut = JSON.parse(readFileSync(chemin, 'utf8'))
  } catch {
    return ['JSON illisible']
  }
  const date = motif.exec(chemin)?.[1]
  if (date === undefined || (brut as { date?: unknown } | null)?.date !== date) return ['la date du fichier ne correspond pas à son nom']
  const duJour = JSON.parse(readFileSync(join(racine, 'data/breweries.json'), 'utf8')) as Brasserie[]
  const fiches =
    moment === 'archive'
      ? relireAuCommit(chemin, racine, duJour, (commit) => JSON.parse(git(racine, ['show', `${commit}:data/breweries.json`])) as Brasserie[])
      : duJour
  if (typeof fiches === 'string') return [fiches]
  return erreurs(brut, fiches)
}

function nouveautesDuSource(source: string): typeof NOUVEAUTES {
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  const module = { exports: {} as { NOUVEAUTES?: unknown } }
  // eslint-disable-next-line @typescript-eslint/no-implied-eval -- le module vient de l'historique git du dépôt, sans import
  const executer = new Function('module', 'exports', 'require', js) as (m: typeof module, e: object, r: () => never) => void
  executer(module, module.exports, () => {
    throw new Error('nouveautes.ts ne doit rien importer')
  })
  const liste = module.exports.NOUVEAUTES
  if (!Array.isArray(liste)) throw new Error('NOUVEAUTES absent du commit')
  return liste as typeof NOUVEAUTES
}

/**
 * Les mots du mois que la branche ajoute ou réécrit par rapport à `base`, jugés en
 * `redaction` (S729, #398) : en CI de PR, l'arbre est la branche fusionnée
 * avec `main`. Jugés en `archive`, à leur commit, des faits périmés entre la
 * rédaction et le merge passaient. Un fichier seulement reformaté n'est pas
 * réécrit (S738, `memeContenu`).
 */
export function motsAjoutesPerimes(base: string, racine = '.'): string[] {
  const depuis = git(racine, ['merge-base', base, 'HEAD']).trim()
  return git(racine, ['diff', '--name-only', '--diff-filter=AM', '--no-renames', `${base}...HEAD`, '--', 'curation/ia'])
    .split('\n')
    .filter((f) => /\/mot-du-mois-\d{4}-\d{2}\.json$/.test(f))
    .filter((f) => !memeContenu(() => git(racine, ['show', `${depuis}:${f}`]), () => readFileSync(join(racine, f), 'utf8')))
    .flatMap((f) => validerMotDuMois(join(racine, f), 'redaction', racine).map((e) => `${f} : ${e}`))
}

export const VALIDATEURS_IA: readonly ValidateurIa[] = [
  { motif: /^mot-du-mois-\d{4}-\d{2}\.json$/, valider: validerMotDuMois },
  { motif: /^grilles-horaires-\d{4}-\d{2}-\d{2}\.json$/, valider: validerGrilles },
  { motif: /^relecture-a-confirmer-\d{4}-\d{2}-\d{2}\.json$/, valider: validerRelecture },
  { motif: /^bieres-\d{4}-\d{2}-\d{2}\.json$/, valider: validerBieres },
]
