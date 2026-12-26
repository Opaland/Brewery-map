import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// S432, demande de Cédric du 26/12 : quatre rubriques, application et moteur.
const lire = (f: string) => (existsSync(f) ? readFileSync(f, 'utf8') : '')
const changelog = lire('CHANGELOG.md')
const PARTIES = ['Application', 'Moteur']
const RUBRIQUES = ['Nouveauté feature', 'Nouveauté enabler', 'Nouveauté bug', 'Nouveauté technical enabler']

describe('CHANGELOG.md (S432)', () => {
  it('range chaque entrée sous une date, une partie et une rubrique', () => {
    let date = ''
    let partie = ''
    let rubrique = ''
    let entrees = 0
    for (const l of changelog.split(/\r?\n/)) {
      if (l.startsWith('## ')) {
        expect(l).toMatch(/^## \d{4}-\d{2}-\d{2}$/)
        ;[date, partie, rubrique] = [l, '', '']
      } else if (l.startsWith('### ')) {
        expect(PARTIES).toContain(l.slice(4))
        ;[partie, rubrique] = [l, '']
      } else if (l.startsWith('#### ')) {
        expect(RUBRIQUES).toContain(l.slice(5))
        rubrique = l
      } else if (l.startsWith('- ') && date !== '') {
        expect([partie, rubrique], l).not.toContain('')
        entrees++
      }
    }
    expect(entrees).toBeGreaterThan(0)
  })

  it('cite chaque sprint à partir de S430', () => {
    const sprints = [...lire('docs/SPRINTS.md').matchAll(/^## S(\d+)\b/gm)].map((m) => Number(m[1])).filter((n) => n >= 430)
    expect(sprints.length).toBeGreaterThan(0)
    for (const n of sprints) expect(changelog, `S${n} absent de CHANGELOG.md`).toMatch(new RegExp(`\\bS${n}\\b`))
  })
})
