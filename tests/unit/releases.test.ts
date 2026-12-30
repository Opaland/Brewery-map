import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DERNIERE, RELEASES } from '../../src/core/releases'

const paquet = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }

describe('les versions publiées (S724)', () => {
  it('portent le même numéro que package.json', () => {
    expect(RELEASES[0].version).toBe(paquet.version)
    // Celle que l'écran montre (S802).
    expect(DERNIERE).toBe(RELEASES[0])
  })

  it('ont des notes lisibles : l’application puis le moteur, les tickets rangés par type (S731)', () => {
    const types = ['Nouvelles possibilités', 'Préparation de nouveautés', 'Corrections', 'Technique']
    for (const r of RELEASES) {
      const notes = readFileSync(`docs/releases/v${r.version}.md`, 'utf8')
      const parties = [...notes.matchAll(/^## (.+)$/gm)].map((m) => m[1])
      expect(['Application', 'Moteur'].filter((p) => parties.includes(p))).toEqual(parties)
      expect(parties.length).toBeGreaterThan(0)
      for (const [, t] of notes.matchAll(/^### (.+)$/gm)) expect(types).toContain(t)
      // Des phrases, pas nos numéros de sprint.
      expect(notes).not.toMatch(/\bS\d{2,}\b/)
    }
  })

  it('ont un numéro X.Y.Z, trois points distincts, la plus récente d’abord', () => {
    for (const r of RELEASES) {
      expect(r.version).toMatch(/^\d+\.\d+\.\d+$/)
      expect(new Set(r.points).size).toBe(3)
    }
    const rangs = RELEASES.map((r) => r.version.split('.').map((n) => n.padStart(4, '0')).join('.'))
    expect(rangs).toEqual([...rangs].sort().reverse())
    expect(new Set(rangs).size).toBe(rangs.length)
  })
})
