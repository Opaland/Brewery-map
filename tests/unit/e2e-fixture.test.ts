import { CLE_LANGUE } from '../../src/langue'
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DEPART_BRIGNAIS } from '../../src/core/origine'
import { lirePreferences, origineDesPreferences, VERSION_PREFERENCES } from '../../src/core/preferences'

/**
 * S232 : tous les specs passent par la fixture qui vérifie qu'aucune requête
 * n'emporte la position (`tests/e2e/position.ts`). Un spec qui importerait
 * `test` de `@playwright/test` y échapperait sans bruit (§4ter).
 */
describe('la garde de la position couvre tous les e2e (S232)', () => {
  it('aucun spec n’importe test ou expect de @playwright/test', () => {
    const fautifs = readdirSync('tests/e2e')
      .filter((f) => f.endsWith('.spec.ts'))
      .filter((f) => {
        const texte = readFileSync(`tests/e2e/${f}`, 'utf8')
        return /import\s*\{[^}]*\b(test|expect)\b[^}]*\}\s*from\s*'@playwright\/test'/.test(texte)
      })
    expect(fautifs).toEqual([])
  })
})

/**
 * S488 : la fixture des e2e pose un départ dans le stockage. Ses valeurs sont
 * recopiées (un script de page ne peut pas importer `src/`) : ce test les
 * tient d'accord avec ce que l'application garde pour « Partir de Brignais
 * (69) » (§4ter).
 */
describe('le départ posé par la fixture des e2e (S488)', () => {
  const source = readFileSync('tests/e2e/position.ts', 'utf8')
  const litteral = /export const DEPART_DES_TESTS = (\{[^}]+\}) as const/.exec(source)?.[1] ?? ''
  const depart: unknown = JSON.parse(litteral.replace(/'/g, '"').replace(/(\w+):/g, '"$1":'))

  it('est le départ que pose « Partir de Brignais (69) », relu par l’application', () => {
    const relu = origineDesPreferences(lirePreferences({ version: VERSION_PREFERENCES, depart }).depart, [])
    expect(relu).toEqual(DEPART_BRIGNAIS)
  })

  it('la fixture écrit la version courante des préférences', () => {
    expect(source).toContain(`version: ${String(VERSION_PREFERENCES)}, depart: DEPART_DES_TESTS`)
  })
})

/** S777 : la clé de la langue est recopiée dans la fixture, pour la même raison. */
describe('la langue posée par la fixture des e2e (S777)', () => {
  it('sous la clé que lit l’application', () => {
    expect(readFileSync('tests/e2e/position.ts', 'utf8')).toContain(`CLE_LANGUE_DES_TESTS = '${CLE_LANGUE}'`)
  })
})
