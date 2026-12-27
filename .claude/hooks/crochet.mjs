// Lance un crochet de Claude Code : `node .claude/hooks/crochet.mjs <nom>`.
//
// Les crochets étaient en bash et lisaient leur entrée par `jq` ; sous
// PowerShell, sans `jq`, la porte avant commit sortait en 0 sans rien lancer
// (S302, W2 : vu le 19/10 sur le PC fixe). Ils sont en TypeScript
// (`outils/crochet.ts`, `outils/crochets-claude.ts`) ; ce lanceur, sans
// aucune dépendance, les démarre par le Node qui tourne et tsx.
//
// Une porte qui ne démarre pas ne laisse rien passer : si l'outil manque ou
// plante pendant un commit, le commit est refusé, avec la raison.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const nom = process.argv[2] ?? ''

let entree = ''
try {
  entree = readFileSync(0, 'utf8')
} catch {
  // Pas d'entrée (SessionStart) : rien à lire.
}

// L'arbre où la commande va tourner. Claude Code lance le crochet du dossier
// du projet, même quand la session travaille dans un worktree : la porte
// jugeait alors l'arbre d'origine, et un commit du worktree passait sur la
// foi d'un autre code (vu le 27/12, S510). Un worktree du même dépôt se
// reconnaît à son dossier git commun ; tout autre dossier garde la racine.
const ici = fileURLToPath(new URL('../..', import.meta.url))
const git = (dossier, ...args) => {
  // Sans GIT_DIR ni GIT_WORK_TREE : posés, ils répondraient pour un autre dossier.
  const env = Object.fromEntries(Object.entries(process.env).filter(([cle]) => !/^GIT_(DIR|WORK_TREE|COMMON_DIR)$/.test(cle)))
  const r = spawnSync('git', ['-C', dossier, 'rev-parse', '--path-format=absolute', ...args], { encoding: 'utf8', env })
  return r.status === 0 ? r.stdout.trim() : undefined
}
const arbreDeLaCommande = () => {
  let cwd
  try {
    cwd = JSON.parse(entree)?.cwd
  } catch {
    return ici
  }
  if (typeof cwd !== 'string' || !existsSync(cwd)) return ici
  const commun = git(cwd, '--git-common-dir')
  if (commun === undefined || commun !== git(ici, '--git-common-dir')) return ici
  return git(cwd, '--show-toplevel') ?? ici
}
const racine = arbreDeLaCommande()
const tsx = join(racine, 'node_modules', 'tsx', 'dist', 'cli.mjs')
const outil = join(racine, 'outils', 'crochet.ts')

// Porte en panne : toute commande qui mentionne un commit est refusée,
// quelle que soit son écriture (`git -C . commit`, S306). Plus large que
// `estUnCommit` (outils/crochets-claude.ts), qu'on ne peut pas lancer ici :
// mieux vaut refuser à tort que laisser passer. La commande seule, pas la
// description de l'outil (revue adverse S306).
const commandeLue = () => {
  try {
    const c = JSON.parse(entree)?.tool_input?.command
    return typeof c === 'string' ? c : entree
  } catch {
    return entree
  }
}
const refuserLeCommit = (raison) => {
  if (nom === 'porte-avant-commit' && /\bcommit\b/.test(commandeLue())) {
    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: raison },
      }) + '\n',
    )
  }
  process.exit(0)
}

// Un commit écrit `cd ailleurs && git commit` ou `git -C ailleurs commit`
// vise un autre arbre du dépôt que celui qu'on juge : refusé, avec la raison
// (revue adverse S510). Un chemin que le shell calcule (`$X`, `~`) n'est pas
// lu ; un autre dépôt n'est pas l'affaire de cette porte.
const autreArbreVise = () => {
  let depart = ici
  try {
    depart = JSON.parse(entree)?.cwd ?? ici
  } catch {
    return undefined
  }
  const cibles = commandeLue().matchAll(/(?:(?:^|[\s;&|(])(?:cd|pushd|Set-Location)|\s-C)\s+(?:"([^"]+)"|'([^']+)'|([^\s;&|)]+))/g)
  for (const [, a, b, c] of cibles) {
    const dossier = resolve(String(depart), a ?? b ?? c)
    if (!existsSync(dossier)) continue
    const commun = git(dossier, '--git-common-dir')
    if (commun === undefined || commun !== git(ici, '--git-common-dir')) continue
    const arbre = git(dossier, '--show-toplevel')
    if (arbre !== undefined && arbre !== git(racine, '--show-toplevel')) return arbre
  }
  return undefined
}
if (nom === 'porte-avant-commit' && /\bcommit\b/.test(commandeLue())) {
  const vise = autreArbreVise()
  if (vise !== undefined) {
    refuserLeCommit(`Porte avant commit : la commande vise ${vise}, la porte jugerait ${racine}. Se placer d'abord dans cet arbre (un \`cd\` à part), puis committer.`)
  }
}

if (!existsSync(tsx) || !existsSync(outil)) {
  refuserLeCommit(`Porte avant commit : impossible de la lancer, node_modules/tsx est absent de ${racine}. Y lancer \`npm ci\`.`)
}

// Avant le délai de `settings.json` (un test le tient) : quand c'est Claude
// Code qui coupe, la commande passe sans verdict. La porte a dépassé ses dix
// minutes le 27/12, et cinq tests rouges sont partis ainsi (S619).
const DELAI_PORTE_S = 1_740

const r = spawnSync(process.execPath, [tsx, outil, nom], {
  cwd: racine,
  input: entree,
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
  timeout: DELAI_PORTE_S * 1000,
  // Un groupe à elle : au délai, ses étapes (build, Playwright) s'arrêtent avec
  // elle au lieu de tourner sans maître dans l'arbre.
  detached: process.platform !== 'win32',
})
if (r.status !== 0) {
  // Hors commit, un crochet qui plante (ou un nom mal écrit dans
  // settings.json) le dit sur stderr et sort en 1 : Claude Code l'affiche,
  // au lieu d'un crochet muet (revue adverse S302).
  if (nom !== 'porte-avant-commit') {
    process.stderr.write(`Crochet « ${nom} » en échec (code ${r.status}).\n${(r.stderr ?? '').slice(-2000)}`)
    process.exit(1)
  }
  if (r.error?.code === 'ETIMEDOUT') {
    try {
      process.kill(-r.pid, 'SIGKILL')
    } catch {
      // Déjà finie, ou Windows, qui n'a pas de groupe.
    }
    refuserLeCommit(`Porte avant commit : elle n'a pas fini en ${String(DELAI_PORTE_S)} s, donc rien n'est prouvé. Lancer \`npm run porte\` à part pour voir l'étape qui traîne.`)
  }
  refuserLeCommit(`Porte avant commit : le crochet a planté (code ${r.status}).\n${r.error?.message ?? ''}${(r.stderr ?? '').slice(-2000)}`)
}
process.stdout.write(r.stdout ?? '')
