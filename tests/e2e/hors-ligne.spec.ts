import { readFileSync } from 'node:fs'
import { expect, test } from './position'
import { absentsDuCache, promessePrecache } from './precache'
import { avecTuiles, ouvrirDepart, sansTuiles, versLaCarte, versLaListe } from './reseau'

/**
 * Hors ligne (Bernard). `context.setOffline` ne s'applique pas aux requêtes
 * du service worker (leçon de Sentiers, CLAUDE.md §1) : un test « je coupe le
 * réseau et je recharge » passerait avec et sans précache. On interroge donc
 * **le cache lui-même**.
 */
test.describe('le service worker', () => {
  test.use({ serviceWorkers: 'allow' })

  test('précache l’application entière, données comprises', async ({ page }) => {
    const { fichiers: liste, empreinte } = promessePrecache(readFileSync('dist/sw.js', 'utf8'))
    expect(liste.length).toBeGreaterThan(8)
    expect(liste.some((f) => /\/assets\/Carte-.*\.js$/.test(f))).toBe(true)
    // La suite des fiches (S294), hors du premier écran : hors ligne aussi.
    expect(liste.some((f) => /\/assets\/breweries-.*\.js$/.test(f))).toBe(true)
    // L'aide (S640) : ses textes ne sont pas dans le premier écran, mais servent sans réseau.
    expect(liste.some((f) => /\/assets\/Aide-.*\.js$/.test(f))).toBe(true)
    expect(empreinte).toBeDefined()

    await page.goto('/')
    // L'icône masquable, que la page ne demande jamais, ne peut être dans le
    // cache que par l'installation.
    const manquants = await absentsDuCache(page, liste, empreinte ?? '')
    expect(liste).toContain('./icon-maskable-512.png')
    // Les communes, d'avance (S42) : hors ligne sans recherche préalable.
    expect(liste).toEqual(expect.arrayContaining(['./communes-france.json', './communes/departements.json']))
    expect(manquants).toEqual([])
    await expect(page.getByTestId('etat-hors-ligne')).toContainText(
      'Prête pour une utilisation hors connexion',
    )
  })
})

test.describe('sans réseau, l’interface le dit', () => {
  test.beforeEach(async ({ page }) => {
    await sansTuiles(page)
  })

  test('fond de carte absent : la carte le dit, la liste reste', async ({ page }) => {
    await page.goto('/')
    await versLaCarte(page)
    await expect(page.getByTestId('fond-absent')).toContainText(
      'Fond de carte incomplet ou indisponible',
    )
    // La liste reste, sur son écran (S495).
    await versLaListe(page)
    await expect(page.getByTestId('liste').getByRole('listitem').first()).toBeVisible()
  })

  test('hors connexion : un bandeau prévient que les fiches restent consultables', async ({
    page,
    context,
  }) => {
    await page.goto('/')
    // L'application montée d'abord : couper le réseau avant revenait à
    // tester la course entre le rendu et l'écoute, pas le bandeau (S18).
    await expect(page.getByTestId('liste').getByRole('listitem').first()).toBeVisible()
    await expect(page.getByTestId('hors-ligne')).toHaveCount(0)
    await context.setOffline(true)
    await expect(page.getByTestId('hors-ligne')).toContainText('toutes les fiches restent consultables')
    await context.setOffline(false)
    await expect(page.getByTestId('hors-ligne')).toHaveCount(0)
  })
})

/**
 * S806 (#630) : le bandeau poussait la légende sous le compte. Sous 640 px de
 * haut, où la carte est à son minimum, c'est lui qui se lit en défilant.
 */
for (const langue of ['fr', 'en'] as const) {
  test.describe(`hors ligne, sur la carte (${langue})`, () => {
    test.use({ langue })
    for (const [largeur, hauteur] of [[320, 568], [320, 640], [360, 639], [360, 640], [390, 664], [390, 844], [412, 839]] as const) {
      test(`à ${String(largeur)} × ${String(hauteur)}, la légende se lit au-dessus du compte`, async ({ page, context }) => {
        await page.setViewportSize({ width: largeur, height: hauteur })
        await avecTuiles(page)
        await page.goto('/')
        await versLaCarte(page)
        // `versLaCarte` défile de 8 px si elle voit encore la place de la carte (vu en CI le 30/12).
        await page.evaluate(() => {
          window.scrollTo({ top: 0, behavior: 'instant' })
        })
        await context.setOffline(true)
        await expect(page.getByTestId('hors-ligne')).toBeVisible()
        const etat = () =>
          page.evaluate(() => {
            const cadre = (s: string) => document.querySelector(s)?.getBoundingClientRect()
            const [l, c, carte] = [cadre('[data-testid="legende-carte"]'), cadre('.barre-compte'), cadre('[data-testid="carte"]')]
            const bandeau = document.querySelector('[data-testid="hors-ligne"]')
            if (l === undefined || c === undefined || carte === undefined || bandeau === null) return 'absent'
            if (window.scrollY !== 0) return 'défilée'
            if (carte.height < 200) return `carte de ${String(Math.round(carte.height))} px`
            // 4 px de marge, comme en ligne (S789).
            if (l.top < 0 || Math.round(l.bottom) + 4 > Math.round(c.top)) return `légende à ${String(Math.round(l.bottom))}, compte à ${String(Math.round(c.top))}`
            const b = bandeau.getBoundingClientRect()
            const vu = b.bottom <= window.innerHeight && bandeau.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2))
            return vu ? 'légende et bandeau' : 'légende seule'
          })
        // Plus bas, le bandeau peut tenir sous le compte sans défiler (360 × 639, en anglais).
        await expect.poll(etat).toMatch(hauteur < 640 ? /^légende (seule|et bandeau)$/ : /^légende et bandeau$/)
        if (hauteur >= 640) return
        // Au bout de la page, le bandeau est peint.
        await expect
          .poll(() =>
            page.evaluate(() => {
              window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })
              const bandeau = document.querySelector('[data-testid="hors-ligne"]')
              const b = bandeau?.getBoundingClientRect()
              return b !== undefined && [b.top + 4, b.bottom - 4].every((y) => bandeau?.contains(document.elementFromPoint(b.left + b.width / 2, y)))
            }),
          )
          .toBe(true)
      })
    }
  })
}

/** S809 (#642, Hugo) : téléphone couché, la légende est à côté de la carte ; elle passait sous le compte. */
for (const [cas, enLigne, tuiles] of [['en ligne', true, true], ['hors ligne', false, true], ['sans fond de carte', true, false]] as const) {
  for (const [largeur, hauteur] of [[844, 390], [740, 360], [667, 375]] as const) {
    test(`S809 : à ${String(largeur)} × ${String(hauteur)}, ${cas}, la légende se lit au-dessus du compte`, async ({ page, context }) => {
      await page.setViewportSize({ width: largeur, height: hauteur })
      await (tuiles ? avecTuiles : sansTuiles)(page)
      await page.goto('/')
      await versLaCarte(page)
      await context.setOffline(!enLigne)
      await expect(page.getByTestId('hors-ligne')).toHaveCount(enLigne ? 0 : 1)
      if (!tuiles) await expect(page.getByTestId('fond-absent')).toBeVisible()
      const cachees = () =>
          page.evaluate(() => {
            window.scrollTo({ top: 0, behavior: 'instant' })
            const carte = document.querySelector('[data-testid="carte"]')?.getBoundingClientRect()
            const lignes = [...document.querySelectorAll('[data-testid="legende-carte"] li')]
            if (carte === undefined || lignes.length < 5) return 'absente'
            if (carte.height < 200 || carte.width < 300) return `carte de ${String(Math.round(carte.width))} × ${String(Math.round(carte.height))}`
            const sous = lignes.filter((li) => {
              const r = li.getBoundingClientRect()
              return ![r.top + 2, r.bottom - 2].every((y) => li.contains(document.elementFromPoint(r.left + 20, y)))
            })
            return sous.map((li) => li.textContent).join(', ')
          })
      await expect.poll(cachees).toBe('')
      // Un moment choisi ajoute la ligne du pâle (persona Hugo).
      await page.locator('.moment-carte select').selectOption('sam')
      await expect(page.getByTestId('legende-pale')).toHaveCount(1)
      await expect.poll(cachees).toBe('')
    })
  }
}

// S240 (suite) : la mention de la carte peignait par-dessus la fin du
// message de repli ; posé en haut, il cachait ensuite les marqueurs et
// débordait à 200 % (revue adverse S248). Il est donc hors de la carte :
// on vérifie qu'il ne croise pas la carte, à toutes ces tailles.
for (const [largeur, texte] of [
  [412, 100],
  [320, 100],
  [320, 200],
] as const) {
  test(`fond absent, ${String(largeur)} px, texte ${String(texte)} % : le message ne couvre pas la carte`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 839 })
    await sansTuiles(page)
    await page.goto('/')
    if (texte !== 100) await page.addStyleTag({ content: `html { font-size: ${String(texte)}% !important; }` })
    await versLaCarte(page)
    const message = page.getByTestId('fond-absent')
    await expect(message).toBeVisible()
    const carte = page.getByTestId('carte')
    await expect
      .poll(async () => {
        const [a, b] = await Promise.all([message.boundingBox(), carte.boundingBox()])
        if (a === null || b === null) return 'sans cadre'
        const croise = a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
        return croise ? 'se croisent' : 'séparés'
      })
      .toBe('séparés')
    // Ce qui est peint aux deux bouts du message est le message (§1bis).
    await message.scrollIntoViewIfNeeded()
    const peint = await message.evaluate((m) => {
      const r = m.getBoundingClientRect()
      return [
        [r.left + 12, r.top + 8],
        [r.right - 12, r.bottom - 8],
      ].every(([x, y]) => m.contains(document.elementFromPoint(x, y)))
    })
    expect(peint).toBe(true)
  })
}

test('le manifeste rend l’application installable', async ({ request }) => {
  const m = (await (await request.get('/manifest.webmanifest')).json()) as {
    name: string
    display: string
    start_url: string
    icons: { src: string; sizes: string }[]
  }
  expect(m.display).toBe('standalone')
  expect(m.start_url).toBe('.')
  for (const taille of ['192x192', '512x512']) {
    const icone = m.icons.find((i) => i.sizes === taille)
    expect(icone, `icône ${taille}`).toBeDefined()
    expect((await request.get(`/${icone?.src ?? ''}`)).status()).toBe(200)
  }
})

test('sans le fichier d’un département, une commune se trouve par le fichier entier (repli de ChampOuQuoi, gardé d’avance depuis S42)', async ({ page }) => {
  await sansTuiles(page)
  await page.route(/\/communes\/\d[\dAB]\.json$/, (route) => route.abort())
  await page.goto('/')
  await ouvrirDepart(page)
  await page.getByTestId('recherche').fill('lyon')
  await expect(page.getByRole('option', { name: 'Lyon (69)', exact: true })).toBeVisible()
})
