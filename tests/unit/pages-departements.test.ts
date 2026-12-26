import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DOSSIER, echapper, jsonPourBalise, nomDuDepartement, ORIGINE_PUBLIEE, pagesDepartements, parDepartement, resume } from '../../build/pages-departements'
import { CATEGORIES } from '../../src/core/categories'
import { libelleVerification, phraseConfiance } from '../../src/core/fiche'
import { departementDuLien } from '../../src/core/departements'
import type { Brasserie } from '../../src/core/schema'
import { cheminDeBrasserie, pageDeBrasserie, POLITIQUE_DES_PAGES } from '../../src/core/pages'

/** S432 : une page par département, lisible sans JavaScript. */
const FICHES = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Brasserie[]
const PAGES = pagesDepartements(FICHES)
const page = (chemin: string) => PAGES.find((p) => p.chemin === chemin)?.contenu ?? ''
const EN_ACTIVITE = FICHES.filter((b) => b.fermee === undefined)

const base = FICHES.find((b) => b.n === 'Caribrew') as Brasserie
const fiche = (plus: Partial<Brasserie>): Brasserie => ({ ...base, ...plus })

describe('S432 : les pages par département', () => {
  it('CA1 : une page par département qui a une fiche en activité, et un index qui les compte', () => {
    const codes = [...new Set(EN_ACTIVITE.map((b) => b.d))].sort()
    expect(PAGES.filter((p) => /^departements\/[^/]+\/index\.html$/.test(p.chemin)).map((p) => p.chemin.split('/')[1])).toEqual(codes)
    const index = page(`${DOSSIER}/index.html`)
    for (const code of codes) {
      const n = EN_ACTIVITE.filter((b) => b.d === code).length
      expect(index).toContain(`<a href="${code}/">${echapper(nomDuDepartement(code))}</a> <span class="douce">· ${String(n)}</span>`)
    }
    expect(index).toContain(`${String(EN_ACTIVITE.length)} brasseries dans ${String(codes.length)} départements`)
  })

  it('CA2 : chaque fiche en activité est sur la page de son département, avec ce que la fiche dit', () => {
    for (const b of EN_ACTIVITE) {
      const html = page(`${DOSSIER}/${b.d}/index.html`)
      expect(html, b.n).toContain(`>${echapper(b.n)}</a></h3>`)
      expect(html, b.n).toContain(echapper(b.note))
      expect(html, b.n).toContain(`<p>${echapper(b.addr)}</p>`)
    }
    const rhone = page(`${DOSSIER}/69/index.html`)
    const caribrew = rhone.slice(rhone.indexOf('>Caribrew</a>'), rhone.indexOf('</article>', rhone.indexOf('>Caribrew</a>')))
    expect(caribrew).toContain(`<strong>${CATEGORIES[1]}</strong>`)
    expect(caribrew).toContain('<strong>Accueil du public :</strong> Jeudi : 18 h – 22 h 30 ; Vendredi : 18 h – 22 h 30 ; Samedi : 15 h – 22 h 30. Remarque : Horaires du brewpub.')
    // La date et la source des horaires sont celles du bloc, pas celles de la fiche (revue adverse).
    expect(base.horaires?.[0]?.verifieLe).not.toBe(base.verifieLe)
    expect(caribrew).toContain(`Horaires lus le ${libelleVerification(base.horaires?.[0]?.verifieLe)} · <a href="${echapper(base.horaires?.[0]?.source ?? '')}"`)
    // La confiance, dans les mots de la fiche.
    expect(caribrew).toContain(`<strong>${CATEGORIES[1]}</strong> · ${phraseConfiance(base, 'fr')}`)
    expect(caribrew).toContain('<strong>Ce que dit la source :</strong>')
    expect(caribrew).toContain(`Vérifiée le ${libelleVerification(base.verifieLe)}`)
    expect(base.verifieLe).toBeDefined()
    expect(rhone).toContain('<h2>Soucieu-en-Jarrest</h2>')
    expect(rhone).toContain('<h1>Brasseries artisanales : Rhône (69)</h1>')
  })

  it('CA2 : le résumé compte les catégories, sans rien ajouter', () => {
    const fiches = [fiche({ n: 'A' }), fiche({ n: 'B', cat: 0, conf: '' }), fiche({ n: 'C', cat: 0, conf: '' })]
    expect(resume(fiches)).toBe('3 brasseries artisanales : 1 « Acheter et consommer sur place », 2 « À confirmer ».')
    expect(resume([fiche({ n: 'A', cat: 2 })])).toBe('1 brasserie artisanale : 1 « Acheter seulement ».')
  })

  it('CA3 : une fiche fermée n’y paraît pas ; la confiance se dit comme dans la fiche', () => {
    const fermee = fiche({ n: 'Fermée exprès', fermee: { source: 'https://exemple.test/', verifieLe: '2026-11-01' } })
    const faible = fiche({ n: 'Peu sûre', conf: 'faible' })
    expect(parDepartement([fermee]).size).toBe(0)
    const html = pagesDepartements([fermee, faible, fiche({ n: 'Sûre' })]).find((p) => p.chemin === `${DOSSIER}/69/index.html`)?.contenu ?? ''
    expect(html).not.toContain('Fermée exprès')
    expect(html.match(/probable, pas établi par la source/g)).toHaveLength(1)
    for (const b of FICHES.filter((x) => x.fermee !== undefined)) expect(PAGES.some((p) => p.contenu.includes(`>${echapper(b.n)}</a></h3>`)), b.n).toBe(false)
  })

  it('CA4 : un texte des données ne devient jamais une balise', () => {
    const piege = fiche({ n: '<script>alert(1)</script>', c: 'A"b<i>', note: '</p><img src=x onerror=1> & \'co\'', addr: '<b>1 rue</b>' })
    const html = pagesDepartements([piege]).find((p) => p.chemin === `${DOSSIER}/69/index.html`)?.contenu ?? ''
    expect(html).not.toContain('<script>alert')
    // La seule image est le logo de l'en-tête (S442).
    expect(html.match(/<img/g)).toHaveLength(1)
    expect(html).not.toContain('<img src=x')
    expect(html).not.toContain('<b>1 rue')
    expect(html).not.toContain('<i>')
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    // Le seul script de la page est le bloc JSON-LD, et il ne se referme qu'une fois.
    expect(html.match(/<script/g)).toHaveLength(1)
    expect(html.match(/<\/script>/g)).toHaveLength(1)
    expect(jsonPourBalise({ a: '</script><b>&' })).toBe('{"a":"\\u003c/script\\u003e\\u003cb\\u003e\\u0026"}')
  })

  it('CA5 : chaque nom mène à sa fiche par le lien du partage, en chemin relatif', () => {
    expect(page(`${DOSSIER}/69/index.html`)).toContain('<h3><a href="../../#fiche=Caribrew">Caribrew</a></h3>')
    const accent = EN_ACTIVITE.find((b) => /[éèàç' ]/.test(b.n)) as Brasserie
    expect(page(`${DOSSIER}/${accent.d}/index.html`)).toContain(`href="../../#fiche=${echapper(encodeURIComponent(accent.n))}"`)
  })

  it('CA6, CA7 : la politique stricte des pages statiques et la mention sanitaire sont sur chaque page', () => {
    for (const p of PAGES.filter((x) => x.chemin.endsWith('.html'))) {
      expect(p.contenu, p.chemin).toContain(`<meta http-equiv="Content-Security-Policy" content="${POLITIQUE_DES_PAGES}">`)
      expect(p.contenu, p.chemin).toContain('L’abus d’alcool est dangereux pour la santé, à consommer avec modération.')
      // Aucun script exécutable, aucune ressource d'un autre site (les liens vers les sources mis à part).
      expect(p.contenu.replace(/<script type="application\/ld\+json">/g, ''), p.chemin).not.toMatch(/<script|<img(?! src="(?:\.\.\/){1,2}icon\.svg")|<iframe|<style|<link[^>]+href="https?:(?!\/\/opaland\.github\.io)/)
    }
  })

  it('aucune page ne promet une source ou une date que des fiches n’ont pas (revue adverse)', () => {
    expect(EN_ACTIVITE.some((b) => b.src === '')).toBe(true)
    expect(EN_ACTIVITE.some((b) => b.verifieLe === undefined)).toBe(true)
    for (const p of PAGES) expect(p.contenu, p.chemin).not.toMatch(/source de chaque fiche|Chaque fiche vient|d’où vient l’information/)
    const sansSource = EN_ACTIVITE.find((b) => b.src === '' && b.verifieLe === undefined) as Brasserie
    const html = page(`${DOSSIER}/${sansSource.d}/index.html`)
    const bloc = html.slice(html.indexOf(`>${echapper(sansSource.n)}</a></h3>`), html.indexOf('</article>', html.indexOf(`>${echapper(sansSource.n)}</a></h3>`)))
    expect(bloc).toContain('Date de vérification non renseignée')
    expect(bloc).not.toContain('>Source</a>')
  })

  it('CA8 : le plan du site liste l’accueil, l’index et chaque page, en adresses absolues', () => {
    const plan = page('sitemap.xml')
    const adresses = [...plan.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
    const codes = [...new Set(EN_ACTIVITE.map((b) => b.d))].sort()
    // Puis une page par fiche (S411), fermées comprises.
    expect(adresses).toEqual([
      ORIGINE_PUBLIEE,
      `${ORIGINE_PUBLIEE}${DOSSIER}/`,
      ...codes.map((c) => `${ORIGINE_PUBLIEE}${DOSSIER}/${c}/`),
      ...FICHES.map((b) => `${ORIGINE_PUBLIEE}${cheminDeBrasserie(b.n)}`),
    ])
    expect(plan).toMatch(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/)
    // §4ter : l'origine est celle qu'`index.html` écrit dans `og:url`.
    expect(readFileSync('index.html', 'utf8')).toContain(`<meta property="og:url" content="${ORIGINE_PUBLIEE}" />`)
  })

  // S442 : un seul habillage pour toutes les pages statiques.
  it('S442 : même en-tête, même pied et même feuille que la page d’une brasserie, sans style en ligne', () => {
    const entete = (html: string, racine: string) => (/<header>.*?<\/header>/s.exec(html)?.[0] ?? 'absent').split(racine).join('@/')
    const pied = (html: string, racine: string) => (/<footer>.*?<\/footer>/s.exec(html)?.[0] ?? 'absent').split(racine).join('@/')
    const brasserie = pageDeBrasserie(base, 'caribrew')
    for (const [chemin, racine] of [[`${DOSSIER}/69/index.html`, '../../'], [`${DOSSIER}/index.html`, '../']] as const) {
      const html = page(chemin)
      expect(entete(html, racine), chemin).toBe(entete(brasserie, '../../'))
      expect(pied(html, racine), chemin).toBe(pied(brasserie, '../../'))
      expect(html, chemin).toContain(`<link rel="stylesheet" href="${racine}pages.css">`)
      expect(html, chemin).not.toContain('<style')
    }
    expect(entete(brasserie, '../../')).toContain('icon.svg')
  })
})

describe('S466 : d’une page de département à la carte de ce département', () => {
  it('CA2 : le bouton d’une page mène à l’application sur son département ; le sommaire, à l’accueil', () => {
    const codes = [...new Set(EN_ACTIVITE.map((b) => b.d))]
    for (const code of codes) {
      const boutons = [...page(`${DOSSIER}/${code}/index.html`).matchAll(/<a class="bouton" href="([^"]*)"/g)].map((m) => m[1])
      expect(boutons, code).toEqual([`../../?dep=${code}`])
    }
    expect([...page(`${DOSSIER}/index.html`).matchAll(/<a class="bouton" href="([^"]*)"/g)].map((m) => m[1])).toEqual(['../'])
  })

  it('CA2 : chaque code écrit dans un bouton est lu par l’application', () => {
    for (const code of new Set(EN_ACTIVITE.map((b) => b.d))) expect(departementDuLien(`?dep=${code}`), code).toBe(code)
  })

  it('CA5 : l’accueil déclare son adresse canonique, celle des pages', () => {
    const accueil = readFileSync('index.html', 'utf8')
    expect([...accueil.matchAll(/<link rel="canonical" href="([^"]*)"/g)].map((m) => m[1])).toEqual([ORIGINE_PUBLIEE])
  })
})

