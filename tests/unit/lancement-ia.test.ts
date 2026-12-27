import { spawnSync } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { dateDuLancement } from '../../outils/date-ia'

describe('dateDuLancement (S620, #427)', () => {
  it('prend la date du workflow, sinon celle du jour', () => {
    const minuit = new Date('2027-01-01T00:00:01Z')
    expect(dateDuLancement({ DATE_IA: '2026-12-31' }, minuit)).toBe('2026-12-31')
    expect(dateDuLancement({}, minuit)).toBe('2027-01-01')
  })
  it.each(['relecture-ia', 'bieres-ia', 'grilles-ia'])('outils/%s.ts ne calcule pas sa date lui-même', (outil) => {
    const source = readFileSync(`outils/${outil}.ts`, 'utf8')
    expect(source).toContain('const date = dateDuLancement()')
    expect(source).not.toContain('new Date()')
  })
  it.each(['31/12/2026', '2026-13-01', '../../data'])('refuse « %s »', (d) => {
    expect(() => dateDuLancement({ DATE_IA: d })).toThrow(/DATE_IA illisible/)
  })
})

/** Le script d'une étape, tel que GitHub le donne à bash. */
function scriptDe(workflow: string, id: string): string {
  const lignes = readFileSync(`.github/workflows/${workflow}`, 'utf8').split('\n')
  const debut = lignes.findIndex((l, i) => i > lignes.indexOf(`        id: ${id}`) && l === '        run: |') + 1
  const fin = lignes.findIndex((l, i) => i >= debut && l !== '' && !l.startsWith('          '))
  return lignes.slice(debut, fin).map((l) => l.slice(10)).join('\n')
}

// Les workflows tournent sous Linux ; le poste Windows n'a pas toujours bash (S302).
describe.skipIf(process.platform === 'win32')('l’étape qui appelle Claude, exécutée avec un faux `npx` (S620)', () => {
  let d = ''
  beforeEach(() => {
    d = mkdtempSync(join(tmpdir(), 'lancement-ia-'))
    mkdirSync(join(d, 'bin'))
    mkdirSync(join(d, 'curation/ia'), { recursive: true })
    // Note l'outil et la date reçue, et écrit le fichier de cet outil.
    writeFileSync(
      join(d, 'bin/npx'),
      `#!/bin/sh
echo "$2 $DATE_IA" >> appels
case "$2" in
  *relecture-ia*) touch "curation/ia/relecture-a-confirmer-$DATE_IA.json" ;;
  *grilles-ia*) touch "curation/ia/grilles-horaires-$DATE_IA.json" ;;
esac
`,
    )
    chmodSync(join(d, 'bin/npx'), 0o755)
    // Une horloge qui passe minuit après sa première lecture.
    writeFileSync(join(d, 'bin/date'), '#!/bin/sh\nif [ -f lue ]; then echo 2027-01-01; else touch lue; echo 2026-12-31; fi\n')
    chmodSync(join(d, 'bin/date'), 0o755)
  })
  afterEach(() => {
    rmSync(d, { recursive: true, force: true })
  })
  const lancer = (workflow: string) => {
    const r = spawnSync('bash', ['-e', '-c', scriptDe(workflow, 'redaction')], {
      cwd: d,
      encoding: 'utf8',
      env: { PATH: `${join(d, 'bin')}${delimiter}${process.env.PATH ?? ''}`, GITHUB_OUTPUT: join(d, 'sortie') },
    })
    const lire = (f: string) => {
      try {
        return readFileSync(join(d, f), 'utf8')
      } catch {
        return ''
      }
    }
    return { code: r.status, erreur: r.stderr, appels: lire('appels'), sortie: lire('sortie') }
  }

  it.each([
    ['relecture-ia.yml', 'outils/relecture-ia.ts 2026-12-31\noutils/bieres-ia.ts 2026-12-31\n'],
    ['grilles-horaires.yml', 'outils/grilles-ia.ts 2026-12-31\n'],
  ])('%s donne sa date à l’outil, et retrouve son fichier', (workflow, appels) => {
    expect(lancer(workflow)).toMatchObject({ code: 0, appels, sortie: 'date=2026-12-31\necrit=oui\n' })
  })

  it.each(['relecture-a-confirmer', 'bieres'])('un second lancement du jour s’arrête avant tout appel (%s déjà là)', (nom) => {
    writeFileSync(join(d, `curation/ia/${nom}-2026-12-31.json`), '{}')
    const r = lancer('relecture-ia.yml')
    expect(r).toMatchObject({ code: 1, appels: '' })
    expect(r.erreur).toMatch(/déjà dans le dépôt/)
    expect(r.sortie).not.toMatch(/ecrit=oui/)
  })
})
