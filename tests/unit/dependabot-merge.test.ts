import { execFileSync } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { describe, expect, it } from 'vitest'

/** S732 : le script du workflow, tel que la CI l'exécute, avec un faux `gh`. */
const texte = readFileSync('.github/workflows/dependabot-merge.yml', 'utf8')
const script = texte
  .slice(texte.indexOf('        run: |\n') + '        run: |\n'.length)
  .split('\n')
  .map((l) => l.slice(10))
  .join('\n')

// Le faux `gh` note chaque appel et applique le vrai filtre `--jq` à un JSON factice.
const FAUX_GH = `#!/usr/bin/env bash
echo "$*" >> "$JOURNAL"
filtre="\${!#}"
case "$*" in
  *pulls?state=open*) printf '%s' "$PRS" | jq -r "$filtre" ;;
  *jobs?per_page*) printf '%s' "$JOBS" | jq -r "$filtre" ;;
  *compare/*) printf '%s' "$RETARD" ;;
esac
`

const pr = (auteur = 'dependabot[bot]', sha = 'abc') => [{ number: 7, user: { login: auteur }, head: { sha } }]
const jobs = (porte = 'success', visuel = 'success') => ({
  jobs: [
    { name: 'porte', conclusion: porte },
    { name: 'visuel', conclusion: visuel },
    { name: 'commit', conclusion: 'success' },
  ],
})

function jouer(prs = pr(), verdicts = jobs(), retard = '0'): string {
  const dossier = mkdtempSync(join(tmpdir(), 's732-'))
  try {
    const gh = join(dossier, 'gh')
    writeFileSync(gh, FAUX_GH)
    chmodSync(gh, 0o755)
    const journal = join(dossier, 'journal')
    writeFileSync(journal, '')
    execFileSync('bash', ['-c', script], {
      stdio: 'pipe',
      env: {
        ...process.env,
        PATH: `${dossier}${delimiter}${process.env['PATH'] ?? ''}`,
        JOURNAL: journal,
        PRS: JSON.stringify(prs),
        JOBS: JSON.stringify(verdicts),
        RETARD: retard,
        DEPOT: 'o/d',
        PROPRIETAIRE: 'o',
        BRANCHE: 'dependabot/x',
        SHA: 'abc',
        RUN: '1',
      },
    })
    return readFileSync(journal, 'utf8')
  } finally {
    rmSync(dossier, { recursive: true, force: true })
  }
}

// Le script est du bash : la CI, sous Linux, le joue toujours.
describe.skipIf(process.platform === 'win32')('dependabot-merge.yml (S732)', () => {
  it('porte et visuel vertes : merge au commit testé, puis CI de main', () => {
    const appels = jouer()
    expect(appels).toContain('-X PUT repos/o/d/pulls/7/merge -f sha=abc')
    expect(appels).toContain('workflow run ci.yml --repo o/d --ref main')
  })

  it('visuel ou porte rouge : rien n’est mergé', () => {
    expect(jouer(pr(), jobs('success', 'failure'))).not.toContain('PUT')
    expect(jouer(pr(), jobs('failure', 'success'))).not.toContain('PUT')
  })

  it('autre auteur, ou commit dépassé : rien n’est mergé', () => {
    expect(jouer(pr('quelquun'))).not.toContain('PUT')
    expect(jouer(pr('dependabot[bot]', 'def'))).not.toContain('PUT')
  })

  it('PR en retard sur main : le run échoue sans merger', () => {
    expect(() => jouer(pr(), jobs(), '1')).toThrow()
  })

  it('ne part que d’un run de PR, réussi, de Dependabot, sur ce dépôt', () => {
    for (const condition of [
      "github.event.workflow_run.event == 'pull_request' &&",
      "github.event.workflow_run.conclusion == 'success' &&",
      "github.event.workflow_run.actor.login == 'dependabot[bot]' &&",
      'github.event.workflow_run.head_repository.full_name == github.repository',
    ])
      expect(texte).toContain(condition)
    expect(texte).not.toContain('actions/checkout')
    expect(texte).toContain(`workflows: ['${/^name: (.+)$/m.exec(readFileSync('.github/workflows/ci.yml', 'utf8'))?.[1] ?? ''}']`)
  })
})
