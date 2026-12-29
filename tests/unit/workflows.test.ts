import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * S334 (revue globale du 19/10, C6 à C9) : ce que le relecteur de workflows
 * vérifiait à la main, tenu par un test.
 */
const workflows = readdirSync('.github/workflows')
  .filter((f) => f.endsWith('.yml'))
  .map((f) => ({ f, texte: readFileSync(`.github/workflows/${f}`, 'utf8') }))

describe('les workflows', () => {
  it('C7 : chaque action est épinglée par un SHA complet, l’étiquette en commentaire', () => {
    const mal = workflows.flatMap(({ f, texte }) =>
      [...texte.matchAll(/uses:\s*([^\s#]+)(.*)$/gm)]
        .filter((m) => !/@[0-9a-f]{40}$/.test(m[1]) || !/#\s*v\d/.test(m[2]))
        .map((m) => `${f} : ${m[1]}`),
    )
    expect(mal).toEqual([])
  })

  it('C7 : Dependabot surveille les actions', () => {
    const d = readFileSync('.github/dependabot.yml', 'utf8')
    expect(d).toMatch(/package-ecosystem:\s*["']?github-actions/)
  })

  it('S351 : Dependabot propose npm une fois par mois, groupé, sans les majeures', () => {
    // Le bloc entier, ligne à ligne et sans commentaires : des expressions
    // éparses laissaient passer un groupe vide, un `ignore` en commentaire
    // ou inversé avec le groupe (revue adverse S351, sept mutations).
    const lignes = readFileSync('.github/dependabot.yml', 'utf8')
      .split('\n')
      .map((l) => l.replace(/\s+#.*$/, '').trimEnd())
      .filter((l) => l.trim() !== '' && !l.trim().startsWith('#'))
    const debut = lignes.indexOf('  - package-ecosystem: npm')
    expect(debut).toBeGreaterThan(-1)
    const fin = lignes.findIndex((l, i) => i > debut && l.startsWith('  - '))
    expect(lignes.slice(debut, fin === -1 ? undefined : fin)).toEqual([
      '  - package-ecosystem: npm',
      '    directory: /',
      '    schedule:',
      '      interval: monthly',
      '    open-pull-requests-limit: 1',
      '    groups:',
      '      mineures-et-correctifs:',
      '        patterns: ["*"]',
      '        update-types: ["minor", "patch"]',
      '    ignore:',
      '      - dependency-name: "*"',
      '        update-types: ["version-update:semver-major"]',
    ])
  })

  it('C8 : le déploiement de Pages ne coupe pas une publication en cours', () => {
    const ci = workflows.find((w) => w.f === 'ci.yml')?.texte ?? ''
    expect(ci).toMatch(/group:\s*pages/)
    expect(ci).not.toMatch(/group:\s*pages\s*\n(?:\s*#.*\n)*\s*cancel-in-progress:\s*true/)
  })

  it('S621 : une PR n’a qu’un run, avec les deux lignes exigées, et sans les navigateurs informatifs', () => {
    const ci = workflows.find((w) => w.f === 'ci.yml')?.texte ?? ''
    // Toute la rubrique `on:` : un `push` sans branche doublait chaque PR.
    expect(/^on:\n((?: {2}.*\n)+)/m.exec(ci)?.[1]).toBe('  push:\n    branches: [main]\n  pull_request:\n  workflow_dispatch:\n')
    const job = (nom: string) => new RegExp(`\\n {2}${nom}:\\n([\\s\\S]*?)(?=\\n {2}[\\w-]+:\\n|$)`).exec(ci)?.[1] ?? ''
    expect(job('navigateurs')).toMatch(/^ {4}if: github\.event_name != 'pull_request'$/m)
    // La protection de `main` attend ces deux noms : un job écarté compte comme vert.
    for (const nom of ['porte', 'visuel']) {
      expect(job(nom), nom).toMatch(/runs-on/)
      expect(job(nom), nom).not.toMatch(/^ {4}if:/m)
    }
  })

  it('C9 : la sonde de la page publiée reçoit l’empreinte du build de ce commit', () => {
    const ci = workflows.find((w) => w.f === 'ci.yml')?.texte ?? ''
    const sonde = ci.slice(ci.indexOf('\n  page-publiee:'))
    // S641 : sans cette adresse, la sonde mesurerait le `dist/` du runner et resterait verte.
    expect(sonde).toContain('MOUSSE_URL: ${{ needs.deploiement.outputs.page_url }}')
    // Calculée avant la sonde, et jamais vide (revue adverse S334 : vide, la sonde se taisait).
    const calcul = sonde.indexOf('echo "MOUSSE_EMPREINTE=$E"')
    expect(calcul).toBeGreaterThan(-1)
    expect(sonde.indexOf('test -n "$E"')).toBeGreaterThan(-1)
    expect(sonde.indexOf('test -n "$E"')).toBeLessThan(calcul)
    expect(calcul).toBeLessThan(sonde.indexOf('Sonder la page publiée'))
    expect(readFileSync('tests/e2e/page-deployee.spec.ts', 'utf8')).toMatch(/process\.env\['MOUSSE_EMPREINTE'\]/)
  })

  it('C9 : chaque job de chaque workflow a son timeout-minutes (revue S334 : pas seulement ci.yml)', () => {
    const jobs = workflows.flatMap(({ f, texte }) =>
      texte
        .slice(texte.indexOf('\njobs:'))
        .split(/\n {2}(?=[\w-]+:\n)/)
        .slice(1)
        .map((j) => ({ nom: `${f} : ${j.split(':')[0] ?? ''}`, j })),
    )
    expect(jobs.length).toBeGreaterThan(6)
    expect(jobs.filter(({ j }) => !/\n {4}timeout-minutes:/.test(j)).map(({ nom }) => nom)).toEqual([])
  })
})

describe('l’installation de Chromium a le temps de finir (S363, #221)', () => {
  // Mesuré le 27/10 (docs/stories/S363.md) : apt télécharge parfois à
  // 44 ko/s, environ 590 s ; le plus long succès dure 700 s.
  const DELAI_INSTALLATION_MIN = 15
  const jobs = workflows.flatMap(({ f, texte }) =>
    texte
      .slice(texte.indexOf('\njobs:'))
      .split(/\n {2}(?=[\w-]+:\n)/)
      .slice(1)
      .map((j) => {
        const delai = /\n {4}timeout-minutes: (\d+)/.exec(j)?.[1]
        const etapes = j.split(/\n {6}- /).slice(1)
        return { nom: `${f} : ${j.split(':')[0] ?? ''}`, delai: Number(delai), etapes }
      }),
  )
  const delaiEtape = (e: string) => Number(/\n {8}timeout-minutes: (\d+)/.exec(e)?.[1] ?? 0)

  it('chaque installation de Chromium a au moins 15 minutes', () => {
    const installations = jobs.flatMap(({ nom, etapes }) =>
      etapes.filter((e) => /playwright install[^\n]*chromium/.test(e)).map((e) => ({ nom, delai: delaiEtape(e) })),
    )
    expect(installations.length).toBeGreaterThanOrEqual(4)
    expect(installations.filter(({ delai }) => delai < DELAI_INSTALLATION_MIN).map(({ nom, delai }) => `${nom} (${String(delai)} min)`)).toEqual([])
  })

  it('chaque job a son délai, et la somme des délais déclarés de ses étapes reste en dessous', () => {
    expect(jobs.filter(({ delai }) => Number.isNaN(delai)).map(({ nom }) => nom), 'job sans timeout-minutes').toEqual([])
    const debordent = jobs
      .map(({ nom, delai, etapes }) => ({ nom, delai, somme: etapes.reduce((t, e) => t + delaiEtape(e), 0) }))
      .filter(({ delai, somme }) => somme >= delai)
    expect(debordent.map(({ nom, delai, somme }) => `${nom} : ${String(somme)} min d’étapes pour ${String(delai)} min de job`)).toEqual([])
  })
})

describe('visuel-references.yml : le job qui pousse ne committe que des images ordinaires (S360, #212)', () => {
  const texte = readFileSync('.github/workflows/visuel-references.yml', 'utf8')
  const job = texte.slice(texte.indexOf('\n  commit:'))
  const NOM = 'Refuser ce qui n’est pas une image ordinaire'
  // Le script de l'étape, tel que la CI l'exécute (bloc `run: |`, indentation retirée).
  const script = (() => {
    const debut = job.indexOf(`- name: ${NOM}`)
    if (debut < 0) return ''
    const lignes = job.slice(debut).split('\n')
    const run = lignes.findIndex((l) => l.trim() === 'run: |')
    const corps: string[] = []
    for (const l of lignes.slice(run + 1)) {
      if (l.trim() !== '' && !l.startsWith('          ')) break
      corps.push(l.slice(10))
    }
    return corps.join('\n')
  })()
  const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])

  const essayer = (poser: (dossier: string, racine: string) => void): boolean => {
    const racine = mkdtempSync(join(tmpdir(), 's360-'))
    const dossier = join(racine, 'tests/e2e/visuel.spec.ts-snapshots')
    mkdirSync(dossier, { recursive: true })
    writeFileSync(join(dossier, 'ok-mobile.png'), PNG)
    poser(dossier, racine)
    try {
      execFileSync('bash', ['-e', '-c', script], { cwd: racine, stdio: 'pipe' })
      return true
    } catch {
      return false
    } finally {
      rmSync(racine, { recursive: true, force: true })
    }
  }

  it('l’étape existe et vient avant le git add', () => {
    expect(script, `étape « ${NOM} » introuvable dans le job commit`).not.toBe('')
    expect(job.indexOf(`- name: ${NOM}`)).toBeLessThan(job.indexOf("git add 'tests/e2e"))
  })

  it('des PNG ordinaires passent', () => {
    expect(essayer(() => undefined)).toBe(true)
  })

  // S789 (#619). Le script est joué avec de vrais fichiers, juste sous et juste au-dessus.
  const poids = (octets: number) => Buffer.concat([PNG, Buffer.alloc(octets - PNG.length)])
  it('une image de 500 Ko passe, une plus lourde est refusée', () => {
    expect(essayer((dossier) => { writeFileSync(join(dossier, 'x.png'), poids(500 * 1024)) })).toBe(true)
    expect(essayer((dossier) => { writeFileSync(join(dossier, 'x.png'), poids(500 * 1024 + 1)) })).toBe(false)
  })

  it('vingt images passent, vingt et une sont refusées', () => {
    const poser = (n: number) => (dossier: string) => {
      for (let i = 0; i < n; i++) writeFileSync(join(dossier, `x${String(i)}.png`), PNG)
    }
    // Avec celle que pose déjà `essayer`.
    expect(essayer(poser(19))).toBe(true)
    expect(essayer(poser(20))).toBe(false)
  })

  it('les références du dépôt tiennent sous la moitié des plafonds', () => {
    const dossier = 'tests/e2e/visuel.spec.ts-snapshots'
    const images = readdirSync(dossier)
    expect(images.length).toBeLessThanOrEqual(10)
    for (const f of images) expect(statSync(join(dossier, f)).size, f).toBeLessThan(250 * 1024)
  })

  // Sous Windows, créer un lien demande le mode développeur (EPERM) ; la CI,
  // sous Linux, les joue toujours, et c'est elle qui exécute cette garde.
  const sansWindows = it.skipIf(process.platform === 'win32')

  sansWindows('un lien symbolique est refusé', () => {
    expect(
      essayer((dossier, racine) => {
        writeFileSync(join(racine, 'secret'), PNG)
        symlinkSync(join(racine, 'secret'), join(dossier, 'lien.png'))
      }),
    ).toBe(false)
  })

  sansWindows('le dossier lui-même en lien symbolique est refusé (revue adverse S360)', () => {
    expect(
      essayer((dossier, racine) => {
        const ailleurs = join(racine, 'ailleurs')
        mkdirSync(ailleurs)
        writeFileSync(join(ailleurs, 'ok-mobile.png'), PNG)
        rmSync(dossier, { recursive: true })
        symlinkSync(ailleurs, dossier)
      }),
    ).toBe(false)
  })

  it('le job qui pousse n’exécute que la garde et le commit : rien du dépôt ne voit son jeton', () => {
    const etapesRun = [...job.matchAll(/- name: ([^\n]+)\n {8}run:/g)].map((m) => m[1])
    expect(etapesRun).toEqual([NOM, 'Committer les références'])
    expect(job).not.toMatch(/\b(npm|npx|node|tsx)\b/)
  })

  it('un .png qui n’est pas une image, un autre fichier ou un dossier sont refusés', () => {
    expect(essayer((dossier) => { writeFileSync(join(dossier, 'faux.png'), 'pas une image'); })).toBe(false)
    expect(essayer((dossier) => { writeFileSync(join(dossier, 'note.txt'), PNG); })).toBe(false)
    expect(essayer((dossier) => { mkdirSync(join(dossier, 'sous-dossier')); })).toBe(false)
  })
})

describe('CODEOWNERS', () => {
  it('C6 : ce qui fait tourner la CI est sous la revue de Cédric', () => {
    const lignes = readFileSync('.github/CODEOWNERS', 'utf8')
      .split('\n')
      .map((l) => l.trim().split(/\s+/))
    for (const chemin of ['/package.json', '/package-lock.json', '/.claude/settings.json', '/playwright.config.ts', '/vite.config.ts'])
      expect(
        lignes.some(([motif, proprietaire]) => motif === chemin && proprietaire === '@Opaland'),
        chemin,
      ).toBe(true)
  })
})

// S380, puis S402 : chaque workflow qui fait écrire Claude (revue adverse S402).
// S403 (relecteur de workflows) : la liste se lit dans le dépôt, un nouveau
// workflow de l'IA ne peut plus y manquer (§4ter).
const REFUS_DE_PR = [
  { fichier: 'mot-du-mois.yml', variables: { MOIS: '2026-12' }, branche: 'ia/mot-du-mois-2026-12-42' },
  { fichier: 'grilles-horaires.yml', variables: { DATE: '2026-12-11' }, branche: 'ia/grilles-horaires-2026-12-11-42' },
  { fichier: 'relecture-ia.yml', variables: { DATE: '2026-12-15' }, branche: 'ia/relecture-a-confirmer-2026-12-15-42' },
]

const WORKFLOWS_IA = readdirSync('.github/workflows')
  .filter((f) => f.endsWith('.yml') && /secrets\.ANTHROPIC_API_KEY/.test(readFileSync(`.github/workflows/${f}`, 'utf8')))
  .sort()

it('les workflows qui reçoivent la clé de Claude sont ceux que ces tests suivent', () => {
  expect(WORKFLOWS_IA).toEqual(['grilles-horaires.yml', 'mot-du-mois.yml', 'relecture-ia.yml'])
  expect(REFUS_DE_PR.map((x) => x.fichier).sort()).toEqual(WORKFLOWS_IA)
})

describe.each(WORKFLOWS_IA)('S380 : %s, rédigé par Claude', (fichier) => {
  const texte = readFileSync(`.github/workflows/${fichier}`, 'utf8')
  const [rediger = '', proposer = ''] = texte.split(/^ {2}proposer:$/m)

  it('ne se lance qu’à la main', () => {
    expect(texte).toMatch(/^on:\n {2}workflow_dispatch:/m)
    expect(texte).not.toMatch(/^\s*(schedule|push|pull_request\w*):/m)
  })

  it('la clé n’est donnée qu’une fois, à l’étape qui appelle Claude, dans un job qui ne peut que lire', () => {
    expect(texte.match(/secrets\.ANTHROPIC_API_KEY/g)).toHaveLength(1)
    expect(rediger).toMatch(/permissions:\n {6}contents: read\n {4}outputs:/)
    expect(proposer).not.toMatch(/secrets\./)
  })

  it('le job qui ouvre la PR valide le fichier par son schéma avant', () => {
    const valider = proposer.indexOf('outils/valider-ia.ts')
    expect(valider).toBeGreaterThan(-1)
    expect(valider).toBeLessThan(proposer.indexOf('gh pr create'))
  })
})

describe('S380 (suite) : un workflow que GitHub refuse ne tourne jamais', () => {
  it('aucun « name: » non cité ne contient « : » (YAML invalide, run à zéro job)', () => {
    const mal = workflows.flatMap(({ f, texte }) =>
      texte
        .split('\n')
        .filter((l) => /^\s*(?:-\s+)?name:\s+[^'"\s]/.test(l) && /:\s/.test(l.replace(/^\s*(?:-\s+)?name:\s+/, '')))
        .map((l) => `${f} : ${l.trim()}`),
    )
    expect(mal).toEqual([])
  })
})

describe.each(REFUS_DE_PR)('S388 (#322) : quand GitHub refuse la PR de $fichier, le run dit quoi faire', ({ fichier, variables, branche }) => {
  const texte = readFileSync(`.github/workflows/${fichier}`, 'utf8')
  const depuis = texte.slice(texte.indexOf('- name: Ouvrir la PR'))
  const bloc = depuis.slice(depuis.indexOf('run: |') + 'run: |'.length)
  const lignes = bloc.split('\n').slice(1)
  const fin = lignes.findIndex((l) => l !== '' && !l.startsWith(' '.repeat(10)))
  const script = (fin === -1 ? lignes : lignes.slice(0, fin)).map((l) => l.slice(10)).join('\n')

  const REFUS = 'GitHub Actions is not permitted to create or approve pull requests'

  function lancer(erreurGh: string | null, avertissement = ''): { code: number; resume: string; journal: string } {
    const dossier = mkdtempSync(join(tmpdir(), 's388-'))
    try {
      const bin = join(dossier, 'bin')
      mkdirSync(bin)
      writeFileSync(join(bin, 'git'), '#!/bin/sh\nexit 0\n', { mode: 0o755 })
      writeFileSync(
        join(bin, 'gh'),
        erreurGh === null
          ? `#!/bin/sh\necho "${avertissement}" >&2\necho https://github.com/o/r/pull/1\n`
          : `#!/bin/sh\necho "${erreurGh}" >&2\nexit 1\n`,
        { mode: 0o755 },
      )
      const resume = join(dossier, 'resume.md')
      writeFileSync(resume, '')
      writeFileSync(join(dossier, 'etape.sh'), script)
      let code = 0
      let journal = ''
      try {
        // La sortie d'erreur, lue aussi quand l'étape réussit.
        journal = execFileSync('bash', ['-c', 'bash -e "$0" 2>&1', join(dossier, 'etape.sh')], {
          stdio: 'pipe',
          encoding: 'utf8',
          env: {
            PATH: `${bin}:${process.env.PATH ?? ''}`,
            ...variables,
            GITHUB_RUN_ID: '42',
            GITHUB_REPOSITORY: 'Opaland/Brewery-map',
            GITHUB_SERVER_URL: 'https://github.com',
            GITHUB_STEP_SUMMARY: resume,
            RUNNER_TEMP: dossier,
          },
        })
      } catch (e) {
        code = (e as { status?: number }).status ?? 1
      }
      return { code, resume: readFileSync(resume, 'utf8'), journal }
    } finally {
      rmSync(dossier, { recursive: true, force: true })
    }
  }

  it('le script de l’étape est bien trouvé', () => {
    expect(script).toContain('gh pr create')
  })

  it('refus : l’étape échoue, et le résumé donne le réglage et le lien vers la branche poussée', () => {
    const { code, resume } = lancer(REFUS)
    expect(code).not.toBe(0)
    expect(resume).toContain(REFUS)
    expect(resume).toContain('Allow GitHub Actions to create and approve pull requests')
    expect(resume).toContain('nouveau lancement')
    expect(resume).toContain('Settings → Actions → General')
    expect(resume).toContain(
      `https://github.com/Opaland/Brewery-map/compare/main...${branche}?expand=1`,
    )
  })

  it('succès : l’étape réussit et le résumé ne parle pas du réglage', () => {
    const { code, resume } = lancer(null)
    expect(code).toBe(0)
    expect(resume).not.toContain('Allow GitHub Actions')
  })

  it('succès avec un avertissement de gh : le journal le garde (S623, #367)', () => {
    const { code, journal } = lancer(null, 'Warning: 1 uncommitted change')
    expect(code).toBe(0)
    expect(journal).toContain('Warning: 1 uncommitted change')
  })

  it('autre échec : le résumé recopie l’erreur et ne fait pas cocher le réglage (revue adverse S388)', () => {
    const { code, resume } = lancer('HTTP 502: Bad Gateway')
    expect(code).not.toBe(0)
    expect(resume).toContain('HTTP 502: Bad Gateway')
    expect(resume).toContain('Cause non reconnue')
    expect(resume).not.toContain('Allow GitHub Actions')
    expect(resume).toContain(`compare/main...${branche}?expand=1`)
  })
})

describe('S722 (#277) : les empreintes partent avec la page', () => {
  it('la porte les écrit avant de publier dist/', () => {
    const ci = readFileSync('.github/workflows/ci.yml', 'utf8')
    const ecrites = ci.indexOf('npx tsx outils/empreintes.ts dist')
    expect(ecrites).toBeGreaterThan(-1)
    expect(ecrites).toBeLessThan(ci.indexOf('actions/upload-pages-artifact'))
  })
})

describe('S736 (#277) : la page publiée porte son attestation de provenance', () => {
  const ci = readFileSync('.github/workflows/ci.yml', 'utf8')
  const job = (nom: string) => new RegExp(`\\n {2}${nom}:\\n([\\s\\S]*?)(?=\\n(?: {2}#.*\\n)* {2}[\\w-]+:\\n|$)`).exec(ci)?.[1] ?? ''
  const attestation = job('attestation')
  const etapes = attestation.split(/\n {6}- /).slice(1)
  const script = (/\n {8}run: \|\n((?: {10}.*\n|\n)+)/.exec(attestation)?.[1] ?? '').replace(/^ {10}/gm, '')
  const attestations = etapes.filter((e) => e.includes('uses: actions/attest-build-provenance@'))

  it('CA1 : de main seulement, après la porte, avec les seuls droits d’attester', () => {
    expect(attestation).toMatch(/^ {4}needs: porte$/m)
    expect(attestation).toMatch(/^ {4}if: github\.ref == 'refs\/heads\/main' && github\.event_name != 'pull_request'$/m)
    expect(/\n {4}permissions:\n((?: {6}.*\n)+)/.exec(attestation)?.[1]).toBe('      id-token: write\n      attestations: write\n')
    expect(workflows.flatMap(({ texte }) => texte.match(/attestations: write/g) ?? [])).toHaveLength(1)
  })

  it('CA2 : rien du dépôt n’y tourne, et il lit l’artefact que Pages publie', () => {
    expect(attestation).toContain('uses: actions/download-artifact@')
    expect(attestation).toMatch(/^ {10}name: github-pages$/m)
    expect(attestation).not.toMatch(/actions\/checkout|\b(npm|npx|node|tsx)\b/)
    expect(etapes.filter((e) => /\n {8}run:/.test(e))).toHaveLength(1)
    // Le nom par défaut : un autre nom ferait attester un autre artefact.
    expect(job('porte')).not.toMatch(/name: github-pages/)
  })

  /** Joue le script sur un artefact jetable de `n` fichiers. */
  const jouer = (n: number) => {
    const d = mkdtempSync(join(tmpdir(), 's736-'))
    try {
      const site = join(d, 'source')
      mkdirSync(join(site, 'brasseries/une brasserie'), { recursive: true })
      mkdirSync(join(d, 'artifact'))
      writeFileSync(join(site, 'brasseries/une brasserie/index.html'), 'a')
      writeFileSync(join(site, '-tiret.txt'), 'b')
      for (let i = 2; i < n; i++) writeFileSync(join(site, `f${String(i)}`), String(i))
      execFileSync('tar', ['-cf', join(d, 'artifact/artifact.tar'), '-C', site, '.'])
      let code = 0
      try {
        execFileSync('bash', ['-c', script], { cwd: d, stdio: 'pipe' })
      } catch (e) {
        code = (e as { status: number }).status
      }
      const lots = code === 0 ? readdirSync(join(d, 'lots')).sort() : []
      const lignes = lots.map((l) => readFileSync(join(d, 'lots', l), 'utf8').trimEnd().split('\n'))
      return { code, lots, lignes }
    } finally {
      rmSync(d, { recursive: true, force: true })
    }
  }
  // `sha256sum`, `find -printf` : la CI (Linux) les a, Windows et macOS non.
  const sousLinux = it.skipIf(process.platform !== 'linux')

  sousLinux('CA3 : chaque fichier de l’artefact est dans un lot d’au plus 1000', () => {
    const r = jouer(2500)
    expect(r.code).toBe(0)
    expect(r.lots).toEqual(['lot-0', 'lot-1', 'lot-2'])
    expect(r.lignes.map((l) => l.length)).toEqual([1000, 1000, 500])
    const tout = r.lignes.flat()
    const empreinte = (c: string) => createHash('sha256').update(c).digest('hex')
    expect(tout).toContain(`${empreinte('a')}  brasseries/une brasserie/index.html`)
    expect(tout).toContain(`${empreinte('b')}  -tiret.txt`)
    expect(new Set(tout).size).toBe(2500)
  })

  sousLinux('CA3 : au-delà de 4000 fichiers, le job échoue au lieu d’en oublier', () => {
    expect(jouer(4001).code).not.toBe(0)
  })

  it('CA3 : un appel à l’action par lot possible', () => {
    expect(attestations.map((e) => /subject-checksums: (\S+)/.exec(e)?.[1])).toEqual(['lots/lot-0', 'lots/lot-1', 'lots/lot-2', 'lots/lot-3'])
    expect(attestations[0]).not.toMatch(/\n {8}if:/)
    for (const i of [1, 2, 3]) expect(attestations[i]).toContain(`if: hashFiles('lots/lot-${String(i)}') != ''`)
  })

  it('CA4 : la publication n’attend pas l’attestation', () => {
    expect(job('deploiement')).toMatch(/^ {4}needs: porte$/m)
  })

  it('CA5 : SECURITY.md dit comment vérifier, contre ci.yml sur main', () => {
    const doc = readFileSync('SECURITY.md', 'utf8')
    expect(doc).toContain('gh attestation verify')
    expect(doc).toContain('--signer-workflow Opaland/Brewery-map/.github/workflows/ci.yml')
    expect(doc).toContain('--source-ref refs/heads/main')
    expect(doc).not.toContain('reste à faire')
  })
})

describe('S731 : la CI pose l’étiquette de version', () => {
  const ci = readFileSync('.github/workflows/ci.yml', 'utf8')
  const job = /\n {2}etiquette:\n([\s\S]*?)(?=\n {2}[\w-]+:\n|$)/.exec(ci)?.[1] ?? ''
  const script = (/\n {8}run: \|\n((?: {10}.*\n|\n)+)/.exec(job)?.[1] ?? '').replace(/^ {10}/gm, '')

  /** Un dépôt jetable et un `gh` de façade qui note ce qu’on lui demande. */
  const jouer = (versions: string[], { etiquettes = [] as string[], refus = [] as string[] } = {}) => {
    const d = mkdtempSync(join(tmpdir(), 'etiquette-'))
    const git = (...a: string[]) => execFileSync('git', a, { cwd: d, encoding: 'utf8' }).trim()
    git('init', '-q')
    const shas = versions.map((v, i) => {
      writeFileSync(join(d, 'package.json'), JSON.stringify({ version: v, i }))
      git('add', 'package.json')
      git('-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', 'commit', '-qm', v)
      return git('rev-parse', 'HEAD')
    })
    for (const e of etiquettes) git('tag', e)
    const gh = `#!/bin/bash
for a in "$@"; do case "$a" in ref=*) r="\${a#ref=refs/tags/}";; sha=*) s="\${a#sha=}";; esac; done
[ -z "$r" ] && exit 1
case " ${refus.join(' ')} " in *" $r "*) exit 1;; esac
echo "$r $s" >> poses
`
    writeFileSync(join(d, 'gh'), gh, { mode: 0o755 })
    let code = 0
    let sortie: string
    try {
      sortie = execFileSync('bash', ['-c', script], {
        cwd: d,
        encoding: 'utf8',
        env: { ...process.env, PATH: `${d}:${process.env['PATH'] ?? ''}`, GITHUB_REPOSITORY: 'o/r' },
      })
    } catch (e) {
      const err = e as { status: number; stdout: string }
      code = err.status
      sortie = err.stdout
    }
    let poses: string[] = []
    try {
      poses = readFileSync(join(d, 'poses'), 'utf8').trim().split('\n')
    } catch {
      // Rien de posé.
    }
    rmSync(d, { recursive: true, force: true })
    return { code, sortie, poses, shas }
  }

  it('le script de l’étape est bien trouvé', () => {
    expect(script).toContain('git/refs')
  })

  it('CA1 : chaque version ≥ 1.0.0 sur le commit qui l’a portée en premier', () => {
    const r = jouer(['0.1.0', '1.0.0', '1.0.0', '1.0.1'])
    expect(r.code).toBe(0)
    expect(r.poses).toEqual([`v1.0.0 ${r.shas[1] ?? ''}`, `v1.0.1 ${r.shas[3] ?? ''}`])
  })

  it('CA2 : les étiquettes déjà là ne sont pas refaites', () => {
    const r = jouer(['1.0.0', '1.0.1'], { etiquettes: ['v1.0.0', 'v1.0.1'] })
    expect(r).toMatchObject({ code: 0, poses: [] })
  })

  it('CA3 : un refus sur une ancienne avertit, un refus sur celle du jour échoue', () => {
    const ancienne = jouer(['1.0.0', '1.0.1'], { refus: ['v1.0.0'] })
    expect(ancienne.code).toBe(0)
    expect(ancienne.sortie).toContain('::warning::')
    expect(ancienne.poses).toEqual([`v1.0.1 ${ancienne.shas[1] ?? ''}`])
    const duJour = jouer(['1.0.0', '1.0.1'], { refus: ['v1.0.1'] })
    expect(duJour.code).toBe(1)
    expect(duJour.sortie).toContain('::error::')
  })

  it('CA4 : de main, après la sonde, seul à écrire, sans rien exécuter du dépôt', () => {
    expect(job).toMatch(/^ {4}needs: page-publiee$/m)
    expect(job).toMatch(/^ {4}if: github\.ref == 'refs\/heads\/main'$/m)
    expect(job).toMatch(/contents: write/)
    expect(ci.match(/contents: write/g)).toHaveLength(1)
    expect(job).toMatch(/persist-credentials: false/)
    expect(job).not.toMatch(/npm |npx |node /)
  })
})

describe('S731 : la page « Releases » se lit', () => {
  const ci = readFileSync('.github/workflows/ci.yml', 'utf8')
  const bloc = ci.slice(ci.indexOf('- name: Publier les notes de chaque version'))
  const script = (/\n {8}run: \|\n((?: {10}.*\n|\n)+)/.exec(bloc)?.[1] ?? '').replace(/^ {10}/gm, '')

  it('CA5 : une Release par version étiquetée, l’ancienne sans le titre de dernière, mise à jour si elle existe', () => {
    const d = mkdtempSync(join(tmpdir(), 'release-'))
    const git = (...a: string[]) => execFileSync('git', a, { cwd: d, encoding: 'utf8' })
    git('init', '-q')
    writeFileSync(join(d, 'package.json'), '{"version":"1.0.2"}')
    mkdirSync(join(d, 'docs/releases'), { recursive: true })
    for (const v of ['1.0.0', '1.0.1', '1.0.2', '1.0.3']) writeFileSync(join(d, `docs/releases/v${v}.md`), v)
    git('add', '.')
    git('-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', 'commit', '-qm', 'v')
    // v1.0.0 a déjà sa Release ; v1.0.3 n’a pas d’étiquette.
    const gh = `#!/bin/bash
a="$*"
case "$a" in
  *git/ref/tags/v1.0.3*) exit 1;;
  *git/ref/tags/*) exit 0;;
  *releases/tags/v1.0.0*) echo 7;;
  *releases/tags/*) exit 1;;
  *PATCH*) echo "maj $4" >> vu;;
  *) echo "$a" | grep -o 'tag_name=[^ ]*\\|make_latest=[^ ]*' | tr '\\n' ' ' >> vu; echo >> vu;;
esac
`
    writeFileSync(join(d, 'gh'), gh, { mode: 0o755 })
    execFileSync('bash', ['-c', script], {
      cwd: d,
      env: { ...process.env, PATH: `${d}:${process.env['PATH'] ?? ''}`, GITHUB_REPOSITORY: 'o/r' },
    })
    const vu = readFileSync(join(d, 'vu'), 'utf8').trim().split('\n').map((l) => l.trim())
    rmSync(d, { recursive: true, force: true })
    expect(vu).toEqual([
      'maj repos/o/r/releases/7',
      'tag_name=v1.0.1 make_latest=false',
      'tag_name=v1.0.2 make_latest=true',
    ])
  })
})
