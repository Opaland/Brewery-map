import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { RELEASES } from '../../src/core/releases'

const paquet = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }

describe('les versions publiées (S724)', () => {
  it('portent le même numéro que package.json', () => {
    expect(RELEASES[0].version).toBe(paquet.version)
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
