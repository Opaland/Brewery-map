import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CATEGORIES } from '../../src/core/categories'
import {
  CHEMIN_SITEMAP,
  CHEMIN_SOMMAIRE,
  cheminDeLaPage,
  decouperAdresse,
  pageDuDepartement,
  pagesStatiques,
  sitemap,
} from '../../src/core/pages-departement'
import { type Brasserie, validerBrasseries } from '../../src/core/schema'
import { ADRESSE_DU_SITE } from '../../src/core/site'

/**
 * S411 (#380, première partie) : une page par département, lisible sans
 * JavaScript, fabriquée au build depuis `data/breweries.json`.
 */
const MENTION = 'L’abus d’alcool est dangereux pour la santé, à consommer avec modération.'

function fiche(reste: Partial<Brasserie> & Pick<Brasserie, 'n' | 'd'>): Brasserie {
  return {
    c: 'Brignais',
    lat: 45.67,
    lon: 4.75,
    km: 0,
    cat: 1,
    conf: 'moyenne',
    note: 'Lue sur le site.',
    addr: '2A route de Lyon, 69530 Brignais',
    src: 'https://exemple.fr/',
    coordPrecision: 'address',
    beers: [],
    ...reste,
  }
}

const FERMEE = { source: 'https://exemple.fr/fermee', verifieLe: '2026-10-20' }

const GRILLE = { nature: 'accueil' as const, sam: [['10:00', '18:00']] as [string, string][], source: 'https://exemple.fr/', verifieLe: '2026-10-20' }

const FICHES: Brasserie[] = [
  fiche({ n: 'Ninkasi Brignais', d: '69', verifieLe: '2026-10-20', horaires: [GRILLE], contact: { tel: '04 72 31 74 93', site: 'https://www.ninkasi.fr/', source: 'https://www.ninkasi.fr/', verifieLe: '2026-10-20' } }),
  fiche({ n: 'Au Centre', d: '69', c: 'Oullins', addr: 'Oullins', cat: 2, coordPrecision: 'centre', verifieLe: '2026-11-02' }),
  fiche({ n: 'Sans Preuve', d: '69', c: 'Solaize', cat: 0, conf: '', src: '', note: 'Aucune source fiable lue pour cette brasserie.' }),
  fiche({ n: 'Rideau Baissé', d: '69', fermee: FERMEE }),
  fiche({ n: 'La Savoyarde', d: '73', c: 'Chambéry', addr: '1 rue de Boigne, 73000 Chambéry' }),
  fiche({ n: 'Toute Fermée', d: '01', c: 'Bourg-en-Bresse', fermee: FERMEE }),
]

/** Le texte que la page montre : balises retirées, entités relues. */
function texteDe(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replace(/\s+/g, ' ')
}

function jsonLd(html: string): Record<string, unknown> {
  const m = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)
  if (m?.[1] === undefined) throw new Error('pas de JSON-LD')
  return JSON.parse(m[1]) as Record<string, unknown>
}

describe('S411 : les pages par département', () => {
  it('CA1 : une page par département qui a une fiche non fermée, et pour aucun autre', () => {
    const chemins = pagesStatiques(FICHES).map((p) => p.chemin)
    expect(chemins).toContain('d/69/index.html')
    expect(chemins).toContain('d/73/index.html')
    // L'Ain n'a qu'une fiche, fermée : pas de page vide.
    expect(chemins).not.toContain('d/01/index.html')
    expect(chemins.filter((c) => /^d\/[^/]+\/index\.html$/.test(c))).toHaveLength(2)
  })

  it('CA2 : chaque fiche, sa commune, sa catégorie ; une fermée n’y est pas', () => {
    const html = pageDuDepartement('69', FICHES)
    const texte = texteDe(html)
    expect(texte).toContain('Rhône')
    for (const nom of ['Ninkasi Brignais', 'Au Centre', 'Sans Preuve']) expect(texte).toContain(nom)
    for (const commune of ['Brignais', 'Oullins', 'Solaize']) expect(texte).toContain(commune)
    for (const cat of [0, 1, 2] as const) expect(texte).toContain(CATEGORIES[cat])
    // Une catégorie sans fiche n'a pas de titre vide.
    expect(texte).not.toContain(CATEGORIES[3])
    expect(texte).not.toContain('Rideau Baissé')
    expect(texte).not.toContain('La Savoyarde')
    // La commune d'abord, puis le nom, puis la voie : la commune n'est dite qu'une fois.
    expect(texte).toMatch(/Brignais\s+Ninkasi Brignais\s+2A route de Lyon\s/)
    expect(texte).not.toContain('69530')
    expect(texte.match(/Oullins/g)).toHaveLength(1)
    // Par commune, pas par nom : Brignais, Oullins, Solaize dans leurs sections.
    expect(html.indexOf('Ninkasi Brignais')).toBeLessThan(html.indexOf('Au Centre'))
    // Le compte dit ce qu'on peut y faire, et ce qui n'est pas établi.
    expect(texte).toContain('3 brasseries : 1 où boire sur place, 1 où acheter seulement, 1 à confirmer.')
    // Seule la fiche qui a des horaires le dit ; le téléphone dit ce qu'il fait.
    expect(texte.match(/Horaires connus/g)).toHaveLength(1)
    expect(texte).toContain('Appeler le 04 72 31 74 93')
  })

  it('CA3 : rien de ce qui est lu ne devient une balise', () => {
    const piege = fiche({
      n: 'Tom & Co <script>alert(1)</script> "x"',
      d: '69',
      c: 'Lyon </script><b>',
      addr: `1 rue <img src=x onerror=alert(1)> d'ici`,
    })
    const html = pageDuDepartement('69', [piege])
    expect(html).not.toContain('<script>alert(1)')
    expect(html).not.toContain('<img')
    expect(html).not.toContain('<b>')
    // Un seul bloc de script : le JSON-LD, que le nom ne peut pas refermer.
    expect(html.match(/<script/g)).toHaveLength(1)
    expect(html.match(/<\/script>/g)).toHaveLength(1)
    expect(texteDe(html)).toContain('Tom & Co <script>alert(1)</script> "x"')
    const liste = jsonLd(html).itemListElement as { item: { name: string } }[]
    expect(liste[0]?.item.name).toBe('Tom & Co <script>alert(1)</script> "x"')
    // Le lien de la fiche porte le nom entier, encodé.
    expect(html).toContain(`../../#fiche=${encodeURIComponent(piege.n).replaceAll("'", '&#39;')}`)
  })

  it('CA4 : un ItemList de Brewery ; geo seulement quand le point est à l’adresse', () => {
    const donnees = jsonLd(pageDuDepartement('69', FICHES))
    expect(donnees['@type']).toBe('ItemList')
    expect(donnees.numberOfItems).toBe(3)
    const items = (donnees.itemListElement as { position: number; item: Record<string, unknown> }[]).map((e) => e.item)
    expect(items.map((i) => i['@type'])).toEqual(['Brewery', 'Brewery', 'Brewery'])
    const parNom = new Map(items.map((i) => [i.name, i]))
    const ninkasi = parNom.get('Ninkasi Brignais')
    expect(ninkasi?.geo).toEqual({ '@type': 'GeoCoordinates', latitude: 45.67, longitude: 4.75 })
    expect(ninkasi?.telephone).toBe('+33472317493')
    // Le site de la brasserie quand il est connu ; sinon sa fiche.
    expect(ninkasi?.url).toBe('https://www.ninkasi.fr/')
    expect(parNom.get('Au Centre')?.url).toBe(`${ADRESSE_DU_SITE}#fiche=Au%20Centre`)
    expect(ninkasi?.address).toEqual({
      '@type': 'PostalAddress',
      streetAddress: '2A route de Lyon',
      postalCode: '69530',
      addressLocality: 'Brignais',
      addressCountry: 'FR',
    })
    // Le centre d'une commune n'est pas l'emplacement d'un lieu (docs/PRECISION.md).
    expect(parNom.get('Au Centre')).not.toHaveProperty('geo')
    expect(parNom.get('Au Centre')).not.toHaveProperty('telephone')
    expect((parNom.get('Au Centre')?.address as Record<string, unknown>).addressLocality).toBe('Oullins')
    expect(parNom.get('Au Centre')?.address).not.toHaveProperty('streetAddress')
  })

  it('CA5 : la mention sanitaire, mot pour mot, et une adresse canonique absolue', () => {
    for (const page of pagesStatiques(FICHES).filter((p) => p.chemin.endsWith('.html'))) {
      expect(page.contenu).toContain(MENTION)
      expect(page.contenu).toContain(`<link rel="canonical" href="${ADRESSE_DU_SITE}${page.chemin.replace(/index\.html$/, '')}"`)
      expect(page.contenu).toContain('<html lang="fr">')
    }
  })

  it('CA6 : le sommaire liste les départements couverts avec leur nombre de fiches', () => {
    const sommaire = pagesStatiques(FICHES).find((p) => p.chemin === CHEMIN_SOMMAIRE)
    const texte = texteDe(sommaire?.contenu ?? '')
    expect(sommaire?.contenu).toContain('href="69/"')
    expect(sommaire?.contenu).toContain('href="73/"')
    expect(sommaire?.contenu).not.toContain('href="01/"')
    expect(texte).toContain('Rhône (69)')
    expect(texte).toMatch(/Rhône \(69\)\s*:?\s*3 brasseries/)
    expect(texte).toMatch(/Savoie \(73\)\s*:?\s*1 brasserie\b/)
  })

  it('CA6 : le sitemap liste l’accueil, le sommaire et chaque page, en adresses absolues', () => {
    const xml = pagesStatiques(FICHES).find((p) => p.chemin === CHEMIN_SITEMAP)?.contenu ?? ''
    expect(xml).toBe(sitemap(FICHES))
    const adresses = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
    expect(adresses).toEqual([ADRESSE_DU_SITE, `${ADRESSE_DU_SITE}d/`, `${ADRESSE_DU_SITE}d/69/`, `${ADRESSE_DU_SITE}d/73/`])
    // La date d'une page est la dernière vérification lue dans ses fiches, pas le jour du build.
    expect(xml).toContain(`<loc>${ADRESSE_DU_SITE}d/69/</loc><lastmod>2026-11-02</lastmod>`)
    // Une fermeture change la page : sa date compte aussi.
    const fermeeApres = [...FICHES, fiche({ n: 'Partie', d: '69', fermee: { source: 'https://exemple.fr/', verifieLe: '2026-12-01' } })]
    expect(sitemap(fermeeApres)).toContain(`<loc>${ADRESSE_DU_SITE}d/69/</loc><lastmod>2026-12-01</lastmod>`)
    expect(xml).toContain(`<loc>${ADRESSE_DU_SITE}d/73/</loc></url>`)
  })

  it('CA8 et CA9 : la page mène à l’application, sur le département et sur la fiche', () => {
    const html = pageDuDepartement('69', FICHES)
    expect(html).toContain('href="../../?dep=69"')
    expect(html).toContain('href="../../#fiche=Ninkasi%20Brignais"')
    expect(html).toContain('href="../"')
    expect(cheminDeLaPage('2A')).toBe('d/2A/index.html')
  })

  it('aucune page n’embarque de script exécutable ni de ressource tierce', () => {
    for (const page of pagesStatiques(FICHES).filter((p) => p.chemin.endsWith('.html'))) {
      expect(page.contenu).not.toMatch(/<script(?! type="application\/ld\+json")/)
      // Toute feuille de style est un fichier du site, en chemin relatif
      // (l'ancienne regex attendait `href` avant `rel` et ne pouvait pas
      // échouer : revue adverse).
      const feuilles = [...page.contenu.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*>/g)].map((m) => /href="([^"]*)"/.exec(m[0])?.[1])
      expect(feuilles).toHaveLength(1)
      expect(feuilles[0]).toMatch(/^(\.\.\/)?pages\.css$/)
      expect(page.contenu).not.toMatch(/<(img|iframe|object|embed|link[^>]*rel="preload")\b/)
      expect(page.contenu).toContain(`content="default-src 'none'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'"`)
    }
  })

  it('le fichier réel passe : autant de pages que de départements ouverts, chaque fiche ouverte nommée une fois', () => {
    const verdict = validerBrasseries(JSON.parse(readFileSync('data/breweries.json', 'utf8')))
    if (!verdict.ok) throw new Error(verdict.erreurs.join('\n'))
    const ouvertes = verdict.brasseries.filter((b) => b.fermee === undefined)
    const pages = pagesStatiques(verdict.brasseries).filter((p) => /^d\/[^/]+\/index\.html$/.test(p.chemin))
    expect(pages).toHaveLength(new Set(ouvertes.map((b) => b.d)).size)
    const total = pages.reduce((n, p) => n + (jsonLd(p.contenu).numberOfItems as number), 0)
    expect(total).toBe(ouvertes.length)
  })
})

describe('S411 : l’adresse du site, écrite une fois', () => {
  it('CA13 : index.html dit la même adresse, en og:url, en image et en adresse canonique', () => {
    const html = readFileSync('index.html', 'utf8')
    expect(html).toContain(`<meta property="og:url" content="${ADRESSE_DU_SITE}" />`)
    expect(html).toContain(`<meta property="og:image" content="${ADRESSE_DU_SITE}og.jpg" />`)
    expect(html).toContain(`<link rel="canonical" href="${ADRESSE_DU_SITE}" />`)
  })

  it('CA12 : le bloc <noscript> de l’accueil mène au sommaire des départements', () => {
    const noscript = /<noscript>([\s\S]*?)<\/noscript>/.exec(readFileSync('index.html', 'utf8'))?.[1] ?? ''
    expect(noscript).toContain('href="d/"')
  })

  it('aucun autre fichier de src/, de build/ ou d’outils/ ne réécrit l’hôte', () => {
    const ecrivent = ['src', 'build', 'outils'].flatMap((dossier) =>
      readdirSync(dossier, { recursive: true, encoding: 'utf8' })
        .filter((f) => /\.(tsx?|css|mjs)$/.test(f))
        .map((f) => join(dossier, f))
        .filter((f) => readFileSync(f, 'utf8').includes('opaland.github.io')),
    )
    expect(ecrivent).toEqual([join('src', 'core', 'site.ts')])
  })

  it('aucune page ne promet que chaque fiche dit sa source : 34 n’en ont pas (revue adverse)', () => {
    for (const page of pagesStatiques(FICHES).filter((p) => p.chemin.endsWith('.html'))) {
      expect(page.contenu.replace('Chaque fiche dit sa source, ou qu’elle n’en a pas encore.', '')).not.toMatch(/chaque fiche dit/i)
    }
  })
})

describe('S411 : l’adresse découpée', () => {
  it.each([
    ['2A route de Lyon, 69530 Brignais', { voie: '2A route de Lyon', codePostal: '69530' }],
    ['1 rue Ernest Renan 29800 Landerneau', { voie: '1 rue Ernest Renan', codePostal: '29800' }],
    ['69530 Brignais', { codePostal: '69530' }],
    ['Oullins', {}],
    ['Lieu-dit Le Bourg, Plovan', {}],
  ])('%s', (adresse, attendu) => {
    expect(decouperAdresse(adresse)).toEqual(attendu)
  })
})
