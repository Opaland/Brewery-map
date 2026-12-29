import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * S332 (revue globale du 19/10, A22 et A27) : les règles du CSS que l'œil ne
 * voit pas en relisant, tenues par un test.
 */
const css = readdirSync('src', { recursive: true, encoding: 'utf8' })
  .filter((f) => f.endsWith('.css'))
  .map((f) => readFileSync(join('src', f), 'utf8'))
  .join('\n')
const sansCommentaires = css.replace(/\/\*[\s\S]*?\*\//g, '')

describe('les jetons CSS', () => {
  it('chaque jeton utilisé est défini (A22 : `--espace-1` ne l’était pas)', () => {
    const definis = new Set([...sansCommentaires.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]))
    const utilises = new Set([...sansCommentaires.matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1]))
    expect([...utilises].filter((j) => !definis.has(j))).toEqual([])
  })
})

/** Les règles de premier niveau et celles d'une @media, avec la condition qui les entoure. */
function regles(source: string): { selecteur: string; condition: string }[] {
  const sortie: { selecteur: string; condition: string }[] = []
  const pile: string[] = []
  let tampon = ''
  for (const c of source) {
    if (c === '{') {
      const tete = tampon.trim()
      if (tete.startsWith('@')) pile.push(tete)
      else {
        sortie.push({ selecteur: tete, condition: pile.join(' ') })
        pile.push('')
      }
      tampon = ''
    } else if (c === '}') {
      pile.pop()
      tampon = ''
    } else if (c === ';' && pile.at(-1) !== undefined && pile.at(-1) !== '' ) {
      tampon = ''
    } else tampon += c
  }
  return sortie
}

describe('les survols et les appuis (A27)', () => {
  const toutes = regles(sansCommentaires)
  it('un survol ne s’applique que sous `(hover: hover)` : au doigt, il restait coloré après le toucher', () => {
    const horsHover = toutes.filter((r) => r.selecteur.includes(':hover') && !r.condition.includes('(hover: hover)'))
    expect(horsHover.map((r) => r.selecteur)).toEqual([])
  })
  it('une mise à l’échelle au toucher ne s’applique pas quand moins d’animations est demandé', () => {
    const echelles = [...sansCommentaires.matchAll(/([^{}]*:active[^{}]*)\{[^}]*transform:\s*scale/g)].map((m) => m[1].trim())
    const mal = toutes.filter(
      (r) => echelles.includes(r.selecteur) && !r.condition.includes('(prefers-reduced-motion: no-preference)'),
    )
    expect(mal.map((r) => r.selecteur)).toEqual([])
  })
  it('un bouton désactivé a son style', () => {
    expect(toutes.some((r) => /button:disabled|:disabled/.test(r.selecteur))).toBe(true)
  })
})

/**
 * S395 (#339, audit du 02/12, constat 13) : une couleur se change à un seul
 * endroit, son jeton ; et DESIGN.md dit exactement les jetons de couleur.
 */
describe('les couleurs vivent dans les jetons (S395)', () => {
  const COULEUR = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/
  it('une couleur littérale n’est que la valeur d’une propriété personnalisée', () => {
    const fautives = sansCommentaires
      .split(/[;{}]/)
      .map((d) => d.trim())
      .filter((d) => COULEUR.test(d) && !/^--[\w-]+\s*:/.test(d))
    expect(fautives).toEqual([])
  })

  it('DESIGN.md cite chaque jeton de couleur du CSS, et rien qui n’y soit pas', () => {
    const design = readFileSync('docs/DESIGN.md', 'utf8')
    const jetonsCouleur = new Set(
      [...sansCommentaires.matchAll(/(--[\w-]+)\s*:\s*([^;{}]+)/g)]
        .filter((m) => COULEUR.test(m[2]))
        .map((m) => m[1]),
    )
    const cites = new Set([...design.matchAll(/`(--[\w-]+)`/g)].map((m) => m[1]))
    const definis = new Set([...sansCommentaires.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]))
    expect([...jetonsCouleur].filter((j) => !cites.has(j)).sort()).toEqual([])
    expect([...cites].filter((j) => !definis.has(j)).sort()).toEqual([])
  })

  /** Toutes les valeurs que le CSS donne à un jeton, thème clair et sombre. */
  const valeursDe = (jeton: string): string[] =>
    [...sansCommentaires.matchAll(new RegExp(`${jeton}\\s*:\\s*([^;{}]+)`, 'g'))].map((m) => m[1].trim().toLowerCase())

  /**
   * S425 (P3), puis S775 (#367) : chaque valeur chiffrée des tableaux est celle
   * du CSS, dans sa colonne. L'ancien test se contentait d'une valeur que le
   * jeton prenait quelque part : clair et sombre échangés passaient.
   */
  it('S775 (CA3) : les valeurs des tableaux de DESIGN.md sont celles du CSS, colonne par colonne', () => {
    const { ecarts, compares } = ecartsDeDesign(readFileSync('docs/DESIGN.md', 'utf8'))
    expect(ecarts).toEqual([])
    // Tous les jetons des tableaux, sauf les ombres, dites en mots.
    expect(compares).toEqual(expect.arrayContaining(['--papier', '--cat-0', '--voile', '--entete-voile-bord', '--rayon-lg', '--taille-6', '--espace-8']))
  })

  it.each([
    ['clair et sombre échangés', '| `--papier` | `#f7f1e6` | `#14100c` |', '| `--papier` | `#14100c` | `#f7f1e6` |'],
    ['une valeur sombre tue', '| `--cuivre` | `#9c4a17` | `#e38a4c` |', '| `--cuivre` | `#9c4a17` | — |'],
    ['un espacement faux', '| `--espace-6` | 12 px |', '| `--espace-6` | 10 px |'],
    ['deux rayons échangés', '4 px / 10 px / 14 px', '4 px / 14 px / 10 px'],
    ['une taille fausse', '| 0,85 rem |', '| 0,8 rem |'],
    ['une transparence fausse', 'blanc à 14 % et 55 %', 'blanc à 14 % et 50 %'],
    ['une valeur retirée', '| `--espace-8` | 24 px |', '| `--espace-8` | large |'],
  ])('S775 : le test verrait %s', (_, vrai, faux) => {
    const design = readFileSync('docs/DESIGN.md', 'utf8')
    expect(design).toContain(vrai)
    expect(ecartsDeDesign(design.replace(vrai, faux)).ecarts).not.toEqual([])
  })

  it('S425 (P4) : les couleurs de l’en-tête recopiées hors du CSS valent les jetons', () => {
    const [fin] = valeursDe('--entete-fin')
    const [papier] = valeursDe('--papier')
    expect(readFileSync('index.html', 'utf8')).toContain(`<meta name="theme-color" content="${fin}" />`)
    // Les pages statiques aussi (S508, #491) : la barre du navigateur touche l'en-tête, uni depuis S454.
    expect(readFileSync('src/core/pages.ts', 'utf8')).toContain(`<meta name="theme-color" content="${fin}">`)
    const manifeste = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')) as Record<string, string>
    expect(manifeste['theme_color']).toBe(fin)
    expect(manifeste['background_color']).toBe(papier)
    const tournee = readFileSync('src/ImageTournee.tsx', 'utf8')
    // Le premier aplat posé est le fond ; plus de dégradé (S611).
    expect(/ctx\.fillStyle = '(#[0-9a-f]+)'/.exec(tournee)?.[1]).toBe(fin)
    expect(tournee).not.toContain('Gradient')
    const apercu = readFileSync('outils/image-partage.ts', 'utf8')
    expect(apercu).toContain(`background: ${fin};`)
    expect(apercu).not.toContain('gradient')
  })
})

/**
 * S454 (« L'étiquette », choix de Cédric du 26/12) : la palette de l'audit,
 * et la même sur les pages statiques, dont la feuille est à part.
 */
describe('la palette de « L’étiquette » (S454)', () => {
  const valeurs = (source: string, jeton: string): string[] =>
    [...source.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(new RegExp(`${jeton}\\s*:\\s*([^;{}]+)`, 'g'))].map((m) =>
      m[1].trim().toLowerCase(),
    )
  const PALETTE: Record<string, [clair: string, sombre: string]> = {
    '--papier': ['#f7f1e6', '#14100c'],
    '--blanc-carte': ['#fffdf8', '#1e1914'],
    '--encre': ['#211a13', '#f1e9dc'],
    '--encre-douce': ['#5a4f43', '#bfb3a2'],
    '--gris-vert-clair': ['#cdbfa9', '#4a4036'],
    '--cuivre': ['#9c4a17', '#e38a4c'],
  }
  // Sans les blocs « plus de contraste », tenus par contraste-eleve.test.ts (S505).
  const SANS_PLUS = css.replace(/@media \(prefers-contrast: more\)[^{]*\{\s*:root \{[^}]*\}/g, '')
  it('papier, carte, encre, encre douce, filet et cuivre, dans les deux thèmes', () => {
    for (const [jeton, attendues] of Object.entries(PALETTE)) expect(valeurs(SANS_PLUS, jeton), jeton).toEqual(attendues)
  })
  it('les couleurs de catégorie n’ont pas bougé', () => {
    expect(['--cat-0', '--cat-1', '--cat-2', '--cat-3', '--cat-4'].map((j) => valeurs(css, j)[0])).toEqual([
      '#a35200',
      '#2e7d32',
      '#1d5f9a',
      '#5f6368',
      '#6a3d9a',
    ])
  })
})

/** Ce que les tableaux de jetons de DESIGN.md disent d'autre que le CSS (S775). */
function ecartsDeDesign(design: string): { ecarts: string[]; compares: string[] } {
  const bloc = (condition: string, selecteur = ':root') =>
    new Map(
      declarations(sansCommentaires)
        .filter((r) => r.selecteur.split(',').includes(selecteur) && r.condition === condition)
        .flatMap((r) => r.decl.map((d): [string, string] => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim().toLowerCase()])),
    )
  // Deux jetons de la carte ne sont posés que sur elle.
  const clair = new Map([...bloc('', '.carte'), ...bloc('')])
  const sombre = bloc('@media (prefers-color-scheme: dark)')
  /** La valeur telle que DESIGN.md l'écrit : « 0,85 rem », « 14 % » ; d'un `clamp()`, le plus grand. */
  const enMots = (v: string): string => {
    if (/^#|^rgba\(20/.test(v)) return `\`${v}\``
    const blanc = /^rgba\(255, 255, 255, 0\.(\d\d)\)$/.exec(v)
    if (blanc !== null) return `${blanc[1]} %`
    return (/^clamp\(.*, ([^,]+)\)$/.exec(v)?.[1] ?? v).replace('.', ',').replace(/(?<=\d)(px|rem)$/, ' $1')
  }
  const ecarts: string[] = []
  const compares: string[] = []
  let deuxThemes = false
  for (const l of design.split('\n')) {
    if (l.startsWith('| Jeton |')) deuxThemes = l.startsWith('| Jeton | Clair | Sombre |')
    if (!l.startsWith('| `--')) continue
    const [tete = '', ...cellules] = l.split('|').slice(1).map((c) => c.trim())
    const jetons = [...tete.matchAll(/`(--[\w-]+)`/g)].map((m) => m[1])
    if (jetons.every((j) => j.startsWith('--ombre'))) continue
    const verifier = (cellule: string, valeurs: Map<string, string>, theme: string) => {
      // Les valeurs de la cellule, dans l'ordre des jetons de la ligne.
      const dites = cellule.match(/`[^`]+`|\d+(?:,\d+)? (?:px|rem|%)|—/g) ?? []
      jetons.forEach((j, i) => {
        const attendue = valeurs.has(j) ? enMots(valeurs.get(j) ?? '') : '—'
        if (dites[i] !== attendue) ecarts.push(`${j} (${theme}) : ${dites[i] ?? 'rien'} au lieu de ${attendue}`)
        compares.push(j)
      })
    }
    verifier(cellules[0] ?? '', clair, 'clair')
    if (deuxThemes) verifier(cellules[1] ?? '', sombre, 'sombre')
  }
  return { ecarts, compares }
}

/** Les déclarations de chaque règle, avec la condition @media qui l'entoure. */
function declarations(source: string): { selecteur: string; condition: string; decl: string[] }[] {
  const sortie: { selecteur: string; condition: string; decl: string[] }[] = []
  const pile: string[] = []
  let tampon = ''
  for (const c of source) {
    if (c === '{') {
      const tete = tampon.trim()
      pile.push(tete)
      tampon = ''
    } else if (c === '}') {
      const tete = pile.pop() ?? ''
      if (!tete.startsWith('@')) {
        sortie.push({
          selecteur: tete,
          condition: pile.join(' '),
          decl: tampon.split(';').map((d) => d.trim()).filter(Boolean),
        })
      }
      tampon = ''
    } else tampon += c
  }
  return sortie
}

/**
 * S396 (#339, seconde partie) : une seule règle par composant, une échelle de
 * six tailles, des espacements tirés des six jetons `--espace-*`.
 */
describe('une couche, une échelle (S396)', () => {
  const toutes = declarations(sansCommentaires)
  it('chaque composant n’a qu’une règle hors @media, et :root qu’un bloc clair et un bloc sombre', () => {
    const composants = [
      '.ligne',
      ".ligne[aria-expanded='true']",
      '.fiche',
      '.compte',
      '.categories',
      '.categories .case',
      ':root',
    ]
    const comptes = Object.fromEntries(
      composants.map((s) => [
        s,
        // Un sélecteur groupé (`.ligne, .fiche`) qui pose une déclaration du composant compte aussi.
        toutes.filter((r) => r.condition === '' && r.selecteur.split(',').map((x) => x.trim()).includes(s)).length,
      ]),
    )
    expect(comptes).toEqual(Object.fromEntries(composants.map((s) => [s, 1])))
    const sombres = toutes.filter((r) => r.selecteur === ':root' && r.condition === '@media (prefers-color-scheme: dark)')
    expect(sombres.length).toBe(1)
  })

  it('une taille de texte est l’un des six jetons --taille-*', () => {
    const tailles = new Set([...sansCommentaires.matchAll(/(--taille-[\w-]+)\s*:/g)].map((m) => m[1]))
    expect([...tailles].sort()).toEqual(['--taille-1', '--taille-2', '--taille-3', '--taille-4', '--taille-5', '--taille-6'])
    const fautives = toutes
      .filter((r) => !r.condition.includes('print'))
      .flatMap((r) => r.decl.filter((d) => /^font(-size)?\s*:/.test(d)).map((d) => `${r.selecteur} { ${d} }`))
      .filter((d) =>
        d.includes('font-size')
          ? !/font-size\s*:\s*(var\(--taille-[1-6]\)|inherit)\s*\}$/.test(d)
          : /\d(px|rem|em|pt|%)(?![\w-])/.test(d),
      )
    expect(fautives).toEqual([])
  })

  it('marges, retraits et écarts ne sont tirés que des --espace-*', () => {
    const espaces = new Set([...sansCommentaires.matchAll(/(--espace-[\w-]+)\s*:/g)].map((m) => m[1]))
    expect(espaces.size).toBe(6)
    const fautives = toutes
      .filter((r) => !r.condition.includes('print'))
      .flatMap((r) => r.decl.filter((d) => /^(margin|padding|gap|row-gap|column-gap)[\w-]*\s*:/.test(d)))
      .filter((d) => {
        // Une longueur dans un calc() qui part d'un --espace-* compense un bord : permise.
        const reste = d.replace(/calc\([^()]*var\(--espace-[\w-]+\)[^()]*\)/g, '').replace(/^[\w-]+\s*:/, '')
        return /(?<![\w-])-?(?!1px\b)\d*\.?\d+(px|rem|em)\b/.test(reste)
      })
    expect(fautives).toEqual([])
  })
})

/**
 * S397 (#359) : hors @media, un même sélecteur n'ouvre qu'une règle. Un groupe
 * (`.carte, .carte-attente`) qui partage des déclarations reste permis : le
 * défaire recopierait ces déclarations dans chaque règle.
 *
 * S737 (#367) : l'ordre d'un groupe ne compte pas, et une déclaration
 * recouverte plus bas pour **tous** les sélecteurs de sa règle est morte. Une
 * exception à un groupe (un seul membre redéfini) reste permise. Les noms de
 * propriétés sont comparés : `border` puis `border-color` n'est pas vu.
 */
describe('aucun sélecteur écrit deux fois (S397)', () => {
  /** Les membres d'un groupe, sans couper dans `:is(a, b)` ni `[x=',']`. */
  const membres = (selecteur: string): string[] =>
    selecteur.split(/,(?![^([]*[)\]])/).map((x) => x.replace(/\s+/g, ' ').trim())
  const regles = declarations(sansCommentaires).filter((x) => x.condition === '' && !x.selecteur.startsWith('@'))

  it('le même sélecteur de premier niveau n’ouvre qu’une règle', () => {
    const comptes = new Map<string, number>()
    for (const r of regles) {
      const s = membres(r.selecteur).sort().join(', ')
      comptes.set(s, (comptes.get(s) ?? 0) + 1)
    }
    expect([...comptes].filter(([, n]) => n > 1).map(([s]) => s)).toEqual([])
  })

  it('S737 : aucune déclaration n’est recouverte plus bas pour tous les sélecteurs de sa règle', () => {
    const propriete = (d: string) => d.slice(0, d.indexOf(':')).trim()
    const redite = (selecteur: string, nom: string, apres: number) =>
      regles.slice(apres + 1).some((r) => membres(r.selecteur).includes(selecteur) && r.decl.some((d) => propriete(d) === nom))
    const mortes = regles.flatMap((r, i) =>
      r.decl
        .map(propriete)
        .filter((nom) => membres(r.selecteur).every((s) => redite(s, nom, i)))
        .map((nom) => `${r.selecteur.replace(/\s+/g, ' ')} { ${nom} }`),
    )
    expect(mortes).toEqual([])
  })
})


/** S725 (#474) : un arrondi se prend aux jetons, comme les tailles et les espaces. */
describe('les arrondis vivent dans les jetons (S725)', () => {
  it('border-radius ne prend que les --rayon-*, 0 ou 50 %', () => {
    const fautives = declarations(sansCommentaires).flatMap((r) =>
      r.decl
        .filter((d) => /^border[\w-]*radius\s*:/.test(d))
        .filter((d) => !/^[\w-]+\s*:(\s*(var\(--rayon-[\w-]+\)|0|50%|inherit))+$/.test(d))
        .map((d) => `${r.selecteur} { ${d} }`),
    )
    expect(fautives).toEqual([])
  })
})
