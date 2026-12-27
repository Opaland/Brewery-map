import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * S628 : Safari pose la légende d'un `fieldset` en `grid` ou en `flex` sur le
 * bord du cadre. La porte tourne sous Chromium, qui ne le montre pas : la
 * règle se tient donc ici. Un groupe de réglages passe par `src/Groupe.tsx`.
 */
describe('les groupes de réglages (S628)', () => {
  it('aucun `fieldset` ni `legend` dans les écrans', () => {
    const ecrans = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.tsx'))
    expect(ecrans.length).toBeGreaterThan(10)
    expect(ecrans.filter((f) => /<(fieldset|legend)\b/.test(readFileSync(join('src', f), 'utf8')))).toEqual([])
  })
})
