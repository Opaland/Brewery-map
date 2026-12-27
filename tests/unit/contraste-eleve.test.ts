import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * S505 (#276) : les jetons de « plus de contraste », calculés sans navigateur.
 * Seuils nommés : 7:1 pour un texte (WCAG 1.4.6), 3:1 pour un bord ou une
 * pastille (WCAG 1.4.11).
 */
const css = readFileSync('src/index.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const variables = (corps: string) => Object.fromEntries([...corps.matchAll(/(--[a-z0-9-]+)\s*:\s*(#[0-9a-f]{3,6})\b/gi)].map((m) => [m[1], m[2]]))
function bloc(tete: string): Record<string, string> {
  const i = css.indexOf(tete)
  if (i === -1) throw new Error(`bloc absent : ${tete}`)
  return variables(css.slice(i, css.indexOf('}', i)))
}
const CLAIR = bloc(':root {\n  color-scheme')
const NUIT = bloc('@media (prefers-color-scheme: dark) {\n  :root {')
const SOMBRE = { ...CLAIR, ...NUIT }
const PLUS_CLAIR = { ...CLAIR, ...bloc('@media (prefers-contrast: more) {\n  :root {') }
const PLUS_SOMBRE = { ...PLUS_CLAIR, ...NUIT, ...bloc('@media (prefers-contrast: more) and (prefers-color-scheme: dark) {\n  :root {') }

const luminance = (hex: string) => {
  const long = hex.length === 4 ? hex.replace(/[0-9a-f]/gi, '$&$&') : hex
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const v = parseInt(long.slice(i, i + 2), 16) / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contraste = (a: string, b: string) => {
  const [x = 0, y = 0] = [luminance(a), luminance(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
const FONDS = ['--papier', '--blanc-carte', '--cuivre-pale', '--attention-fond']
const TEXTES: [string, string][] = [
  ...['--encre', '--encre-douce'].flatMap((t) => FONDS.map((f): [string, string] => [t, f])),
  ['--texte-sur-cuivre', '--cuivre'],
  ['--texte-sur-entete', '--entete-fin'],
  ['--papier', '--encre'],
]
const TRAITS: [string, string][] = ['--gris-vert-clair', '--bord-champ', '--cuivre-vif', '--cat-0', '--cat-1', '--cat-2', '--cat-3', '--cat-4'].flatMap((t) =>
  ['--papier', '--blanc-carte'].map((f): [string, string] => [t, f]),
)
const sous = (jetons: Record<string, string>, couples: [string, string][], seuil: number) =>
  couples.map(([a, b]) => ({ couple: `${a} sur ${b}`, r: contraste(jetons[a] ?? '', jetons[b] ?? '') })).filter((x) => !(x.r >= seuil)).map((x) => `${x.couple} : ${x.r.toFixed(2)}`)

describe('S505 (#276) : « plus de contraste »', () => {
  for (const [nom, jetons] of [['clair', PLUS_CLAIR], ['sombre', PLUS_SOMBRE]] as const) {
    it(`en ${nom}, chaque texte fait 7:1 au moins`, () => {
      expect(sous(jetons, TEXTES, 7)).toEqual([])
    })
    it(`en ${nom}, chaque bord et chaque pastille fait 3:1 au moins`, () => {
      expect(sous(jetons, TRAITS, 3)).toEqual([])
    })
  }

  it('sans la demande, le test verrait l’écart : il ne passe pas à vide', () => {
    expect(sous(CLAIR, TEXTES, 7)).not.toEqual([])
    expect(sous(SOMBRE, TRAITS, 3)).not.toEqual([])
  })
})

describe('S566 (#471) : le bord d’un avertissement, sans rien demander au système', () => {
  it.each([
    ['clair', CLAIR],
    ['sombre', SOMBRE],
  ])('en %s, 3:1 au moins sur la page, une carte et son propre fond', (_, jetons) => {
    expect(jetons['--attention-bord']).toBeDefined()
    expect(sous(jetons, ['--papier', '--blanc-carte', '--attention-fond'].map((f): [string, string] => ['--attention-bord', f]), 3)).toEqual([])
  })
})
