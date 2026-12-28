import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/** S752 : un skill dit son nom, et ne renvoie qu'à des fichiers qui existent. */
const SKILLS = readdirSync('.claude/skills')
const lire = (nom: string) => readFileSync(`.claude/skills/${nom}/SKILL.md`, 'utf8').replace(/\r\n/g, '\n')

describe('les skills (S752)', () => {
  it('les trois procédures de mise en ligne ont leur skill', () => {
    expect(SKILLS).toEqual(expect.arrayContaining(['publier', 'release', 'verifier-pwa']))
  })

  it.each(SKILLS)('%s : en-tête à son nom, avec une description', (nom) => {
    const entete = /^---\n([\s\S]*?)\n---\n/.exec(lire(nom))?.[1] ?? ''
    expect(entete).toContain(`name: ${nom}\n`)
    expect(entete).toMatch(/^description: .+$/m)
  })

  it.each(['publier', 'release', 'verifier-pwa'])('%s ne cite que des fichiers qui existent', (nom) => {
    const cites = [...lire(nom).matchAll(/`((?:docs|src|public|tests|\.claude)\/[^`*<> ]+)`/g)].map((m) => m[1])
    expect(cites.filter((c) => !existsSync(c))).toEqual([])
  })
})
