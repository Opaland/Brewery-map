import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { lireDepartement, lireRaccourci, RACCOURCIS } from '../../src/core/raccourcis'

/** S46 — les raccourcis de l'application installée. */
describe('raccourcis (S46)', () => {
  it('lit le raccourci de l’adresse, et rien d’autre', () => {
    expect(lireRaccourci('?raccourci=autour')).toBe('autour')
    expect(lireRaccourci('?raccourci=favoris')).toBe('favoris')
    expect(lireRaccourci('?raccourci=inconnu')).toBeUndefined()
    expect(lireRaccourci('')).toBeUndefined()
  })

  it('le manifeste déclare exactement les raccourcis que l’application comprend', () => {
    const manifeste = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')) as {
      shortcuts?: { url: string }[]
    }
    const urls = (manifeste.shortcuts ?? []).map((s) => lireRaccourci(new URL(s.url, 'https://x/').search))
    expect(urls).toEqual([...RACCOURCIS])
  })
})

/** S411 — une page de département ouvre l'application sur ce département. */
describe('le département de l’adresse (S411)', () => {
  it('lit `?dep=`, en majuscules, et rien quand il manque', () => {
    expect(lireDepartement('?dep=69')).toBe('69')
    expect(lireDepartement('?dep=2a')).toBe('2A')
    expect(lireDepartement('?raccourci=autour&dep=01')).toBe('01')
    expect(lireDepartement('?dep=')).toBeUndefined()
    expect(lireDepartement('?dep=%20')).toBeUndefined()
    expect(lireDepartement('')).toBeUndefined()
  })
})
