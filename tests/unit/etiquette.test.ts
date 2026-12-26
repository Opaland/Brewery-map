import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// S451 (#475) : « L'étiquette », décision de Cédric du 26/12. Les valeurs
// sont celles de docs/AUDIT-DESIGN-UX-2026-12-26.md ; les contrastes sont
// recalculés ici plutôt que recopiés.
const CSS = readFileSync('src/index.css', 'utf8')
const [, CLAIR = ''] = /^:root \{([^}]*)\}/m.exec(CSS) ?? []
const [, SOMBRE = ''] = /@media \(prefers-color-scheme: dark\) \{\s*:root \{([^}]*)\}/.exec(CSS) ?? []

const jeton = (bloc: string, nom: string) => new RegExp(`${nom}: ([^;]+);`).exec(bloc)?.[1]?.trim()
/** La valeur en sombre, ou celle du clair quand le thème sombre ne la redit pas. */
const sombre = (nom: string) => jeton(SOMBRE, nom) ?? jeton(CLAIR, nom)

function luminance(hex: string): number {
  const h = hex.replace('#', '')
  const plein = h.length === 3 ? h.replace(/./g, '$&$&') : h
  const [r = 0, v = 0, b = 0] = [0, 2, 4].map((i) => {
    const c = parseInt(plein.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * v + 0.0722 * b
}
function contraste(a: string, b: string): number {
  const [haut = 0, bas = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (haut + 0.05) / (bas + 0.05)
}

/** Les déclarations de la règle de premier niveau ouverte par ce sélecteur exact. */
function regle(selecteur: string): string {
  const debut = CSS.indexOf(`\n${selecteur} {`)
  expect(debut, `règle « ${selecteur} » introuvable`).toBeGreaterThan(-1)
  return CSS.slice(debut, CSS.indexOf('}', debut))
}

describe('« L’étiquette » (S451)', () => {
  it('CA1 : la palette de l’audit, en clair et en sombre', () => {
    const attendu: [string, string, string][] = [
      ['--papier', '#f7f1e6', '#14100c'],
      ['--blanc-carte', '#fffdf8', '#1e1914'],
      ['--encre', '#211a13', '#f1e9dc'],
      ['--encre-douce', '#5a4f43', '#bfb3a2'],
      ['--filet', '#cdbfa9', '#4a4036'],
      ['--cuivre', '#9c4a17', '#e38a4c'],
      ['--attention-bord', '#946c00', '#d9a400'],
    ]
    expect(attendu.map(([nom]) => [nom, jeton(CLAIR, nom), sombre(nom)])).toEqual(attendu)
  })

  it('CA2 : rayons 10 et 14 px', () => {
    expect(['--rayon-md', '--rayon-lg'].map((n) => jeton(CLAIR, n))).toEqual(['10px', '14px'])
  })

  it('CA3 : une carte au repos a un filet, pas d’ombre ; ce qui flotte garde la sienne', () => {
    for (const s of ['.entete', '.depart', '.categories', '.ligne']) {
      // La transition de la ligne nomme `box-shadow` : on l'écarte, puis aucune déclaration d'ombre, où qu'elle soit sur sa ligne.
      expect(regle(s).replace(/transition:[^;]*;/g, ''), s).not.toMatch(/box-shadow\s*:/)
    }
    for (const s of ['.depart', '.categories', '.ligne']) expect(regle(s), s).toContain('border: 1px solid var(--filet)')
    expect(CSS).toMatch(/\.carte, \.carte-attente, \.carte-absente \{[^}]*border-color: var\(--filet\)/)
    expect(CSS).not.toMatch(/\.carte, \.carte-attente, \.carte-absente \{[^}]*box-shadow/)
    // Ce qui flotte : l'aperçu posé sur la carte, la ligne survolée.
    expect(regle('.apercu-carte')).toContain('box-shadow: var(--ombre)')
    expect(CSS).toContain('.ligne:hover { box-shadow: var(--ombre-forte); }')
  })

  it('CA4 : l’en-tête est un aplat de cuivre', () => {
    expect(jeton(CLAIR, '--entete-debut')).toBe(jeton(CLAIR, '--cuivre'))
    expect(jeton(CLAIR, '--entete-fin')).toBe(jeton(CLAIR, '--cuivre'))
    expect(regle('.entete')).toContain('background: var(--entete-debut);')
    expect(regle('.entete')).not.toContain('gradient')
  })

  it('CA5 : ce qui est coché se dit à l’encre, plus au cuivre ; le bord d’une case de catégorie garde sa couleur', () => {
    expect(CSS).toContain(".raccourci-categorie[aria-pressed='true'] { background: var(--encre); border-color: var(--encre); color: var(--papier); }")
    // Une case garde le fond de carte : sur l'encre, sa pastille perdait son contraste (1.4.11).
    expect(CSS).toContain('.categories .case:has(input:checked) { border-color: var(--encre); background: var(--blanc-carte); }')
    expect(CSS).not.toMatch(/:has\(input:checked\)[^}]*cuivre/)
    // La coche elle-même : à l'encre ; le curseur, qui agit, reste au cuivre.
    expect(CSS).toContain("input[type='checkbox'], input[type='radio'] { accent-color: var(--encre); }")
    expect(CSS).toContain("input[type='range'] { accent-color: var(--cuivre); }")
    for (const n of [0, 1, 2, 3, 4]) {
      expect(CSS).toContain(`.categories .case.cat-${String(n)}:has(input:checked) { border-color: var(--cat-${String(n)}); }`)
    }
  })

  // WCAG 1.4.3 : 4,5:1 pour un texte ; 1.4.11 : 3:1 pour le bord d'un champ.
  it('CA6 : les contrastes de la palette, calculés dans les deux thèmes', () => {
    const lire = (theme: (n: string) => string | undefined, n: string) => theme(n) ?? ''
    for (const [nomTheme, theme] of [['clair', (n: string) => jeton(CLAIR, n)], ['sombre', sombre]] as const) {
      const c = (a: string, b: string) => contraste(lire(theme, a), lire(theme, b))
      for (const fond of ['--papier', '--blanc-carte']) {
        expect(c('--encre', fond), `${nomTheme} encre sur ${fond}`).toBeGreaterThanOrEqual(4.5)
        expect(c('--encre-douce', fond), `${nomTheme} encre douce sur ${fond}`).toBeGreaterThanOrEqual(4.5)
        expect(c('--cuivre', fond), `${nomTheme} cuivre sur ${fond}`).toBeGreaterThanOrEqual(4.5)
        expect(c('--bord-champ', fond), `${nomTheme} bord de champ sur ${fond}`).toBeGreaterThanOrEqual(3)
      }
      // La sélection : papier sur encre. Le bouton principal : son texte sur le cuivre.
      expect(c('--papier', '--encre'), `${nomTheme} sélection`).toBeGreaterThanOrEqual(4.5)
      expect(c('--texte-sur-cuivre', '--cuivre'), `${nomTheme} bouton principal`).toBeGreaterThanOrEqual(4.5)
      expect(c('--texte-sur-entete', '--entete-debut'), `${nomTheme} en-tête`).toBeGreaterThanOrEqual(4.5)
      // L'anneau de focus (1.4.11 : 3:1 contre ce qu'il touche) et l'encadré d'avertissement.
      for (const fond of ['--papier', '--blanc-carte']) expect(c('--cuivre-vif', fond), `${nomTheme} focus sur ${fond}`).toBeGreaterThanOrEqual(3)
      expect(c('--attention-bord', '--attention-fond'), `${nomTheme} bord d’avertissement`).toBeGreaterThanOrEqual(3)
      expect(c('--encre', '--attention-fond'), `${nomTheme} texte d’avertissement`).toBeGreaterThanOrEqual(4.5)
      expect(c('--encre-douce', '--cuivre-pale'), `${nomTheme} pastille de distance`).toBeGreaterThanOrEqual(4.5)
    }
  })
})
