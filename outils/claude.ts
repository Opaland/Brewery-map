/**
 * S387 (#331) — le seul point d'appel à Claude du dépôt (AGENTS.md §13).
 *
 * Un outil qui veut Claude passe par `clientClaude()`. Un test refuse
 * `new Anthropic(` et l'import du SDK partout ailleurs
 * (`tests/unit/harnais-ia.test.ts`). Ici vivent le modèle, les prix,
 * le plafond de dépense d'un lancement et le message « pas de clé ».
 * Rien de ce fichier n'entre dans la page : il est sous `outils/`, jamais
 * importé par `src/`.
 */
import Anthropic from '@anthropic-ai/sdk'

export const MODELE = 'claude-opus-5-5'

/** Où créer la clé (#323, lien donné à Cédric le 02/12). */
export const LIEN_CLE = 'https://platform.claude.com/settings/keys'

/**
 * Prix pour `claude-opus-5-5`, en dollars par million de jetons, lus le
 * 11/11/2026 (skill claude-api, table des modèles ; l'écriture en cache vaut
 * 1,25 fois l'entrée). Ils ne servent qu'à
 * estimer le coût affiché et à tenir le plafond ; la facture fait foi.
 */
export const PRIX = { entree: 4, sortie: 20, lectureCache: 0.2, ecritureCache: 5 }

/**
 * Plafond de dépense d'un lancement, en dollars. Fixé le 02/12 à environ
 * 44 fois le coût mesuré du mot du mois (0,0225 $, run 46866422895) : au-delà,
 * c'est une boucle ou un emballement, pas un travail normal. Pistes écartées :
 * pas de plafond (un bug coûte sans limite) ; un plafond par requête (ne
 * voit pas la boucle). Le plafond mensuel se règle aussi dans la console.
 * Cédric peut le changer (S387).
 */
export const PLAFOND_USD = 1

export type Creer = (params: Anthropic.Beta.MessageCreateParamsNonStreaming) => Promise<Anthropic.Beta.BetaMessage>

export interface Jetons {
  jetonsEntree: number
  jetonsSortie: number
  jetonsCacheLus: number
  jetonsCacheEcrits?: number
}

export function coutUsd(j: Jetons): number {
  const total = j.jetonsEntree * PRIX.entree + j.jetonsSortie * PRIX.sortie + j.jetonsCacheLus * PRIX.lectureCache + (j.jetonsCacheEcrits ?? 0) * PRIX.ecritureCache
  return Math.round((total / 1e6) * 10000) / 10000
}

/** La clé est-elle là ? Sans elle, un outil s'arrête sans erreur (`messageSansCle`). */
export function cleDisponible(env: NodeJS.ProcessEnv = process.env): boolean {
  return (env.ANTHROPIC_API_KEY ?? '') !== ''
}

export function messageSansCle(): string {
  return (
    `Pas de clé ANTHROPIC_API_KEY : rien n’est rédigé. Pour l’ajouter : créer la clé sur ${LIEN_CLE} ` +
    '(avec un plafond de dépense), puis GitHub → Settings → Secrets and variables → Actions → New repository secret.'
  )
}

/**
 * Enveloppe un appel : additionne le coût de chaque réponse, et refuse
 * l'appel suivant une fois le plafond atteint, avant qu'il parte. Le coût
 * n'est connu qu'après la réponse : un lancement peut dépasser le plafond
 * d'au plus un appel, borné par son `max_tokens` (revue adverse S387).
 */
export function avecPlafond(creer: Creer, plafond = PLAFOND_USD): Creer {
  const j: Required<Jetons> = { jetonsEntree: 0, jetonsSortie: 0, jetonsCacheLus: 0, jetonsCacheEcrits: 0 }
  return async (params) => {
    const depense = coutUsd(j)
    if (depense >= plafond) throw new Error(`Plafond de dépense atteint : ${String(depense)} $ sur ${String(plafond)} $ pour ce lancement (outils/claude.ts).`)
    const m = await creer(params)
    j.jetonsEntree += m.usage.input_tokens
    j.jetonsSortie += m.usage.output_tokens
    j.jetonsCacheLus += m.usage.cache_read_input_tokens ?? 0
    j.jetonsCacheEcrits += m.usage.cache_creation_input_tokens ?? 0
    return m
  }
}

/** Le client d'un lancement, plafonné. La clé est lue par le SDK dans l'environnement. */
export function clientClaude(plafond = PLAFOND_USD): Creer {
  const client = new Anthropic()
  return avecPlafond((p) => client.beta.messages.create(p), plafond)
}
