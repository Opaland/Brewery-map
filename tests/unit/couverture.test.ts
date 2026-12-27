import { aDesHoraires } from '../../src/core/fermetures'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DOSSIER, pagesDepartements } from '../../build/pages-departements'
import { CHAMPS_COMPLETUDE } from '../../src/core/completude'
import { DOSSIER_DES_NOUVEAUTES } from '../../src/core/changements'
import { couverture, DOSSIER_DE_LA_COUVERTURE, pageDeCouverture } from '../../src/core/couverture'
import { DOSSIER_DES_BRASSERIES } from '../../src/core/pages'
import { DOSSIER_DES_DONNEES } from '../../src/core/donnees-ouvertes'
import type { Brasserie } from '../../src/core/schema'

const FICHES = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Brasserie[]
const ACTIVES = FICHES.filter((b) => b.fermee === undefined)
const present = (champ: string) => CHAMPS_COMPLETUDE.find((c) => c.champ === champ)?.present ?? (() => false)

describe('S406 (#375) : la couverture par département', () => {
  const c = couverture(FICHES)

  it('CA1 : une ligne par département qui a une fiche en activité, aux comptes de data/', () => {
    expect(c.lignes.map((l) => l.d)).toEqual([...new Set(ACTIVES.map((b) => b.d))].sort((a, b) => a.localeCompare(b)))
    for (const l of c.lignes) {
      const du = ACTIVES.filter((b) => b.d === l.d)
      expect([l.fiches, l.etablies, l.horaires, l.telephone, l.bieres], l.d).toEqual([
        du.length,
        du.filter((b) => b.cat !== 0).length,
        // Une fermeture datée seule n'est pas une grille (S558).
        du.filter(aDesHoraires).length,
        du.filter((b) => b.contact?.tel !== undefined).length,
        du.filter((b) => b.beers.length > 0).length,
      ])
      const dates = du.map((b) => b.verifieLe).filter((x): x is string => x !== undefined).sort()
      expect([l.datees, l.plusRecente], l.d).toEqual([dates.length, dates.at(-1)])
    }
  })

  it('CA2 : la ligne « France » est la somme des lignes ; les fermées sont comptées à part', () => {
    for (const k of ['fiches', 'etablies', 'horaires', 'telephone', 'bieres', 'datees'] as const) {
      expect(c.france[k], k).toBe(c.lignes.reduce((s, l) => s + l[k], 0))
    }
    expect(c.france.fiches).toBe(ACTIVES.length)
    expect(c.fermees).toBe(FICHES.length - ACTIVES.length)
    expect(c.fermees).toBeGreaterThan(0)
  })

  it('CA3 : les définitions sont celles des outils (CHAMPS_COMPLETUDE)', () => {
    for (const [k, champ] of [['etablies', 'categorie'], ['horaires', 'horaires'], ['telephone', 'telephone'], ['bieres', 'bieres']] as const) {
      expect(c.france[k], champ).toBe(ACTIVES.filter(present(champ)).length)
    }
  })

  it('CA5 : la page nomme chaque département par un lien vers sa page, dit ses limites, et est au plan du site', () => {
    const page = pageDeCouverture(FICHES)
    for (const l of c.lignes) expect(page, l.d).toContain(`href="../${DOSSIER}/${l.d}/"`)
    expect(page).toContain(`<td>${String(c.france.fiches)}</td>`)
    expect(page).toContain('sans brasserie en activité sur la carte n’est pas listé')
    expect(page).toContain(`href="../${DOSSIER_DES_DONNEES}/"`)
    // Un tableau qui défile se parcourt au clavier et se nomme (WCAG 2.1.1, 4.1.2).
    expect(page).toMatch(/<div class="defile" tabindex="0" role="region" aria-labelledby="[a-z-]+">/)
    const pages = pagesDepartements(FICHES)
    expect(pages.find((p) => p.chemin === 'sitemap.xml')?.contenu).toContain(`<loc>https://opaland.github.io/Brewery-map/${DOSSIER_DE_LA_COUVERTURE}/</loc>`)
    expect(pages.find((p) => p.chemin === `${DOSSIER}/index.html`)?.contenu).toContain(`href="../${DOSSIER_DE_LA_COUVERTURE}/"`)
  })

  it('§4ter : le service worker ne sert pas l’application à la place de cette page', () => {
    const motif = /estApplication = !\/\^\(([^)]+)\)\\\/\//.exec(readFileSync('public/sw.js', 'utf8'))?.[1]
    expect(motif?.split('|').sort()).toEqual([DOSSIER, DOSSIER_DES_BRASSERIES, DOSSIER_DES_DONNEES, DOSSIER_DE_LA_COUVERTURE, DOSSIER_DES_NOUVEAUTES].sort())
  })

  it('revue adverse : le HTML porte les chiffres, dans l’ordre des colonnes, et des dates en clair', () => {
    const page = pageDeCouverture(FICHES)
    expect([...page.matchAll(/<th scope="col">([^<]+)<\/th>/g)].map((m) => m[1])).toEqual(['Département', 'Brasseries', 'Établies', 'Horaires', 'Téléphone', 'Bières', 'Datées', 'Dernière lecture'])
    const jour = (d: string | undefined) => (d === undefined ? '—' : d.split('-').reverse().join('/'))
    const rangee = (l: (typeof c.lignes)[number] | typeof c.france) => `<td>${[l.fiches, l.etablies, l.horaires, l.telephone, l.bieres, l.datees, jour(l.plusRecente)].join('</td><td>')}</td></tr>`
    // Des colonnes qu'une inversion ferait mentir : il faut des départements où elles diffèrent.
    expect(c.lignes.some((l) => new Set([l.fiches, l.etablies, l.horaires, l.telephone, l.bieres, l.datees]).size === 6)).toBe(true)
    for (const l of c.lignes) expect(page, l.d).toContain(`href="../${DOSSIER}/${l.d}/">`)
    for (const l of c.lignes) expect(page.split(`href="../${DOSSIER}/${l.d}/">`)[1]?.split('\n')[0], l.d).toContain(rangee(l))
    expect(page).toContain(`<tfoot><tr><th scope="row">France</th>${rangee(c.france)}</tfoot>`)
    const part = (n: number) => `(${String(Math.round((100 * n) / c.france.fiches))} %)`
    expect(page).toContain(`${String(c.france.etablies)} d’entre elles ${part(c.france.etablies)}`)
    expect(page).toContain(`${String(c.france.horaires)} ont une grille d’horaires ${part(c.france.horaires)}, ${String(c.france.telephone)} un téléphone ${part(c.france.telephone)}, ${String(c.france.bieres)} leurs bières ${part(c.france.bieres)}`)
    // Les fiches sans date sont dites, pas tues.
    expect(c.france.datees).toBeLessThan(c.france.fiches)
    expect(page).toContain(`(${String(c.france.fiches - c.france.datees)} ne le disent pas)`)
  })

  it('revue adverse : une brasserie qui manque a son chemin, et le pied de toute page statique mène ici', () => {
    const page = pageDeCouverture(FICHES)
    expect(page).toContain('« Une brasserie manque ? » mène à « La signaler »')
    // Les deux libellés existent dans l'application (§3).
    const app = readFileSync('src/App.tsx', 'utf8')
    expect(app).toContain("t('Une brasserie manque ?')")
    expect(app).toContain("t('La signaler')")
    expect(page.split('<footer>')[1]).toContain(`href="../${DOSSIER_DE_LA_COUVERTURE}/"`)
  })

  it('un département qui n’a que des fermées n’a pas de ligne, et la phrase le dit', () => {
    const seule = FICHES.find((b) => b.fermee !== undefined)
    expect(seule).toBeDefined()
    if (seule === undefined) return
    expect(couverture([seule])).toMatchObject({ lignes: [], fermees: 1 })
  })

  it('une page vide ne divise pas par zéro', () => {
    expect(pageDeCouverture([])).toContain('<h1>')
  })
})
