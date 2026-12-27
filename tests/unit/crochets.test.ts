import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { argumentsGh, deciderCommit, deciderPlaywright, depotDe, estUnCommit, lireCommande, messageDeploiement } from '../../outils/crochets-claude'
import { pourquoiDistPerime } from '../../outils/dist'
import { ETAPES, lancerPorte, type Etape, type Resultat } from '../../outils/etapes-porte'

/**
 * S302 CA5 (W2) : les crochets en Node. En bash, sans `jq`, la commande lue
 * était vide et la porte avant commit sortait en 0 sans rien lancer : un
 * commit passait sans porte, et sans le dire (vu le 19/10 sur le PC fixe).
 */
const entree = (command: string) => JSON.stringify({ tool_input: { command } })
const vert: Resultat[] = [{ nom: 'lint', ok: true, sortie: '' }]

describe('la porte avant commit', () => {
  it('lit la commande sans jq ; une entrée illisible ne vaut aucune commande', () => {
    expect(lireCommande(entree('git commit -m x'))).toBe('git commit -m x')
    expect(lireCommande('pas du json')).toBe('')
    expect(lireCommande('{}')).toBe('')
  })

  it('un commit lance la porte', () => {
    let lancee = 0
    deciderCommit('git commit -m "S302"', () => (lancee++, vert))
    expect(lancee).toBe(1)
  })

  it('une porte rouge refuse le commit, en nommant l’étape et sa sortie', () => {
    const rouge: Resultat[] = [
      { nom: 'lint', ok: true, sortie: '' },
      { nom: 'tests', ok: false, sortie: 'FAIL tests/unit/x.test.ts' },
    ]
    const sortie = deciderCommit('git commit -m x', () => rouge) as {
      hookSpecificOutput: { permissionDecision: string; permissionDecisionReason: string }
    }
    expect(sortie.hookSpecificOutput.permissionDecision).toBe('deny')
    expect(sortie.hookSpecificOutput.permissionDecisionReason).toContain('tests en échec')
    expect(sortie.hookSpecificOutput.permissionDecisionReason).toContain('FAIL tests/unit/x.test.ts')
  })

  it('une porte verte laisse passer, et le dit', () => {
    expect(deciderCommit('git commit -m x', () => vert)).toEqual({
      systemMessage: 'Porte avant commit : lint, typecheck, tests unitaires, garde de data/, build et e2e au vert.',
    })
  })

  // S306 (C2) : `git -C . commit` ou `git -c a=b commit` passaient sans porte,
  // le filtre de settings.json comme le motif `/git\s+commit/`.
  it('reconnaît un commit quelle que soit son écriture, et rien d’autre', () => {
    for (const c of [
      'git commit -m x',
      'git  commit -m x',
      'git -C . commit -m x',
      'git -C "C:/Users/Moretti Cédric/Documents/Claude/Mousse" commit -m x',
      'git -c user.name=x commit -m x',
      'git --no-pager commit',
      'git -c core.hooksPath=/dev/null -C . commit',
      'git.exe commit -q',
      '"C:/Program Files/Git/cmd/git.exe" commit',
      'npm test && git commit -m x',
      'npx vitest run; git -C . commit -F msg.txt',
      'GIT_AUTHOR_NAME=x git commit',
      // Revue adverse S306 : le `&` de cmd, les interpréteurs, les sous-shells.
      'git add . & git commit -m x',
      'bash -c "git commit -m x"',
      'sh -c "git add . && git commit"',
      'pwsh -Command "git commit -m x"',
      "powershell -c 'git commit -m x'",
      'cmd /c git commit',
      '(git commit -m x)',
      'echo $(git commit -m x)',
      '{ git commit -m x; }',
    ])
      expect(estUnCommit(c), c).toBe(true)
    for (const c of [
      'git status',
      'git commit-tree HEAD^{tree}',
      'git log --grep commit',
      'echo "git commit"',
      'git show HEAD --stat',
      'npx vitest run tests/unit/commit.test.ts',
      'git -C commit status',
      'npm run commit',
      'git log 2>&1 | head',
      'bash -c "git log --grep commit"',
    ])
      expect(estUnCommit(c), c).toBe(false)
  })

  it('un commit écrit `git -C . commit` lance la porte', () => {
    let lancee = 0
    deciderCommit('git -C . commit -m x', () => (lancee++, vert))
    expect(lancee).toBe(1)
  })

  it('settings.json lance le crochet de commit sur toute commande : un filtre `if` laissait passer `git -C . commit`', () => {
    const reglages = JSON.parse(readFileSync('.claude/settings.json', 'utf8')) as {
      hooks: { PreToolUse: { matcher: string; hooks: { command: string; if?: string }[] }[] }
    }
    const crochet = reglages.hooks.PreToolUse.flatMap((m) => m.hooks).find((h) => h.command.includes('porte-avant-commit'))
    expect(crochet).toBeDefined()
    expect(crochet?.if).toBeUndefined()
  })

  // S306 : sous Windows, Claude Code commite aussi par l'outil PowerShell ;
  // le crochet n'était branché que sur Bash, et ces commits passaient sans
  // porte (vu le 20/10 sur le PC fixe, tous les commits de S303 à S306).
  it('le crochet de commit et celui de dist/ veillent sur Bash et sur PowerShell', () => {
    const reglages = JSON.parse(readFileSync('.claude/settings.json', 'utf8')) as {
      hooks: { PreToolUse: { matcher: string; hooks: { command: string }[] }[] }
    }
    for (const nom of ['porte-avant-commit', 'dist-a-jour']) {
      const bloc = reglages.hooks.PreToolUse.find((m) => m.hooks.some((h) => h.command.includes(nom)))
      expect(bloc, nom).toBeDefined()
      const motif = new RegExp(`^(?:${bloc?.matcher ?? ''})$`)
      for (const outil of ['Bash', 'PowerShell']) expect(motif.test(outil), `${nom} sur ${outil}`).toBe(true)
    }
  })

  it('une autre commande passe sans lancer la porte (sinon, pas de rouge-puis-vert)', () => {
    let lancee = 0
    expect(deciderCommit('npx vitest run', () => (lancee++, vert))).toBeNull()
    expect(lancee).toBe(0)
  })
})

describe('les étapes de la porte', () => {
  const lancees: string[] = []
  const lanceur =
    (rouges: string[]) =>
    (e: Etape): Resultat => {
      lancees.push(e.nom)
      return { nom: e.nom, ok: !rouges.includes(e.nom), sortie: '' }
    }
  afterEach(() => {
    lancees.length = 0
  })

  // S306 (C3) : la garde de data/ tournait en CI seulement ; une ligne sans
  // accord ne rougissait qu'après le push.
  it('dans l’ordre : lint, typecheck, tests, garde de data/, build, e2e', () => {
    lancerPorte(lanceur([]))
    expect(lancees).toEqual(['lint', 'typecheck', 'tests', 'garde', 'build', 'build', 'e2e'])
  })

  it('une garde de data/ rouge empêche les e2e', () => {
    lancerPorte(lanceur(['garde']))
    expect(lancees).not.toContain('e2e')
  })

  it('les e2e ne tournent pas après une étape rouge', () => {
    lancerPorte(lanceur(['tests']))
    expect(lancees).not.toContain('e2e')
    expect(lancees).toContain('build')
  })

  it('un tsc -b rouge arrête le build : pas de vite build sur du code non vérifié', () => {
    lancerPorte(lanceur(['build']))
    expect(lancees.filter((n) => n === 'build')).toHaveLength(1)
  })

  it('chaque étape lance le JS d’un outil, jamais npx ni node_modules/.bin (W3)', () => {
    for (const e of ETAPES) {
      expect(e.args[0]).toMatch(/node_modules[\\/].+\.(js|mjs)$|typescript[\\/]bin[\\/]tsc$/)
      expect(e.args[0]).not.toMatch(/\.bin|npx/)
    }
  })
})

describe('dist/ à jour avant Playwright', () => {
  let dossier = ''
  afterEach(() => {
    rmSync(dossier, { recursive: true, force: true })
  })

  it('refuse un dist/ absent, puis plus vieux qu’une source ; laisse passer un dist/ neuf', () => {
    dossier = mkdtempSync(join(tmpdir(), 'dist-'))
    mkdirSync(join(dossier, 'src'))
    writeFileSync(join(dossier, 'src', 'a.ts'), '')
    expect(pourquoiDistPerime(dossier)).toContain('n’existe pas')
    mkdirSync(join(dossier, 'dist'))
    writeFileSync(join(dossier, 'dist', 'index.html'), '')
    const avant = new Date(Date.now() - 60_000)
    utimesSync(join(dossier, 'dist', 'index.html'), avant, avant)
    expect(pourquoiDistPerime(dossier)).toContain('src')
    const apres = new Date(Date.now() + 60_000)
    utimesSync(join(dossier, 'dist', 'index.html'), apres, apres)
    expect(pourquoiDistPerime(dossier)).toBeNull()
  })

  it('un tsconfig plus récent que dist/ le rend périmé aussi (le crochet bash le comparait déjà)', () => {
    dossier = mkdtempSync(join(tmpdir(), 'dist-'))
    mkdirSync(join(dossier, 'dist'))
    writeFileSync(join(dossier, 'dist', 'index.html'), '')
    const avant = new Date(Date.now() - 60_000)
    utimesSync(join(dossier, 'dist', 'index.html'), avant, avant)
    writeFileSync(join(dossier, 'tsconfig.app.json'), '{}')
    expect(pourquoiDistPerime(dossier)).toContain('tsconfig.app.json')
  })

  it('ne juge que Playwright, et jamais la sonde de la page publiée', () => {
    const perime = () => 'périmé'
    expect(deciderPlaywright('npm run build', undefined, perime)).toBeNull()
    expect(deciderPlaywright('MOUSSE_URL=https://x npx playwright test', undefined, perime)).toBeNull()
    expect(deciderPlaywright('$env:MOUSSE_URL = "https://x"; npx playwright test', undefined, perime)).toBeNull()
    expect(deciderPlaywright('npx playwright test', 'https://x', perime)).toBeNull()
    expect(deciderPlaywright('npx playwright test', undefined, perime)).toMatchObject({
      hookSpecificOutput: { permissionDecision: 'deny', permissionDecisionReason: 'périmé' },
    })
  })
})

describe('l’état du déploiement au démarrage', () => {
  const contexte = (s: unknown) => (s as { hookSpecificOutput: { additionalContext: string } }).hookSpecificOutput.additionalContext

  it('dit un main rouge, un main vert, et l’absence de gh', () => {
    expect(contexte(messageDeploiement([{ name: 'CI', conclusion: 'failure' }]))).toMatch(/^⚠ Déploiement de main EN ÉCHEC — CI: failure/)
    // `gh` rend une conclusion vide pour un run en file (S621).
    expect(contexte(messageDeploiement([{ name: 'CI', conclusion: '' }, { name: 'CI', conclusion: 'success' }]))).toBe('Déploiement de main : CI: en cours · CI: success')
    expect(contexte(messageDeploiement([{ name: 'CI', conclusion: 'success' }, { name: 'Pages', conclusion: null }]))).toBe(
      'Déploiement de main : CI: success · Pages: en cours',
    )
    // S626 : le dernier run terminé fait foi. Un rouge réparé depuis, ou un
    // run annulé parce qu'un plus récent l'a remplacé, n'est pas une panne.
    const suite = (...c: (string | null)[]) => contexte(messageDeploiement(c.map((conclusion) => ({ name: 'CI', conclusion }))))
    expect(suite('success', 'failure', 'success')).toBe('Déploiement de main : CI: success · CI: failure · CI: success')
    expect(suite(null, 'cancelled', 'success')).not.toContain('EN ÉCHEC')
    expect(suite('cancelled', 'failure', 'success')).toContain('EN ÉCHEC')
    expect(suite(null, 'failure', 'success')).toContain('EN ÉCHEC')
    expect(suite('timed_out', 'success')).toContain('EN ÉCHEC')
    expect(contexte(messageDeploiement(null))).toContain('gh absent')
    expect(contexte(messageDeploiement([]))).toContain('indisponible')
  })

  it('lit le dépôt depuis une URL https ou ssh', () => {
    expect(depotDe('https://github.com/Opaland/Brewery-map.git\n')).toBe('Opaland/Brewery-map')
    expect(depotDe('git@github.com:Opaland/Brewery-map.git')).toBe('Opaland/Brewery-map')
    expect(depotDe('https://exemple.org/x')).toBeNull()
  })

  it('ne se tait que sans dépôt distant ; une URL de mandataire laisse gh deviner (revue adverse S302)', () => {
    expect(argumentsGh('')).toBeNull()
    expect(argumentsGh('https://github.com/Opaland/Brewery-map.git')).toContain('Opaland/Brewery-map')
    const mandataire = argumentsGh('http://local_proxy@127.0.0.1:41234/git/Opaland/Brewery-map')
    expect(mandataire).not.toBeNull()
    expect(mandataire).not.toContain('--repo')
  })

  // S306 (C1) : trois runs tous workflows confondus ; une sonde de nuit rouge
  // déclenchait l'arrêt §9 à tort, trois nuits vertes cachaient une CI rouge.
  it('ne lit que le workflow de CI de main', () => {
    const args = argumentsGh('https://github.com/Opaland/Brewery-map.git') ?? []
    expect(args.slice(args.indexOf('--workflow'), args.indexOf('--workflow') + 2)).toEqual(['--workflow', 'ci.yml'])
  })
})

describe('le lanceur .claude/hooks/crochet.mjs', () => {
  let dossier = ''
  afterEach(() => {
    rmSync(dossier, { recursive: true, force: true })
  })
  const lancer = (mjs: string, nom: string, stdin: string) =>
    spawnSync(process.execPath, [mjs, nom], { input: stdin, encoding: 'utf8' })

  it('laisse passer une commande qui n’est pas un commit, sans rien lancer', () => {
    const r = lancer('.claude/hooks/crochet.mjs', 'porte-avant-commit', entree('git status'))
    expect(r.status).toBe(0)
    expect(r.stdout).toBe('')
  })

  it('refuse le commit quand la porte ne peut pas démarrer (tsx absent) : une porte en panne ne laisse rien passer', () => {
    dossier = mkdtempSync(join(tmpdir(), 'crochet-'))
    mkdirSync(join(dossier, '.claude', 'hooks'), { recursive: true })
    copyFileSync('.claude/hooks/crochet.mjs', join(dossier, '.claude', 'hooks', 'crochet.mjs'))
    const mjs = join(dossier, '.claude', 'hooks', 'crochet.mjs')
    const commit = lancer(mjs, 'porte-avant-commit', entree('git commit -m x'))
    expect(JSON.parse(commit.stdout)).toMatchObject({ hookSpecificOutput: { permissionDecision: 'deny' } })
    expect(lancer(mjs, 'porte-avant-commit', entree('git status')).stdout).toBe('')
    // S306 (C2) : en panne, le lanceur refuse aussi un commit écrit autrement.
    const autre = lancer(mjs, 'porte-avant-commit', entree('git -C . commit -m x'))
    expect(JSON.parse(autre.stdout)).toMatchObject({ hookSpecificOutput: { permissionDecision: 'deny' } })
  })

  // S619 : au-delà du délai de settings.json, Claude Code laisse passer la
  // commande ; cinq tests rouges sont partis ainsi le 27/12.
  it('refuse le commit quand la porte n’a pas fini à temps', () => {
    dossier = mkdtempSync(join(tmpdir(), 'crochet-'))
    const hooks = join(dossier, '.claude', 'hooks')
    const tsx = join(dossier, 'node_modules', 'tsx', 'dist')
    for (const d of [hooks, tsx, join(dossier, 'outils')]) mkdirSync(d, { recursive: true })
    const source = readFileSync('.claude/hooks/crochet.mjs', 'utf8')
    const court = source.replace(/const DELAI_PORTE_S = [\d_]+/, 'const DELAI_PORTE_S = 1')
    expect(court).not.toBe(source)
    writeFileSync(join(hooks, 'crochet.mjs'), court)
    writeFileSync(join(dossier, 'outils', 'crochet.ts'), '')
    writeFileSync(join(tsx, 'cli.mjs'), `import { spawn } from 'node:child_process'\nspawn('sh', ['-c', 'sleep 3; touch ${join(dossier, 'survivante')}'])\nsetTimeout(() => {}, 4_000)\n`)
    const r = lancer(join(hooks, 'crochet.mjs'), 'porte-avant-commit', entree('git commit -m x'))
    expect(JSON.parse(r.stdout)).toMatchObject({
      hookSpecificOutput: { permissionDecision: 'deny', permissionDecisionReason: expect.stringContaining('pas fini') as string },
    })
    // Ses étapes s'arrêtent avec elle (sous Windows, le groupe n'existe pas).
    if (process.platform !== 'win32') {
      spawnSync('sleep', ['3'])
      expect(existsSync(join(dossier, 'survivante'))).toBe(false)
    }
  })

  it('le délai de la porte finit avant celui de Claude Code', () => {
    const delai = Number(/const DELAI_PORTE_S = ([\d_]+)/.exec(readFileSync('.claude/hooks/crochet.mjs', 'utf8'))?.[1]?.replaceAll('_', ''))
    const reglages = JSON.parse(readFileSync('.claude/settings.json', 'utf8')) as {
      hooks: { PreToolUse: { hooks: { command: string; timeout: number }[] }[] }
    }
    const crochet = reglages.hooks.PreToolUse.flatMap((m) => m.hooks).find((h) => h.command.includes('porte-avant-commit'))
    expect(delai).toBeGreaterThan(0)
    expect(delai).toBeLessThan(crochet?.timeout ?? 0)
  })

  // S510 : le crochet du dossier d'origine jugeait l'arbre d'origine, pas le
  // worktree où le commit se fait.
  it('un commit fait dans un worktree fait juger ce worktree, pas le dossier du crochet', () => {
    dossier = mkdtempSync(join(tmpdir(), 'crochet-'))
    const origine = join(dossier, 'origine')
    const arbre = join(dossier, 'arbre')
    const ailleurs = join(dossier, 'ailleurs')
    mkdirSync(join(origine, '.claude', 'hooks'), { recursive: true })
    mkdirSync(ailleurs)
    copyFileSync('.claude/hooks/crochet.mjs', join(origine, '.claude', 'hooks', 'crochet.mjs'))
    const git = (...args: string[]) => {
      const r = spawnSync('git', ['-C', origine, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], { encoding: 'utf8' })
      expect(r.status, r.stderr).toBe(0)
    }
    git('init', '-q')
    git('commit', '-q', '--allow-empty', '-m', 'a')
    git('worktree', 'add', '-q', arbre)
    // Un autre dépôt, avec ses propres outils : on ne lance pas son code.
    const etranger = join(dossier, 'etranger')
    expect(spawnSync('git', ['init', '-q', etranger]).status).toBe(0)
    // Un faux tsx dans chaque arbre : il dit d'où il a été lancé.
    for (const d of [origine, arbre, etranger]) {
      mkdirSync(join(d, 'node_modules', 'tsx', 'dist'), { recursive: true })
      mkdirSync(join(d, 'outils'), { recursive: true })
      writeFileSync(join(d, 'node_modules', 'tsx', 'dist', 'cli.mjs'), 'process.stdout.write(process.cwd())')
      writeFileSync(join(d, 'outils', 'crochet.ts'), '')
    }
    const mjs = join(origine, '.claude', 'hooks', 'crochet.mjs')
    const juge = (cwd: string) => {
      const stdin = JSON.stringify({ cwd, tool_input: { command: 'git commit -m x' } })
      return realpathSync(lancer(mjs, 'porte-avant-commit', stdin).stdout)
    }
    expect(juge(arbre)).toBe(realpathSync(arbre))
    expect(juge(join(arbre, 'outils'))).toBe(realpathSync(arbre))
    // Un dossier hors du dépôt, ou un dossier disparu : la racine du projet.
    expect(juge(ailleurs)).toBe(realpathSync(origine))
    expect(juge(join(dossier, 'absent'))).toBe(realpathSync(origine))
    expect(juge(etranger)).toBe(realpathSync(origine))
    // Un commit qui vise un autre arbre que celui qu'on juge est refusé.
    const brut = (cwd: string, command: string) =>
      lancer(mjs, 'porte-avant-commit', JSON.stringify({ cwd, tool_input: { command } })).stdout
    for (const [cwd, vise] of [[origine, arbre], [arbre, origine]]) {
      for (const c of [`cd ${vise} && git commit -m x`, `cd "${vise}"; git commit -m x`, `git -C ${vise} commit -m x`]) {
        expect(brut(cwd, c), c).toContain('"permissionDecision":"deny"')
      }
      expect(brut(cwd, `cd ${cwd} && git commit -m x`)).not.toContain('deny')
      expect(brut(cwd, `git -C ${etranger} commit -m x`)).not.toContain('deny')
      expect(brut(cwd, `cd ${vise} && git status`)).not.toContain('deny')
    }
  })

  it('un crochet au nom inconnu ne se tait pas : il sort en erreur, avec la raison', () => {
    const r = lancer('.claude/hooks/crochet.mjs', 'inconnu', entree('git status'))
    expect(r.status).toBe(1)
    expect(r.stderr).toContain('crochet inconnu')
  })
})
