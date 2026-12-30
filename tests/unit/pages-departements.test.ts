import { readFileSync } from 'node:fs'
import liste from '@etalab/decoupage-administratif/data/departements.json'
import regions from '@etalab/decoupage-administratif/data/regions.json'
import { describe, expect, it, vi } from 'vitest'
import { DOSSIER, echapper, jsonPourBalise, nomDuDepartement, ORIGINE_PUBLIEE, pagesDepartements, parRegion, parDepartement, resume, SEUIL_DU_SOMMAIRE } from '../../build/pages-departements'
import { CATEGORIES } from '../../src/core/categories'
import { libelleVerification, phraseConfiance } from '../../src/core/fiche'
import { departementDuLien } from '../../src/core/departements'
import type { Brasserie } from '../../src/core/schema'
import { cheminDeBrasserie, donneesStructurees, ligneEnAnglais, pageDeBrasserie, POLITIQUE_DES_PAGES } from '../../src/core/pages'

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
    expect(rhone).toContain('<h2 id="c-soucieu-en-jarrest">Soucieu-en-Jarrest</h2>')
    expect(rhone).toContain('<h1>Brasseries artisanales : Rhône (69)</h1>')
  })

  it('CA2 : le résumé compte les catégories, sans rien ajouter', () => {
    const fiches = [fiche({ n: 'A' }), fiche({ n: 'B', cat: 0, conf: '' }), fiche({ n: 'C', cat: 0, conf: '' })]
    expect(resume(fiches)).toBe('3 brasseries artisanales : 1 « Acheter et consommer sur place », 2 « À confirmer ».')
    expect(resume([fiche({ n: 'A', cat: 2 })])).toBe('1 brasserie artisanale : 1 « Acheter seulement ».')
  })

  it('S806 (#630) : les catégories probables sont dites avant les comptes, dans la description comme en tête de page', () => {
    const fiches = [fiche({ n: 'A' }), fiche({ n: 'B', cat: 2, conf: 'faible' }), fiche({ n: 'C', cat: 0, conf: '' })]
    const attendu = '3 brasseries artisanales, dont 1 où ce qu’on peut faire est probable, pas établi par la source : 1 « Acheter et consommer sur place », 1 « Acheter seulement », 1 « À confirmer ».'
    expect(resume(fiches)).toBe(attendu)
    expect(resume(fiches.slice(1, 2))).toBe('1 brasserie artisanale, où ce qu’on peut faire est probable, pas établi par la source : 1 « Acheter seulement ».')
    const html = pagesDepartements(fiches).find((p) => p.chemin === `${DOSSIER}/69/index.html`)?.contenu ?? ''
    expect(html.match(/<meta (?:name|property)="(?:og:)?description" content="Rhône \(69\) : 3 brasseries artisanales, dont 1 où/g)).toHaveLength(2)
    expect(html).toContain(`<p>${attendu} Pour chacune`)
  })

  it('CA3 : une fiche fermée n’y paraît pas ; la confiance se dit comme dans la fiche', () => {
    const fermee = fiche({ n: 'Fermée exprès', fermee: { source: 'https://exemple.test/', verifieLe: '2026-11-01' } })
    const faible = fiche({ n: 'Peu sûre', conf: 'faible' })
    expect(parDepartement([fermee]).size).toBe(0)
    const html = pagesDepartements([fermee, faible, fiche({ n: 'Sûre' })]).find((p) => p.chemin === `${DOSSIER}/69/index.html`)?.contenu ?? ''
    expect(html).not.toContain('Fermée exprès')
    // Dans les articles ; la tête de page et la description en donnent le nombre (S806).
    expect(html.match(/ · Ce qu’on peut y faire est probable, pas établi par la source/g)).toHaveLength(1)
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
      // La couverture (S406).
      `${ORIGINE_PUBLIEE}couverture/`,
      // Les données ouvertes (S408).
      `${ORIGINE_PUBLIEE}donnees/`,
      ...FICHES.map((b) => `${ORIGINE_PUBLIEE}${cheminDeBrasserie(b)}`),
    ])
    expect(plan).toMatch(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/)
    // §4ter : l'origine est celle qu'`index.html` écrit dans `og:url`.
    expect(readFileSync('index.html', 'utf8')).toContain(`<meta property="og:url" content="${ORIGINE_PUBLIEE}" />`)
  })

  it('S617 : les pages de nouveautés entrent au plan du site', () => {
    const plan = pagesDepartements(FICHES, [{ loc: 'nouveautes/' }]).find((p) => p.chemin === 'sitemap.xml')?.contenu
    expect(plan).toContain(`<url><loc>${ORIGINE_PUBLIEE}nouveautes/</loc></url>`)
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


describe('S645 : le sommaire des départements, par région', () => {
  const html = page(`${DOSSIER}/index.html`)
  const blocs = [...html.matchAll(/<details class="sommaire">[\s\S]*?<summary>(.*?) <span class="douce">· (\d+)\u00a0brasseries?<\/span>[\s\S]*?<\/details>/g)]
  const codes = (bloc: string) => [...bloc.matchAll(/<a href="([^"/]+)\/">/g)].map((m) => m[1])

  it('CA1 : chaque département une seule fois, dans sa région ; les comptes tombent juste', () => {
    expect(blocs.flatMap((b) => codes(b[0])).sort()).toEqual([...parDepartement(FICHES).keys()].sort())
    for (const b of blocs) {
      expect(EN_ACTIVITE.filter((f) => codes(b[0]).includes(f.d)), b[1]).toHaveLength(Number(b[2]))
    }
    const noms = blocs.map((b) => b[1])
    expect(noms).toEqual([...noms].sort((a, b) => a.localeCompare(b, 'fr')))
    // Relu dans le Code officiel, sans passer par `parRegion`.
    for (const b of blocs) {
      const region = regions.find((x) => echapper(x.nom) === b[1])?.code
      for (const code of codes(b[0])) expect(liste.find((d) => d.code === code)?.region, `${code} en ${b[1]}`).toBe(region)
    }
  })

  it('une seule brasserie s’accorde au singulier', () => {
    expect(pagesDepartements([fiche({ n: 'Seule' })]).find((p) => p.chemin === `${DOSSIER}/index.html`)?.contenu).toContain('· 1\u00a0brasserie<')
  })

  it('CA4 : un code inconnu reste au sommaire, en dernier', () => {
    expect([...parRegion(['ZZ', '69', '29']).entries()]).toEqual([['Auvergne-Rhône-Alpes', ['69']], ['Bretagne', ['29']], ['Autres', ['ZZ']]])
  })
})

describe('S484 : le sommaire des communes d’un département', () => {
  const sommaire = (html: string) => /<details class="sommaire"[^>]*>[\s\S]*?<\/details>/.exec(html)?.[0] ?? ''
  const communesDe = (code: string) => [...new Set((parDepartement(FICHES).get(code) ?? []).map((b) => b.c))]

  it('CA1 : avant la première brasserie, chaque commune de la page, dans son ordre, avec son compte', () => {
    const html = page(`${DOSSIER}/69/index.html`)
    const bloc = sommaire(html)
    const communes = communesDe('69')
    expect(communes.length).toBeGreaterThanOrEqual(SEUIL_DU_SOMMAIRE)
    expect(bloc).toContain(`<summary>Aller à une commune (${String(communes.length)})</summary>`)
    expect(html.indexOf(bloc)).toBeLessThan(html.indexOf('<article>'))
    const liens = [...bloc.matchAll(/<li><a href="#([^"]+)">([^<]+)<\/a> <span class="douce">· (\d+) brasseries?<\/span><\/li>/g)]
    expect(liens.map((l) => l[2])).toEqual(communes.map(echapper))
    const duRhone = parDepartement(FICHES).get('69') ?? []
    for (const [, , commune, n] of liens) expect(Number(n), commune).toBe(duRhone.filter((b) => echapper(b.c) === commune).length)
    expect(bloc).toContain('· 1 brasserie</span>')
    expect(bloc).not.toContain('· 1 brasseries')
    // Au bout de chaque commune, le chemin du retour vers la liste.
    expect(bloc.startsWith('<details class="sommaire" id="communes">')).toBe(true)
    expect(html.split('<a href="#communes">Revenir à la liste des communes</a>').length - 1).toBe(communes.length)
  })

  it('CA2 : chaque lien du sommaire a son titre, une seule fois, dans tous les départements', () => {
    let vus = 0
    for (const [code] of parDepartement(FICHES)) {
      const html = page(`${DOSSIER}/${code}/index.html`)
      const ancres = [...sommaire(html).matchAll(/href="#([^"]+)"/g)].map((m) => m[1])
      expect(new Set(ancres).size, code).toBe(ancres.length)
      for (const ancre of ancres) {
        expect(ancre, code).toMatch(/^c-[a-z0-9-]+$/)
        expect(html.split(`<h2 id="${ancre}">`).length - 1, `${code} ${ancre}`).toBe(1)
        vus++
      }
    }
    expect(vus).toBeGreaterThan(100)
    // « œ » ne se décompose pas : l'ancre était coupée en `vand-uvre` (revue adverse).
    expect(page(`${DOSSIER}/54/index.html`)).toContain('<a href="#c-vandoeuvre-les-nancy">Vandœuvre-lès-Nancy</a>')
  })

  it('CA3 : en dessous du seuil, pas de sommaire ; au seuil, il y est', () => {
    for (const [code] of parDepartement(FICHES)) {
      const html = page(`${DOSSIER}/${code}/index.html`)
      expect(html.includes('<details class="sommaire"'), code).toBe(communesDe(code).length >= SEUIL_DU_SOMMAIRE)
    }
    const six = Array.from({ length: SEUIL_DU_SOMMAIRE }, (_, i) => fiche({ n: `B${String(i)}`, c: `Commune ${String(i)}`, d: '01' }))
    const contenu = (fiches: Brasserie[]) => pagesDepartements(fiches).find((p) => p.chemin === `${DOSSIER}/01/index.html`)?.contenu ?? ''
    expect(contenu(six)).toContain('<details class="sommaire"')
    expect(contenu(six.slice(1))).not.toContain('<details class="sommaire"')
    expect(contenu(six.slice(1))).not.toContain('#communes')
  })

  it('CA5 : un nom de commune ne devient ni une balise ni un attribut ; deux noms voisins gardent deux ancres', () => {
    const fiches = [
      ...Array.from({ length: SEUIL_DU_SOMMAIRE }, (_, i) => fiche({ n: `B${String(i)}`, c: `Commune ${String(i)}`, d: '01' })),
      fiche({ n: 'X', c: '"><script>alert(1)</script>', d: '01' }),
      fiche({ n: 'Y', c: 'Saint-Étienne', d: '01' }),
      fiche({ n: 'Z', c: 'Saint Etienne', d: '01' }),
    ]
    const html = pagesDepartements(fiches).find((p) => p.chemin === `${DOSSIER}/01/index.html`)?.contenu ?? ''
    expect(html).not.toContain('<script>alert')
    const ancres = [...sommaire(html).matchAll(/href="#([^"]+)"/g)].map((m) => m[1])
    expect(ancres.length).toBe(SEUIL_DU_SOMMAIRE + 3)
    expect(new Set(ancres).size).toBe(ancres.length)
    for (const ancre of ancres) {
      expect(ancre).toMatch(/^c-[a-z0-9-]+$/)
      expect(html.split(`<h2 id="${ancre}">`).length - 1, ancre).toBe(1)
    }
  })
})

describe('S485 : la pastille de la catégorie', () => {
  it('CA1 : chaque fiche la porte devant son libellé, à la couleur de sa catégorie', () => {
    let vues = 0
    for (const [code, fiches] of parDepartement(FICHES)) {
      const html = page(`${DOSSIER}/${code}/index.html`)
      const pastilles = [...html.matchAll(/<p><span class="pastille cat-(\d)" aria-hidden="true"><\/span><strong>([^<]+)<\/strong>/g)]
      expect(pastilles.length, code).toBe(fiches.length)
      expect(html.split('class="pastille').length - 1, code).toBe(fiches.length)
      pastilles.forEach((m, i) => {
        const b = fiches[i]
        expect(Number(m[1]), b.n).toBe(b.cat)
        expect(m[2], b.n).toBe(echapper(CATEGORIES[b.cat]))
        vues++
      })
    }
    expect(vues).toBe(EN_ACTIVITE.length)
  })
})

describe('S490 (#511) : « Pas de vente » sur la page d’un département', () => {
  it('chaque fiche « Pas de vente » de confiance moyenne y porte la phrase de sa catégorie, jamais « cite la vente »', () => {
    const fiches = EN_ACTIVITE.filter((b) => b.cat === 3 && b.conf === 'moyenne')
    expect(fiches.length).toBeGreaterThan(0)
    for (const b of fiches) {
      const html = page(`${DOSSIER}/${b.d}/index.html`)
      expect(html, b.n).toContain(`<strong>${CATEGORIES[3]}</strong> · ${echapper(phraseConfiance(b, 'fr'))}`)
      expect(html, b.n).not.toContain(`<strong>${CATEGORIES[3]}</strong> · La source cite la vente`)
    }
  })
})


describe('S700 : d’un département à ses voisins', () => {
  const page = (code: string) => PAGES.find((p) => p.chemin === `departements/${code}/index.html`)?.contenu ?? ''

  it('CA1 : un département mène aux autres de sa région, pas à lui-même ni ailleurs', () => {
    const bloc = (code: string) => /<h2>Ailleurs en région [^<]+<\/h2>\n<ul class="colonnes">.*?<\/ul>/s.exec(page(code))?.[0] ?? ''
    expect(bloc('29')).toContain('<h2>Ailleurs en région Bretagne</h2>')
    expect([...bloc('29').matchAll(/href="\.\.\/([^/]+)\/"/g)].map((m) => m[1])).toEqual(['22', '35', '56'])
  })

  it('CA1 : seul de sa région, pas de titre sans liste', () => {
    const rhone = FICHES.filter((b) => b.d === '69')
    const seule = pagesDepartements(rhone).find((p) => p.chemin === 'departements/69/index.html')?.contenu ?? ''
    expect(seule).toContain('<h1>')
    expect(seule).not.toContain('Ailleurs en région')
  })
})

describe('S720 : ce que la page d’un département dit en plus', () => {
  const une = (plus: Partial<Brasserie>, osm: string[] = []) => pagesDepartements([fiche({ n: 'A', ...plus })], [], new Set(osm)).find((p) => p.chemin === `${DOSSIER}/69/index.html`)?.contenu ?? ''

  it('CA2 : ses comptes ne comprennent pas les points OpenStreetMap de l’application (#549)', () => {
    expect(une({}, ['69'])).toContain('Les points OpenStreetMap non vérifiés, que l’application ajoute à sa liste, ne sont pas comptés ici.')
    expect(une({}, ['38'])).not.toContain('OpenStreetMap non vérifiés')
  })

  it('CA5 : un numéro s’appelle d’un toucher, et dit où il a été lu quand ce n’est pas chez elle (#466)', () => {
    const tel = '04 78 00 00 00'
    const chezElle = une({ contact: { tel, site: 'https://exemple.fr/', source: 'https://exemple.fr/contact', verifieLe: '2026-12-01' } })
    expect(chezElle).toContain(`<a class="appeler" href="tel:+33478000000">Appeler ${tel}</a></p>`)
    const ailleurs = une({ contact: { tel, source: 'https://office.example/fiche', verifieLe: '2026-12-01' } })
    expect(ailleurs).toContain(`Appeler ${tel}</a>. Numéro lu sur <a`)
    expect(une({ contact: undefined })).not.toContain('class="appeler"')
    expect(readFileSync('public/pages.css', 'utf8')).toMatch(/\.appeler \{[^}]*min-height: 44px/)
  })
})

describe('S728 : la liste JSON-LD d’un département', () => {
  const liste = (html: string) =>
    (JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/s.exec(html)?.[1] ?? '{}') as { itemListElement?: { item: Record<string, unknown> }[] }).itemListElement ?? []

  it('CA2 : chaque brasserie y est la même donnée que sur sa page', () => {
    let vues = 0
    for (const [code, fiches] of parDepartement(FICHES)) {
      const etablies = fiches.filter((b) => b.cat !== 0)
      const items = liste(page(`${DOSSIER}/${code}/index.html`)).map((x) => x.item)
      expect(items.length, code).toBe(etablies.length)
      etablies.forEach((b, i) => {
        const attendu = { ...donneesStructurees(b, `${ORIGINE_PUBLIEE}${cheminDeBrasserie(b)}`) }
        delete attendu['@context']
        expect(items[i], b.n).toEqual(JSON.parse(JSON.stringify(attendu)))
        vues++
      })
    }
    expect(vues).toBeGreaterThan(100)
  })

  // Après les fêtes, les grilles de fin d'année sont passées : la liste perdait les horaires (revue adverse S728).
  it('CA2 : après une grille passée, les horaires restent ceux de la page', () => {
    vi.useFakeTimers({ now: new Date('2027-01-05T12:00:00Z') })
    try {
      const nord = pagesDepartements(FICHES).find((p) => p.chemin === `${DOSSIER}/59/index.html`)?.contenu ?? ''
      const fives = FICHES.find((b) => b.n === 'Brasserie Fives Cail')
      expect(fives).toBeDefined()
      const item = liste(nord).map((x) => x.item).find((x) => x['name'] === fives?.n)
      expect(item?.['openingHoursSpecification']).toBeDefined()
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('S797 (#615) : une ligne en anglais, et le chemin vers l’application', () => {
  it('sur chaque page de département et de brasserie, une seule fois, dite en anglais', () => {
    const departements = PAGES.filter((p) => /^departements\/[^/]+\/index\.html$/.test(p.chemin))
    expect(departements.length).toBeGreaterThan(80)
    for (const p of departements) {
      const code = p.chemin.split('/')[1] ?? ''
      expect(p.contenu.split(ligneEnAnglais(`../../?dep=${code}`)), code).toHaveLength(2)
    }
    for (const b of FICHES) expect(pageDeBrasserie(b, 'x').split(ligneEnAnglais(`../../#fiche=${encodeURIComponent(b.n)}`, true)), b.n).toHaveLength(2)
  })

  it('le bouton qu’elle nomme est celui de l’application', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    expect(app).toContain("{langue === 'fr' ? 'English' : 'Français'}")
    expect(app).toContain("{langue === 'fr' ? 'EN' : 'FR'}")
    expect(readFileSync('src/Fiche.tsx', 'utf8')).toContain('Read this in English')
    expect(ligneEnAnglais('x')).toContain('then choose “English” (or “EN”) at the top')
    expect(ligneEnAnglais('x', true)).toContain('then choose “Read this in English”, or “English” (or “EN”) at the top')
  })
})
