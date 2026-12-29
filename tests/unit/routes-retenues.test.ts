import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * S789 (#595) : sous WebKit, `load` n'arrive pas tant qu'un test retient un
 * fichier de la page. `page.goto`, `reload` et `goBack` l'attendent par défaut
 * et finissent hors délai, sous WebKit seulement, donc après le merge, et
 * plusieurs fois (S629, S735, S785). Entre une route retenue et sa libération, une navigation
 * dit donc ce qu'elle attend (`waitUntil`).
 */
const NAVIGATION = /page\.(?:goto|reload|goBack|goForward)\([^\n]*/g

/** Les navigations d'un test qui attendent `load` pendant qu'une route est retenue. */
function fautives(source: string): string[] {
  return source.split(/^\s*test(?:\.\w+)*\(/m).flatMap((bloc) => {
    const retenue = /=> \{\s*await (\w+)\s+(?:await|return) \w+\.(?:continue|fulfill|abort)\(|= await (retenir\w+)\(page\)/.exec(bloc)
    if (retenue === null) return []
    const libere = libellesDeLiberation(bloc)
    const apres = bloc.slice(retenue.index)
    const fin = libere.map((l) => apres.search(new RegExp(`^\\s*${l}\\(\\)`, 'm'))).filter((i) => i >= 0)
    const pendant = fin.length === 0 ? apres : apres.slice(0, Math.min(...fin))
    return [...pendant.matchAll(NAVIGATION)].map(([n]) => n).filter((n) => !n.includes('waitUntil'))
  })
}

/** Ce qui libère : `(ok) => (lacher = ok)`, `{ lacher = ok }`, ou `const liberer = await retenir…(page)`. */
const libellesDeLiberation = (bloc: string): string[] => [
  ...[...bloc.matchAll(/new Promise<void>\(\((\w+)\) => [({]\s*(\w+) = \1\b/g)].map((m) => m[2]),
  ...[...bloc.matchAll(/const (\w+) = await retenir\w+\(page\)/g)].map((m) => m[1]),
]

describe('un test qui retient une route', () => {
  it('ne navigue pas en attendant `load`', () => {
    const vues = readdirSync('tests/e2e')
      .filter((f) => f.endsWith('.spec.ts'))
      .flatMap((f) => fautives(readFileSync(`tests/e2e/${f}`, 'utf8')).map((n) => `${f} : ${n}`))
    expect(vues).toEqual([])
  })

  it('la règle reconnaît les formes du dépôt, et s’arrête à la libération', () => {
    const cas = (avant: string, fin: string) => `
test('x', async ({ page }) => {
  let lacher = () => {}
  const attente = new Promise<void>((ok) => {
    lacher = ok
  })
  await page.route(/x/, async (route) => {
    await attente
    await route.continue()
  })
  ${avant}
  lacher()
  ${fin}
})`
    expect(fautives(cas("await page.goto('/')", ''))).toEqual(["page.goto('/')"])
    expect(fautives(cas('await page.reload()', ''))).toEqual(['page.reload()'])
    expect(fautives(cas("await page.goto('/', { waitUntil: 'commit' })", 'await page.reload()'))).toEqual([])
    expect(fautives("test('y', async ({ page }) => {\n  const liberer = await retenirLaSuite(page)\n  await page.goto('/')\n  liberer()\n})")).toEqual(["page.goto('/')"])
  })
})
