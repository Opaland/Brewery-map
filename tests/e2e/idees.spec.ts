import { readFileSync } from 'node:fs'
import { ADRESSE_LOCALE } from '../../outils/port'
import { attendreGarde } from './garde'
import { expect, test } from './position'
import { derniereCopie, ouvrirFiltres, ouvrirRepliFinal, releverCopies, sansTuiles, versLaCarte, versLeCarnet } from './reseau'

/** S27 — les meilleures idées de la veille concurrentielle (docs/VEILLE-CONCURRENCE.md). */
test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
})

test('parcourir un département : ses brasseries, à toute distance', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('rayon').fill('5')
  await ouvrirFiltres(page)
  await page.getByTestId('departement').selectOption('73')
  await expect(page.getByTestId('compte')).toContainText('dans le département 73 · Savoie')
  const lieux = await page.locator('.ligne-lieu').allTextContents()
  expect(lieux.length).toBeGreaterThan(0)
  expect(lieux.every((t) => t.includes('(73)'))).toBe(true)
})

test('ma tournée : deux favoris, un lien Google Maps sans le départ', async ({ page }) => {
  await page.goto('/')
  // La plus proche, et la première dont la carte ne situe pas l'adresse (CA4
  // de S508) : les deux premières y sont toutes deux depuis S509.
  const lues = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as { n: string; coordPrecision: string }[]
  await page.locator('button.ligne').first().waitFor()
  const lignes = await page.locator('button.ligne .ligne-nom').allTextContents()
  const sansAdresse = lignes.findIndex((l) => lues.some((f) => l.trim() === f.n && f.coordPrecision !== 'address'))
  expect(sansAdresse).toBeGreaterThan(0)
  for (const rang of [0, sansAdresse]) {
    await page.locator('button.ligne').nth(rang).click()
    await page.getByTestId('bouton-favori').click()
    await page.locator('button.ligne').nth(rang).click()
  }
  await versLeCarnet(page)
  const lien = page.getByTestId('tournee-lien')
  await expect(lien).toBeVisible()
  // S410 (#379) : penser au retour, peint avant le lien de la tournée.
  const retour = page.getByTestId('tournee-retour')
  await expect(retour).toHaveText('Pensez au retour : prévoyez qui conduit, ou prenez les transports.')
  await retour.scrollIntoViewIfNeeded()
  await expect(retour).toBeInViewport()
  expect((await retour.boundingBox())?.y ?? Infinity).toBeLessThan((await lien.boundingBox())?.y ?? -Infinity)
  const url = new URL((await lien.getAttribute('href')) ?? '')
  expect(url.hostname).toBe('www.google.com')
  expect(url.searchParams.get('origin')).toBeNull()
  expect(url.searchParams.get('destination')).not.toBeNull()
  expect(url.searchParams.get('waypoints')).not.toBeNull()
  await expect(lien).toHaveAttribute('rel', 'noopener noreferrer')

  // S407 (#376) : la même tournée en GPX, fabriquée ici, sans aucune requête.
  await expect(page.getByTestId('tournee-jours')).toContainText(/toutes sont annoncées ouvertes|non précisé|aucun jour/)
  const etapes = ((await page.getByTestId('tournee').locator('p').first().textContent()) ?? '').replace(/^Ma tournée :\s*/, '').replace(/\.$/, '').split(' → ')
  expect(etapes).toHaveLength(2)
  // S508 (CA4) : une étape dont la carte ne situe pas l'adresse est nommée avant le lien.
  const fiches = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as { n: string; coordPrecision: string }[]
  const nonVerifiees = etapes.filter((n) => fiches.find((f) => f.n === n)?.coordPrecision !== 'address')
  expect(nonVerifiees, 'une étape au moins dont le point n’est pas à l’adresse, sinon ce test ne garde rien').not.toEqual([])
  const aVerifier = page.getByTestId('tournee-a-verifier')
  await expect(aVerifier).toHaveText(`À vérifier dans Google Maps avant de partir, car cette carte n’en situe pas l’adresse : ${nonVerifiees.join(', ')}.`)
  expect((await aVerifier.boundingBox())?.y ?? Infinity).toBeLessThan((await lien.boundingBox())?.y ?? -Infinity)
  // S649 : les deux gestes ensemble, après la réserve de vie privée, à la vue.
  await page.setViewportSize({ width: 360, height: 800 })
  const [image, gpxB, reserve] = await Promise.all(['tournee-image', 'tournee-gpx', 'tournee-vie-privee'].map((id) => page.getByTestId(id).boundingBox()))
  expect(image?.y).toBe(gpxB?.y)
  expect((reserve?.y ?? Infinity) + (reserve?.height ?? 0)).toBeLessThan(image?.y ?? 0)
  await expect(page.getByTestId('tournee-vie-privee')).toContainText('il se devine : ce sont les étapes les plus proches, la plus proche d’abord sauf dans le texte. Google Maps, lui, part de votre position s’il y a accès.')
  // Le détail est replié, avant les boutons ; ouvert, il dit les étapes approchées.
  const detail = page.getByTestId('tournee-detail')
  await expect(page.getByTestId('tournee-gpx-aide')).toBeHidden()
  await detail.locator('summary').click()
  await expect(page.getByTestId('tournee-gpx-aide')).toContainText('à un point approché')
  expect((await detail.boundingBox())?.y ?? Infinity).toBeLessThan((await page.getByTestId('tournee-gpx').boundingBox())?.y ?? 0)
  await detail.locator('summary').click()
  const requetes: string[] = []
  page.on('request', (r) => requetes.push(r.url()))
  const [fichier] = await Promise.all([page.waitForEvent('download'), page.getByTestId('tournee-gpx').click()])
  expect(fichier.suggestedFilename()).toBe('mousse-de-poche-tournee.gpx')
  const gpx = readFileSync(await fichier.path(), 'utf8')
  const noms = [...gpx.matchAll(/<wpt [^>]+>\s*<name>([^<]*)<\/name>/g)].map((m) => m[1].replace(/&amp;/g, '&'))
  expect(noms).toEqual(etapes)
  // Deux points, deux fois (point et route) : rien du départ.
  expect([...gpx.matchAll(/ lat="/g)]).toHaveLength(4)
  expect(gpx).not.toContain('<time>')
  await expect(page.getByTestId('tournee-gpx-etat')).toContainText('enregistrée dans vos téléchargements')
  // L'état se dit sous les boutons, sans les séparer.
  expect((await page.getByTestId('tournee-image').boundingBox())?.y).toBe((await page.getByTestId('tournee-gpx').boundingBox())?.y)
  expect(requetes.filter((u) => !u.startsWith('blob:'))).toEqual([])
})

test('la carte a sa légende, visible', async ({ page }) => {
  await page.goto('/')
  await versLaCarte(page)
  const legende = page.getByTestId('legende-carte')
  await expect(legende).toContainText('Acheter et consommer sur place')
  await expect(legende).toContainText('Point de départ')
})

// S308 : « Vérifiez avant de partir » (veille S27) est porté par la
// provenance, qui dit quoi faire selon la confiance.
test('la provenance dit quoi faire avant de partir, selon la confiance', async ({ page }) => {
  await page.goto('/')
  await page.locator('button.ligne').first().click()
  await ouvrirRepliFinal(page)
  await expect(page.getByTestId('fiche-provenance')).toBeVisible()
  await expect(page.getByTestId('fiche-confiance')).toHaveText(/^(La source décrit précisément ce qu’on peut faire sur place\.|La source cite la vente ou l’accueil, avec des réserves ou des manques\.|La source n’indique pas de vente sur place, avec des réserves ou des manques\.|Ce qu’on peut y faire est probable, pas établi par la source : .*avant d’y aller\.|Ce qu’on peut y faire reste à confirmer : la source ne suffit pas à l’établir\.)$/)
})

test('un lien partagé ouvre la fiche, même hors du rayon', async ({ page }) => {
  // Le rayon d'abord : le lien cherche partout, et la réglette disparaît alors (S671).
  await page.goto('/')
  await page.getByTestId('rayon').fill('5')
  await attendreGarde(page, { rayonKm: 5 })
  await page.goto('/?v=1#fiche=Tom%20%26%20Co')
  await expect(page.locator('button.ligne[data-nom="Tom & Co"]')).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByTestId('fiche')).toBeVisible()
})

test.describe('partager sans menu de partage : le lien est copié', () => {
  test('le lien copié est la page de la brasserie, et elle existe (S796)', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'share', { value: undefined })
    })
    await page.goto('/')
    await releverCopies(page)
    const nom = (await page.locator('button.ligne').first().getAttribute('data-nom')) ?? '?'
    await page.locator('button.ligne').first().click()
    await page.getByTestId('bouton-partager').click()
    await expect(page.getByTestId('partage-etat')).toHaveText('Lien copié.')
    const copie = await derniereCopie(page)
    expect(copie).toMatch(new RegExp(`^${ADRESSE_LOCALE}/brasseries/[a-z0-9-]+/$`))
    await page.goto(copie)
    await expect(page.locator('h1')).toHaveText(nom)
  })
})

test('un département qui n’a que des fiches OSM, puis OSM décoché : le choix tombe, visiblement (revue S27)', async ({
  page,
}) => {
  // Lu dans les données : un département choisi en dur reçoit un jour ses
  // fiches (02, entré avec S344) et le test ne prouve plus rien.
  const verifies = new Set(
    (JSON.parse(readFileSync('data/breweries.json', 'utf8')) as { d: string }[]).map((b) => b.d),
  )
  const osm = (
    JSON.parse(readFileSync('src/donnees-osm/brasseries-osm.json', 'utf8')) as { brasseries: unknown[][] }
  ).brasseries.map((b) => String(b[3]))
  const seulementOsm = osm.find((d) => !d.startsWith('97') && !verifies.has(d))
  expect(seulementOsm).toBeDefined()
  await page.goto('/')
  await ouvrirFiltres(page)
  await page.getByTestId('departement').selectOption(seulementOsm!)
  await page.getByTestId('avec-osm').uncheck()
  await expect(page.getByTestId('departement')).toHaveValue('')
  await expect(page.getByTestId('compte')).toContainText('à moins de 30 km')
})

test('S483 (#509) : le menu de partage refuse ; le lien se replie sur la copie, et une seconde copie se redit', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', {
      value: () => Promise.reject(new DOMException('refusé', 'NotAllowedError')),
      configurable: true,
    })
  })
  await page.goto('/')
  await releverCopies(page)
  await page.locator('button.ligne').first().click()
  const etat = page.getByTestId('partage-etat')
  await page.getByTestId('bouton-partager').click()
  await expect(etat).toHaveText('Lien copié.')
  expect(await derniereCopie(page)).toMatch(new RegExp(`^${ADRESSE_LOCALE}/brasseries/[a-z0-9-]+/$`))
  // Second geste : un nouveau nœud, que la région vivante redit (S317).
  await etat.evaluate((e) => {
    ;(window as unknown as { redit: number }).redit = 0
    new MutationObserver((m) => {
      ;(window as unknown as { redit: number }).redit += m.length
    }).observe(e, { childList: true })
  })
  await page.getByTestId('bouton-partager').click()
  await expect.poll(() => page.evaluate(() => (window as unknown as { redit: number }).redit)).toBeGreaterThan(0)
  await expect(etat).toHaveText('Lien copié.')
  // Troisième geste, menu refermé : l'ancien « Lien copié. » ne reste pas.
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'share', {
      value: () => Promise.reject(new DOMException('annulé', 'AbortError')),
      configurable: true,
    })
  })
  await page.getByTestId('bouton-partager').click()
  await expect(etat).toHaveText('')
})

test('S483 : le menu de partage refermé ; rien n’est dit, rien n’est copié', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', {
      value: () => Promise.reject(new DOMException('annulé', 'AbortError')),
      configurable: true,
    })
  })
  await page.goto('/')
  await releverCopies(page)
  await page.locator('button.ligne').first().click()
  await page.getByTestId('bouton-partager').click()
  await expect(page.getByTestId('bouton-partager')).toBeVisible()
  await expect(page.getByTestId('partage-etat')).toHaveText('')
  expect(await derniereCopie(page)).toBe('')
})

test('ni menu de partage ni presse-papiers : l’écran le dit (revue S27)', async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: undefined })
    Object.defineProperty(navigator, 'clipboard', { value: undefined })
  })
  await page.goto('/')
  await page.locator('button.ligne').first().click()
  await page.getByTestId('bouton-partager').click()
  await expect(page.getByTestId('partage-etat')).toHaveText('Copie impossible ici.')
  expect(erreurs).toEqual([])
})

test('après un lien partagé, un bouton rend la liste autour du départ (S31)', async ({ page }) => {
  await page.goto('/#fiche=Tom%20%26%20Co')
  await expect(page.getByTestId('lien-partage-aide')).toContainText('Fiche ouverte depuis un lien partagé.')
  await page.getByTestId('effacer-recherche').click()
  await expect(page.getByTestId('recherche')).toHaveValue('')
  await expect(page.getByTestId('lien-partage-aide')).toHaveCount(0)
  await expect(page.getByTestId('compte')).toContainText('à moins de 30 km')
  await expect(page.getByTestId('fiche')).toHaveCount(0)
  // Le focus ne tombe pas en haut de la page, et le lien quitte l'adresse :
  // recharger ne rouvre pas la fiche (revue adverse S31).
  await expect(page.getByTestId('compte')).toBeFocused()
  expect(await page.evaluate(() => window.location.hash)).toBe('')
  await page.reload()
  await expect(page.getByTestId('recherche')).toHaveValue('')
})

test('les nombres du menu des départements suivent les catégories cochées (S31)', async ({ page }) => {
  await page.goto('/')
  await ouvrirFiltres(page)
  const savoie = page.getByTestId('departement').locator('option[value="73"]')
  const nombre = async () => Number((await savoie.textContent())?.match(/\((\d+)\)/)?.[1])
  const avant = await nombre()
  for (const cat of [1, 4, 2, 3]) await page.getByTestId(`categorie-${String(cat)}`).uncheck()
  expect(await nombre()).toBeLessThan(avant)
  // Toujours dans le menu, même à 0 : le choix ne tombe pas au premier filtre.
  await page.getByTestId('departement').selectOption('73')
  await page.getByTestId('categorie-0').uncheck()
  await expect(savoie).toHaveText(/\(0\)$/)
  await expect(page.getByTestId('departement')).toHaveValue('73')
  // Toutes décochées, le compte dit cette cause-là, plus précise que « avec
  // ces filtres » (S303, A6).
  await expect(page.getByTestId('compte')).toContainText('Aucune catégorie n’est cochée')
})

test.describe('ma tournée en image (S34)', () => {
  const deuxFavoris = async (page: import('@playwright/test').Page) => {
    await page.goto('/')
    for (const rang of [0, 1]) {
      await page.locator('button.ligne').nth(rang).click()
      await page.getByTestId('bouton-favori').click()
      await page.locator('button.ligne').nth(rang).click()
    }
    await versLeCarnet(page)
  }

  test('sans menu de partage de fichiers, l’image se télécharge, sans requête réseau', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'canShare', { value: undefined })
      // S404 : les textes vraiment dessinés sur le canvas.
      const w = window as unknown as { dessines: string[] }
      w.dessines = []
      // eslint-disable-next-line @typescript-eslint/unbound-method -- rappelée avec son `this` par `call`
      const fillText = CanvasRenderingContext2D.prototype.fillText
      CanvasRenderingContext2D.prototype.fillText = function (texte: string, ...reste: [number, number, number?]) {
        w.dessines.push(texte)
        fillText.call(this, texte, ...reste)
      }
    })
    await deuxFavoris(page)
    const requetes: string[] = []
    page.on('request', (r) => {
      if (!r.url().startsWith('blob:') && !r.url().startsWith('data:')) requetes.push(r.url())
    })
    const telechargement = page.waitForEvent('download')
    await page.getByTestId('tournee-image').click()
    const fichier = await telechargement
    expect(fichier.suggestedFilename()).toBe('tournee.png')
    // Une image dessinée, pas un canvas vide (revue adverse S34) : une PNG
    // unie de 1080 × 1350 pèse quelques kilo-octets ; avec les textes, bien plus.
    const chemin = await fichier.path()
    const { statSync, readFileSync } = await import('node:fs')
    expect(readFileSync(chemin).subarray(1, 4).toString()).toBe('PNG')
    expect(statSync(chemin).size).toBeGreaterThan(20_000)
    await expect(page.getByTestId('tournee-image-etat')).toHaveText('Image enregistrée dans vos téléchargements.')
    // S649 : ce qui est dit de l'image vient sous les deux boutons, pas entre eux.
    await page.setViewportSize({ width: 390, height: 844 })
    await expect.poll(async () => (await page.getByTestId('tournee-image').boundingBox())?.y).toBe((await page.getByTestId('tournee-gpx').boundingBox())?.y)
    expect((await page.getByTestId('tournee-image-etat').boundingBox())?.y).toBeGreaterThan((await page.getByTestId('tournee-gpx').boundingBox())?.y ?? Infinity)
    const dessines = await page.evaluate(() => (window as unknown as { dessines: string[] }).dessines)
    expect(dessines.at(-1)).toBe('L’abus d’alcool est dangereux pour la santé, à consommer avec modération.')
    expect(requetes).toEqual([])
  })

  test('avec un menu de partage de fichiers, l’image y part', async ({ page }) => {
    await page.addInitScript(() => {
      ;(window as unknown as { partages: unknown[] }).partages = []
      Object.defineProperty(navigator, 'canShare', { value: () => true })
      Object.defineProperty(navigator, 'share', {
        value: (d: { files?: File[] }) => {
          ;(window as unknown as { partages: unknown[] }).partages.push(d.files?.map((f) => [f.name, f.type]))
          return Promise.resolve()
        },
      })
    })
    await deuxFavoris(page)
    await page.getByTestId('tournee-image').click()
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { partages: unknown[] }).partages))
      .toEqual([[['tournee.png', 'image/png']]])
  })
})

test('un partage refusé (geste expiré) se replie sur le téléchargement (revue adverse S34)', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: () => true })
    Object.defineProperty(navigator, 'share', {
      value: () => Promise.reject(new DOMException('geste expiré', 'NotAllowedError')),
    })
  })
  await page.goto('/')
  for (const rang of [0, 1]) {
    await page.locator('button.ligne').nth(rang).click()
    await page.getByTestId('bouton-favori').click()
    await page.locator('button.ligne').nth(rang).click()
  }
  await versLeCarnet(page)
  const telechargement = page.waitForEvent('download')
  await page.getByTestId('tournee-image').click()
  expect((await telechargement).suggestedFilename()).toBe('tournee.png')
  await expect(page.getByTestId('tournee-image-etat')).toHaveText('Image enregistrée dans vos téléchargements.')
})
