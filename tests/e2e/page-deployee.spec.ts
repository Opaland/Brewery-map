import { readFileSync } from 'node:fs'
import { ADRESSE_LOCALE } from '../../outils/port'
import { POLITIQUE } from '../../build/csp'
import { sha256 } from '../../outils/empreintes'
import { expect, test } from './position'
import { absentsDuCache, promessePrecache } from './precache'
import { ouvrirRepliFinal, sansTuiles, versLaCarte } from './reseau'

/**
 * La page réellement publiée, et non celle qu'on vient de construire.
 *
 * Repris de Sentiers. La suite locale prouve que `dist/` est juste ; elle ne
 * dit rien de ce que GitHub Pages sert. Entre les deux il y a l'artefact et le
 * cache : le workflow de déploiement la lance avec `MOUSSE_URL`.
 *
 * Sans `MOUSSE_URL`, elle tourne contre le `dist/` local, dans la porte (S641).
 * Elle n'y prouve rien de Pages, mais elle y rougit quand un écran change sous
 * elle : le 27/12, la barre du bas (S495) a déplacé la carte, la porte était
 * verte, et la sonde n'a rougi qu'une fois la page publiée.
 *
 * Vue rouge en local le 15/10 : `MOUSSE_URL=http://localhost:4317/nexistepas/`
 * sert le repli 404 de `vite preview` — voir docs/SPRINTS.md, S1.
 */
const PUBLIEE = process.env['MOUSSE_URL'] !== undefined && process.env['MOUSSE_URL'] !== ''
const URL_SONDEE = PUBLIEE ? (process.env['MOUSSE_URL'] as string) : `${ADRESSE_LOCALE}/`

test.describe('la page publiée', () => {
  // S334 (revue globale du 19/10, C9) : la page servie est celle de ce
  // commit. Le job calcule l'empreinte de son propre build ; Pages et son
  // cache peuvent tarder, d'où une relecture pendant deux minutes.
  test('sert la version de ce commit', async ({ request }) => {
    test.skip(!PUBLIEE, 'MOUSSE_URL non défini : aucune page publiée à comparer')
    const empreinte = process.env['MOUSSE_EMPREINTE'] ?? ''
    // En CI, une empreinte absente est une panne de la sonde, pas une raison de se taire.
    if (process.env['CI'] !== undefined) expect(empreinte, 'MOUSSE_EMPREINTE vide en CI').not.toBe('')
    test.skip(empreinte === '', 'MOUSSE_EMPREINTE non défini')
    await expect
      .poll(
        async () => {
          const r = await request.get(new URL(`sw.js?v=${String(Date.now())}`, URL_SONDEE).toString())
          return /const EMPREINTE = '([0-9a-f]+)'/.exec(await r.text())?.[1]
        },
        { timeout: 120_000, intervals: [5_000] },
      )
      .toBe(empreinte)
  })

  // S722 (#277) : ce qui est servi est ce que la CI a mesuré.
  test('porte son commit, et les empreintes de ce qu’elle sert', async ({ request }) => {
    test.skip(!PUBLIEE, 'MOUSSE_URL non défini : aucune page publiée à comparer')
    const demander = (chemin: string) => request.get(new URL(`${chemin}?v=${String(Date.now())}`, URL_SONDEE).toString())
    // Un 5xx de Pages se redemande (503 vu le 27/12).
    const lire = async (chemin: string) => {
      let r = await demander(chemin)
      for (let essai = 0; essai < 3 && r.status() >= 500; essai++) r = await demander(chemin)
      expect(r.status(), chemin).toBe(200)
      return r.body()
    }
    const commit = process.env['GITHUB_SHA'] ?? ''
    if (process.env['CI'] !== undefined) expect(commit).not.toBe('')
    const lireBuild = async () => JSON.parse((await lire('build.json')).toString()) as { commit: string; sha256sums: string }
    // Pages et son cache peuvent tarder : la même attente que pour l'empreinte.
    if (commit !== '') await expect.poll(async () => (await lireBuild()).commit, { timeout: 120_000, intervals: [5_000] }).toBe(commit)
    const build = await lireBuild()
    const sommes = await lire('SHA256SUMS')
    expect(sha256(sommes)).toBe(build.sha256sums)
    const parFichier = new Map(sommes.toString().trim().split('\n').map((l) => l.split('  ').reverse() as [string, string]))
    const accueil = (await lire('index.html')).toString()
    const scripts = [...accueil.matchAll(/(?:src|href)="\.\/(assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1])
    expect(scripts.length).toBeGreaterThan(1)
    for (const chemin of ['index.html', 'sw.js', ...scripts]) expect(sha256(await lire(chemin)), chemin).toBe(parFichier.get(chemin))
  })

  test('répond, monte, et ne perd aucun asset', async ({ page }) => {
    if (!PUBLIEE) await sansTuiles(page)
    const origine = new URL(URL_SONDEE).origin
    const echecs: string[] = []
    page.on('response', (r) => {
      if (r.status() >= 400 && r.url().startsWith(origine)) {
        echecs.push(`${String(r.status())} ${r.url()}`)
      }
    })
    const erreurs: string[] = []
    page.on('pageerror', (e) => erreurs.push(e.message))

    const reponse = await page.goto(URL_SONDEE, { timeout: 30_000 })
    expect(reponse?.status(), 'la page publiée ne répond pas 200').toBe(200)
    await expect(
      page.getByRole('heading', { name: 'Mousse de Poche', level: 1 }),
    ).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('mention-alcool')).toBeVisible()
    // La carte ne se charge qu'à l'approche (S20) : la sonde y va, sinon son
    // chunk publié ne serait plus jamais demandé ici.
    await versLaCarte(page)
    // Un 5xx est un hoquet de l'hébergeur (le 27/12, un 503 sur
    // `communes/63.json` juste après la publication, servi ensuite) : on
    // redemande le fichier, et il compte s'il manque encore. Un 404, lui,
    // compte tout de suite.
    for (const e of echecs.filter((x) => x.startsWith('5'))) {
      const url = e.slice(4)
      await expect.poll(async () => (await page.request.get(url)).status(), { message: e, timeout: 30_000 }).toBe(200)
      echecs.splice(echecs.indexOf(e), 1)
    }
    expect(echecs, `requêtes en échec : ${echecs.join(' | ')}`).toEqual([])
    expect(erreurs, `erreurs JavaScript : ${erreurs.join(' | ')}`).toEqual([])
  })

  // S648 : Pages rend notre page à une adresse inconnue, pas la sienne, en anglais.
  test('une adresse inconnue rend la page 404 de Mousse de Poche', async ({ request }) => {
    test.skip(!PUBLIEE, '`vite preview` rend l’application à une adresse inconnue')
    const r = await request.get(new URL('brasseries/nexistepas/', URL_SONDEE).href)
    expect(r.status()).toBe(404)
    expect(await r.text()).toContain('Cette page n’existe pas')
  })

  // S432 : les pages par département et le plan du site, tels que Pages les sert (§7).
  test('une page de département et le plan du site répondent', async ({ page, request }) => {
    const reponse = await page.goto(new URL('departements/69/', URL_SONDEE).href, { timeout: 30_000 })
    expect(reponse?.status()).toBe(200)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Brasseries artisanales : Rhône (69)')
    // Le sommaire par région (S645).
    const sommaire = await request.get(new URL('departements/', URL_SONDEE).href)
    expect(await sommaire.text()).toContain('<summary>Bretagne')
    const plan = await request.get(new URL('sitemap.xml', URL_SONDEE).href)
    expect(plan.status()).toBe(200)
    expect(await plan.text()).toContain('/departements/69/</loc>')
  })

  // S241 : le parcours, sur la page servie par Pages. Une fiche qui a une
  // source, choisie dans les données : « fiche-source » est rendu même sans
  // source (« Aucune source lue… », 58 fiches sur 166), et la première ligne
  // pouvait en être une (revue adverse S241).
  test('une fiche s’ouvre, avec sa source et « Y aller »', async ({ page }) => {
    const avecSource = (JSON.parse(readFileSync('data/breweries.json', 'utf8')) as { n: string; src?: string }[]).find(
      (b) => b.src !== undefined && b.src !== '',
    )
    expect(avecSource, 'une fiche avec source dans les données').toBeDefined()
    const { n, src } = avecSource as { n: string; src: string }
    await page.goto(URL_SONDEE, { timeout: 30_000 })
    await page.getByTestId('recherche').fill(n)
    const ligne = page.locator(`button.ligne[data-nom="${n}"]`)
    await expect(ligne).toBeVisible({ timeout: 20_000 })
    await ligne.click()
    await expect(ligne).toHaveAttribute('aria-expanded', 'true')
    const fiche = page.getByTestId('fiche')
    // La provenance est dans le repli final de la fiche (S399).
    await ouvrirRepliFinal(page)
    await expect(fiche.getByTestId('fiche-source').getByRole('link')).toHaveAttribute('href', src)
    await expect(fiche.getByTestId('fiche-y-aller')).toBeVisible()
  })

  // S411 : les pages statiques sont servies par Pages, à leur adresse sans
  // nom de fichier (`brasseries/<id>/`), et le plan du site les annonce.
  test('une page de brasserie, le sommaire des départements et le plan du site répondent', async ({ page, request }) => {
    const premiere = (JSON.parse(readFileSync('data/breweries.json', 'utf8')) as { id?: string; n: string }[]).at(0)
    const n = premiere?.n ?? ''
    expect(n, 'une fiche dans les données').not.toBe('')
    expect(premiere?.id, 'la fiche a son identifiant (S492)').toBeTruthy()
    const chemin = `brasseries/${premiere?.id ?? ''}/`
    const reponse = await page.goto(new URL(chemin, URL_SONDEE).toString(), { timeout: 30_000 })
    expect(reponse?.status()).toBe(200)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(n)
    await page.getByRole('link', { name: 'Toutes les brasseries, par département' }).click()
    await expect(page).toHaveURL(/\/departements\/$/)
    const plan = await request.get(new URL('sitemap.xml', URL_SONDEE).toString())
    expect(plan.status()).toBe(200)
    expect(await plan.text()).toContain(`/${chemin}</loc>`)
  })

  // S241 : la CSP servie est celle qu'on teste en local (securite.spec.ts).
  test('la politique de sécurité publiée est celle du build', async ({ page }) => {
    await page.goto(URL_SONDEE, { timeout: 30_000 })
    const publiee = await page
      .locator('meta[http-equiv="Content-Security-Policy"]')
      .getAttribute('content')
    expect(publiee).toBe(POLITIQUE)
  })
})

// S241 : hors ligne publié. Le service worker est permis ici seulement ; on
// interroge le cache lui-même (setOffline ne le touche pas, CLAUDE.md §1).
test.describe('la page publiée, hors ligne', () => {
  test.use({ serviceWorkers: 'allow' })

  test('le service worker publié précache tout ce qu’il promet', async ({ page }) => {
    const sw = await page.request.get(new URL('sw.js', URL_SONDEE).href)
    expect(sw.status(), 'sw.js publié').toBe(200)
    const { fichiers, empreinte } = promessePrecache(await sw.text())
    expect(fichiers.length).toBeGreaterThan(8)
    expect(empreinte).toBeDefined()
    await page.goto(URL_SONDEE, { timeout: 30_000 })
    expect(await absentsDuCache(page, fichiers, empreinte ?? '')).toEqual([])
  })
})
