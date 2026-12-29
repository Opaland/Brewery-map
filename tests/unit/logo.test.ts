import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * S773 (#340, choix de Cédric du 29/12 : « A, la chope »). Le logo est écrit
 * deux fois, dans l'en-tête et dans `public/icon.svg` : la page n'attend pas un
 * fichier pour l'afficher. Ce test tient les deux d'accord (AGENTS.md §4ter).
 */
const lire = (chemin: string) => readFileSync(new URL(`../../${chemin}`, import.meta.url))
const icone = lire('public/icon.svg').toString('utf8')
const app = lire('src/App.tsx').toString('utf8')
const enTete = /<svg className="logo"[\s\S]*?<\/svg>/.exec(app)?.[0] ?? ''

/** Chaque forme, avec son tracé et ses couleurs, dans l'ordre du dessin. */
const formes = (svg: string) =>
  [...svg.matchAll(/<(rect|path)\b([^>]*?)\/>/g)].map(([, nom, attributs = '']) => [
    nom,
    ...[...attributs.matchAll(/([\w-]+)="([^"]*)"/g)]
      .map(([, cle = '', valeur = '']) => [cle.replace(/[A-Z]/g, (l) => `-${l.toLowerCase()}`), valeur])
      .filter(([cle]) => cle !== 'class-name')
      .map((paire) => paire.join('='))
      .sort(),
  ])

/** Largeur et hauteur d'un PNG, lues dans son en-tête. */
const taille = (chemin: string) => {
  const png = lire(chemin)
  expect(png.subarray(1, 4).toString('latin1'), chemin).toBe('PNG')
  return [png.readUInt32BE(16), png.readUInt32BE(20)]
}

describe('le logo', () => {
  it('CA1 : a les mêmes formes dans l’en-tête et dans `icon.svg`', () => {
    expect(formes(icone)).toHaveLength(5)
    expect(formes(enTete)).toEqual(formes(icone))
  })

  it('CA2 : n’a que le cuivre et la crème', () => {
    const couleurs = new Set([...`${icone}${enTete}`.matchAll(/#[0-9a-f]{3,8}\b/gi)].map(([c]) => c.toLowerCase()))
    expect([...couleurs].sort()).toEqual(['#9c4a17', '#fdf3e3'])
  })

  it('CA3 : chaque icône du manifeste a la taille qu’il annonce', () => {
    const manifeste = JSON.parse(lire('public/manifest.webmanifest').toString('utf8')) as { icons: { src: string; sizes: string; type?: string }[] }
    const pngs = manifeste.icons.filter((i) => i.src.endsWith('.png'))
    expect(pngs.length).toBeGreaterThan(0)
    for (const i of pngs) expect(taille(`public/${i.src.replace(/^\.?\//, '')}`).join('x'), i.src).toBe(i.sizes)
  })
})
