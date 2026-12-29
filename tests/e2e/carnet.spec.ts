import { attendreGarde } from './garde'
import { expect, test } from './position'
import { choisirCommune, communeSeulementOsm, derniereCopie, ouvrirFiltres, ouvrirGardes, ouvrirRepliFinal, releverCopies, sansTuiles, versLaListe, versLeCarnet } from './reseau'

/** S35 — mon carnet : les brasseries visitées, sur l'appareil. */
test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
  await page.clock.setFixedTime(new Date('2026-10-17T15:00:00'))
  await page.goto('/')
})

test('« J’y suis allé·e » note la visite du jour ; la ligne le dit ; un second toucher la retire', async ({ page }) => {
  const ligne = page.locator('button.ligne').first()
  const nom = (await ligne.getAttribute('data-nom')) ?? ''
  await ligne.click()
  const bouton = page.getByTestId('bouton-visite')
  // Le nom de la brasserie suit, pour un lecteur d'écran seulement (S295).
  await expect(bouton).toHaveText(/^J’y suis allé·e /)
  await bouton.click()
  await expect(bouton).toHaveText(/^Visitée le 17 octobre 2026 — retirer cette visite /)
  // Lu par le lecteur d'écran, pas seulement une coche.
  await expect(page.locator(`button.ligne[data-nom="${nom}"]`)).toHaveAccessibleName(
    /\(visitée le 17 octobre 2026\)/,
  )
  await bouton.click()
  await expect(page.getByTestId('marque-visite')).toHaveCount(0)
})

test('le carnet se retrouve au retour', async ({ page }) => {
  const ligne = page.locator('button.ligne').first()
  const nom = (await ligne.getAttribute('data-nom')) ?? ''
  await ligne.click()
  await page.getByTestId('bouton-visite').click()
  await expect(page.getByTestId('marque-visite')).toHaveCount(1)
  // L'écriture IndexedDB est asynchrone : recharger avant elle perdait la
  // visite, et la boucle de rechargements ne la retrouvait jamais (5 échecs
  // sur 15 sous Windows, mesuré le 20/10). On attend qu'elle soit gardée.
  await attendreGarde(page, { visites: [{ nom, date: '2026-10-17' }] })
  await page.reload()
  await expect(page.getByTestId('marque-visite')).toHaveCount(1)
})

test('« pas encore visitées » écarte les visitées ; le compte et le résumé le disent', async ({ page }) => {
  const ligne = page.locator('button.ligne').first()
  const nom = (await ligne.getAttribute('data-nom')) ?? ''
  const avant = await page.locator('button.ligne').count()
  await ligne.click()
  await page.getByTestId('bouton-visite').click()
  await ouvrirFiltres(page)
  await page.getByTestId('pas-visitees').check()
  await expect(page.locator('button.ligne')).toHaveCount(avant - 1)
  await expect(page.locator(`button.ligne[data-nom="${nom}"]`)).toHaveCount(0)
  await expect(page.getByTestId('compte')).toContainText('(pas encore visitées)')
  await expect(page.getByTestId('plus-de-filtres-resume')).toContainText('1 filtre actif')
})

test('« seulement visitées ou avec ma note » montre les visitées et les notées, et rien d’autre (S350, A26)', async ({ page }) => {
  const lignes = page.locator('button.ligne')
  // Les fiches arrivent en deux temps (S294) : un compte lu tout de suite
  // était trop petit sur un runner lent (main rouge du 22/10, S355). On
  // attend la liste, et on ne fige jamais son nombre.
  await expect.poll(() => lignes.count()).toBeGreaterThan(3)
  await ouvrirFiltres(page)
  const caseCarnet = page.getByTestId('carnet-seulement')
  // Carnet vide : le compte dit pourquoi la liste l'est, et comment le remplir.
  await caseCarnet.check()
  await expect(lignes).toHaveCount(0)
  await expect(page.getByTestId('compte')).toContainText('Aucune visite ni note pour l’instant')
  await caseCarnet.uncheck()
  await expect.poll(() => lignes.count()).toBeGreaterThan(3)
  const visitee = (await lignes.nth(0).getAttribute('data-nom')) ?? ''
  const notee = (await lignes.nth(2).getAttribute('data-nom')) ?? ''
  await lignes.nth(0).click()
  await page.getByTestId('bouton-visite').click()
  await page.locator(`button.ligne[data-nom="${notee}"]`).click()
  await page.getByTestId('ma-note').fill('À revoir')
  await expect(caseCarnet).toHaveAccessibleName(/\(2\)$/)
  await caseCarnet.check()
  // Le carnet lève la distance : la réglette ne dit plus « 30 km » (S671).
  await expect(page.getByTestId('sans-rayon')).toHaveText('Toutes distances pour vos visites et vos notes.')
  await expect(page.getByTestId('rayon')).toHaveCount(0)
  await expect(lignes).toHaveCount(2)
  await expect(page.locator(`button.ligne[data-nom="${visitee}"]`)).toHaveCount(1)
  await expect(page.locator(`button.ligne[data-nom="${notee}"]`)).toHaveCount(1)
  await expect(page.getByTestId('compte')).toContainText('(visitées ou avec ma note)')
  await expect(page.getByTestId('plus-de-filtres-resume')).toContainText('1 filtre actif')
  // Avec « pas encore visitées » : la notée seule.
  await page.getByTestId('pas-visitees').check()
  await expect(lignes).toHaveCount(1)
  await expect(page.locator(`button.ligne[data-nom="${notee}"]`)).toHaveCount(1)
  await page.getByTestId('pas-visitees').uncheck()
  // Effacer sa note pour la réécrire : la fiche ouverte reste, le champ
  // garde le focus (revue adverse S350).
  const ligneNotee = page.locator(`button.ligne[data-nom="${notee}"]`)
  if ((await ligneNotee.getAttribute('aria-expanded')) !== 'true') await ligneNotee.click()
  const note = page.getByTestId('ma-note')
  await note.fill('')
  await expect(page.locator(`button.ligne[data-nom="${notee}"]`)).toHaveCount(1)
  await expect(note).toBeFocused()
  await note.fill('À revoir, vraiment')
  await expect(caseCarnet).toHaveAccessibleName(/\(2\)$/)
  await caseCarnet.uncheck()
  await expect.poll(() => lignes.count()).toBeGreaterThan(3)
})

test('« tout effacer » efface aussi le carnet', async ({ page }) => {
  await page.locator('button.ligne').first().click()
  await page.getByTestId('bouton-visite').click()
  await ouvrirGardes(page)
  await expect(page.getByTestId('stockage-texte')).toContainText('l’application ne les envoie à personne')
  // Une tuile gardée, comme le service worker l'aurait fait (S295, Léa).
  await page.evaluate(async () => {
    const cache = await caches.open('mousse-tuiles-v1')
    await cache.put('https://tile.openstreetmap.org/14/1/1.png', new Response('tuile'))
    // Et ce qu'il garde de l'application (S787, #609) : la région s'y lisait.
    for (const version of ['mousse-app-avant', 'mousse-app-enservice']) {
      const app = await caches.open(version)
      for (const u of ['index.html', 'communes-france.json', 'communes/departements.json', 'assets/index-iA5VBH71.js', 'communes/22.json', 'communes/2A.json', 'communes/971.json', 'departements/22/', 'brasseries/22-x/', '?dep=22'])
        await app.put(new URL(u, location.href).href, new Response(u))
    }
  })
  await expect(page.getByTestId('stockage-texte')).toContainText('« Effacer » les retire, avec le fond de carte déjà vu')
  await page.getByTestId('tout-effacer').click()
  await page.getByTestId('confirmer-effacer').click()
  // Le départ est effacé aussi (S488) : on repart de Brignais pour regarder la liste.
  await page.getByTestId('partir-de-brignais').click()
  await expect(page.locator('button.ligne').first()).toBeVisible()
  await expect(page.getByTestId('marque-visite')).toHaveCount(0)
  await ouvrirFiltres(page)
  await expect(page.getByTestId('pas-visitees')).toHaveAccessibleName(/\(0 visitée\)/)
  await expect.poll(() => page.evaluate(() => caches.has('mousse-tuiles-v1'))).toBe(false)
  // Le précache reste entier : l'application s'ouvre encore hors ligne.
  const precache = ['/index.html', '/communes-france.json', '/communes/departements.json', '/assets/index-iA5VBH71.js']
  for (const version of ['mousse-app-avant', 'mousse-app-enservice']) {
    await expect
      .poll(() => page.evaluate(async (nom) => (await (await caches.open(nom)).keys()).map((q) => new URL(q.url).pathname + new URL(q.url).search), version))
      .toEqual(precache)
  }
})

test('deux onglets : une visite notée dans chacun, les deux restent (revue adverse S35)', async ({ context, page }) => {
  const autre = await context.newPage()
  await autre.goto('/')
  const noter = async (p: typeof page, rang: number) => {
    const ligne = p.locator('button.ligne').nth(rang)
    await ligne.click()
    await p.getByTestId('bouton-visite').click()
    await expect(p.getByTestId('bouton-visite')).toContainText('Visitée le')
    return (await ligne.getAttribute('data-nom')) ?? ''
  }
  const premiere = await noter(page, 0)
  // L'autre onglet, ouvert avant, change un réglage : il réécrit tout.
  await autre.getByTestId('rayon').fill('35')
  const seconde = await noter(autre, 1)
  const relu = await context.newPage()
  await relu.goto('/')
  for (const nom of [premiere, seconde]) {
    await expect(relu.locator(`button.ligne[data-nom="${nom}"]`).getByTestId('marque-visite')).toHaveCount(1)
  }
})

test('la date d’une visite ne part ni dans le signalement ni dans le partage (CA6)', async ({ page }) => {
  await releverCopies(page)
  await page.locator('button.ligne').first().click()
  await page.getByTestId('bouton-visite').click()
  await ouvrirRepliFinal(page)
  const signaler = await page.getByRole('link', { name: 'Signaler une erreur sur cette fiche' }).getAttribute('href')
  expect(decodeURIComponent(signaler ?? '')).not.toMatch(/2026-10-17|17 octobre|visit|carnet/i)
  // Sans menu de partage, le lien est copié : on lit ce qui part vraiment.
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })
  })
  await page.getByTestId('bouton-partager').click()
  await expect(page.getByTestId('partage-etat')).toHaveText('Lien copié.')
  const copie = await derniereCopie(page)
  // La page de la brasserie (S796), et rien derrière.
  expect(new URL(copie).pathname).toMatch(/^\/brasseries\/[a-z0-9-]+\/$/)
  expect(new URL(copie).search + new URL(copie).hash).toBe('')
  expect(decodeURIComponent(copie)).not.toMatch(/2026-10-17|17 octobre|visit|carnet/i)
})

test('tout visité : le compte dit que c’est le filtre « pas encore visitées » (revue adverse S35)', async ({ page }) => {
  await page.getByTestId('recherche').fill('caribrew')
  await page.locator('button.ligne').first().click()
  await page.getByTestId('bouton-visite').click()
  await ouvrirFiltres(page)
  await page.getByTestId('pas-visitees').check()
  await expect(page.getByTestId('compte')).toContainText('Vous avez déjà visité toutes celles qui correspondent.')
})

// S315 : le carnet n'est accusé que s'il vide la liste.
test('carnet vide et liste vide : le compte n’accuse pas le carnet (S315)', async ({ page }) => {
  await ouvrirFiltres(page)
  await page.getByTestId('pas-visitees').check()
  await page.getByTestId('recherche').fill('zzqxw')
  await expect(page.locator('button.ligne')).toHaveCount(0)
  await expect(page.getByTestId('compte')).toHaveText('Aucune brasserie ne correspond.')
})

test('tout le rayon visité : le carnet est la cause, et la plus proche est dite « pas encore visitée » (S315)', async ({ page }) => {
  await page.getByTestId('rayon').fill('5')
  await ouvrirFiltres(page)
  await page.getByTestId('pas-visitees').check()
  // Chaque visite sort la ligne de la liste ; on boucle sur l'état voulu (§6ter).
  const lignes = page.locator('button.ligne')
  for (let i = 0; i < 20 && (await lignes.count()) > 0; i++) {
    const avant = await lignes.count()
    await lignes.first().click()
    await page.getByTestId('bouton-visite').click()
    await expect(lignes).toHaveCount(avant - 1)
  }
  await expect(lignes).toHaveCount(0)
  await expect(page.getByTestId('compte')).toContainText('Vous avez déjà visité toutes celles qui correspondent.')
  await expect(page.getByTestId('plus-proche')).toContainText('La plus proche pas encore visitée : ')
})

test.describe('mes notes (S36)', () => {
  test('une note s’écrit dans la fiche, se garde et se relit au retour', async ({ page }) => {
    const ligne = page.locator('button.ligne').first()
    const nom = (await ligne.getAttribute('data-nom')) ?? ''
    await ligne.click()
    const note = page.getByTestId('ma-note')
    await expect(note).toHaveAccessibleName('Ma note (sur cet appareil seulement)')
    await note.fill('La blanche était excellente')
    // La ligne dit qu'il y a une note, sans ouvrir la fiche (revue adverse S36).
    await expect(page.locator(`button.ligne[data-nom="${nom}"]`)).toHaveAccessibleName(/\(avec ma note\)/)
    await expect
      .poll(async () => {
        await page.reload()
        await page.locator(`button.ligne[data-nom="${nom}"]`).click()
        return page.getByTestId('ma-note').inputValue()
      })
      .toBe('La blanche était excellente')
  })

  test('une note ne part pas : ni dans le signalement, ni dans le lien copié', async ({ page }) => {
    await releverCopies(page)
    await page.locator('button.ligne').first().click()
    await page.getByTestId('ma-note').fill('secret-de-bernard')
    await ouvrirRepliFinal(page)
    const signaler = await page.getByRole('link', { name: 'Signaler une erreur sur cette fiche' }).getAttribute('href')
    expect(decodeURIComponent(signaler ?? '')).not.toContain('secret-de-bernard')
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })
    })
    await page.getByTestId('bouton-partager').click()
    await expect(page.getByTestId('partage-etat')).toHaveText('Lien copié.')
    expect(decodeURIComponent(await derniereCopie(page))).not.toContain(
      'secret-de-bernard',
    )
  })

  test('« tout effacer » efface les notes', async ({ page }) => {
    const ligne = page.locator('button.ligne').first()
    await ligne.click()
    await page.getByTestId('ma-note').fill('à effacer')
    await ouvrirGardes(page)
    await expect(page.getByTestId('stockage-texte')).toContainText('vos notes')
    await page.getByTestId('tout-effacer').click()
    await page.getByTestId('confirmer-effacer').click()
    // Le départ est effacé aussi (S488) : on repart de Brignais et on rouvre la fiche.
    await page.getByTestId('partir-de-brignais').click()
    await ligne.click()
    await expect(page.getByTestId('ma-note')).toHaveValue('')
  })

  test('une note n’excède pas 500 caractères', async ({ page }) => {
    await page.locator('button.ligne').first().click()
    await page.getByTestId('ma-note').fill('x'.repeat(600))
    expect((await page.getByTestId('ma-note').inputValue()).length).toBe(500)
  })
})

test.describe('sauvegarder et transférer (S37)', () => {
  test('enregistrer puis ouvrir sur un autre appareil : tout revient, sans requête réseau', async ({ page, browser }) => {
    const ligne = page.locator('button.ligne').first()
    const nom = (await ligne.getAttribute('data-nom')) ?? ''
    await ligne.click()
    await page.getByTestId('bouton-favori').click()
    await page.getByTestId('bouton-visite').click()
    await page.getByTestId('ma-note').fill('à reprendre')
    await ouvrirGardes(page)
    const requetes: string[] = []
    const noter = (r: { url: () => string }) => {
      if (!/^(blob|data):/.test(r.url())) requetes.push(r.url())
    }
    page.on('request', noter)
    const telechargement = page.waitForEvent('download')
    await page.getByTestId('enregistrer-sauvegarde').click()
    const fichier = await telechargement
    expect(fichier.suggestedFilename()).toMatch(/^mousse-de-poche-sauvegarde-\d{4}-\d{2}-\d{2}\.json$/)
    const chemin = await fichier.path()
    const { readFileSync } = await import('node:fs')
    const contenu = readFileSync(chemin, 'utf8')
    // Jamais la position (CLAUDE.md §0).
    expect(contenu).not.toMatch(/"lat"|"lon"|latitude|position/)
    expect(requetes).toEqual([])

    // Un autre appareil : un contexte neuf, sans rien de gardé.
    const autre = await browser.newContext()
    const p2 = await autre.newPage()
    await p2.route(/tile\.openstreetmap/, (r) => r.abort())
    await p2.goto('/')
    // Une première visite : la sauvegarde s'ouvre une fois un départ choisi (S488).
    await p2.getByTestId('partir-de-brignais').click()
    await ouvrirGardes(p2)
    // L'ouverture non plus ne demande rien au réseau (revue adverse S37).
    p2.on('request', noter)
    await p2.getByTestId('fichier-sauvegarde').setInputFiles(chemin)
    await expect(p2.getByTestId('sauvegarde-etat')).toContainText('1 favori(s), 1 visite(s) et 1 note(s) en plus')
    await versLaListe(p2)
    const ligne2 = p2.locator(`button.ligne[data-nom="${nom}"]`)
    await expect(ligne2.getByTestId('marque-favori')).toHaveCount(1)
    await expect(ligne2.getByTestId('marque-visite')).toHaveCount(1)
    expect(requetes).toEqual([])
    await ligne2.click()
    await expect(p2.getByTestId('ma-note')).toHaveValue('à reprendre')
    await autre.close()
  })

  test('un fichier qui n’est pas une sauvegarde est refusé, avec la raison, sans rien changer', async ({ page }) => {
    await ouvrirGardes(page)
    await page.getByTestId('fichier-sauvegarde').setInputFiles({
      name: 'autre.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"application":"autre"}'),
    })
    await expect(page.getByTestId('sauvegarde-etat')).toHaveText('Ce fichier ne vient pas de Mousse de Poche.')
  })
})

// S357 (#208) : un carnet que seule la couche OSM décochée cache n'est pas vide.
test('carnet caché par la couche OSM : le compte ne le dit pas vide (S357)', async ({ page }) => {
  // Une commune où seules les brasseries de la couche OSM sont proches,
  // calculée sur les données (Perpignan a reçu des fiches le 24/11).
  const { texte, libelle } = communeSeulementOsm()
  await choisirCommune(page, texte, libelle)
  const ligne = page.locator('button.ligne').first()
  await expect(ligne.getByTestId('badge-osm')).toBeVisible()
  await ligne.click()
  await page.getByTestId('bouton-visite').click()
  await expect(page.getByTestId('marque-visite')).toHaveCount(1)
  await ouvrirFiltres(page)
  await page.getByTestId('avec-osm').uncheck()
  await page.getByTestId('carnet-seulement').check()
  const compte = page.getByTestId('compte')
  await expect(compte).toContainText(/sont cachées : elles viennent d’OpenStreetMap, et la case « Inclure les \d+ brasseries repérées sur OpenStreetMap \(non vérifiées\) » est décochée/)
  await expect(compte).not.toContainText('Aucune visite ni note pour l’instant')
})

// S385 (reste de S357, Bernard) : un carnet que la couche OSM décochée cache
// en partie dit combien elle en cache.
test('carnet en partie caché par la couche OSM : le compte dit combien (S385)', async ({ page }) => {
  const { texte, libelle } = communeSeulementOsm()
  await choisirCommune(page, texte, libelle)
  const osm = page.locator('button.ligne').first()
  await expect(osm.getByTestId('badge-osm')).toBeVisible()
  await osm.click()
  await page.getByTestId('bouton-visite').click()
  await expect(page.getByTestId('marque-visite')).toHaveCount(1)
  // Une fiche vérifiée dans le carnet aussi.
  await page.getByTestId('recherche').fill('caribrew')
  const verifiee = page.locator('button.ligne', { hasText: 'Caribrew' }).first()
  await verifiee.click()
  await page.getByTestId('bouton-visite').click()
  await page.getByTestId('recherche').fill('')
  await ouvrirFiltres(page)
  await page.getByTestId('carnet-seulement').check()
  const compte = page.getByTestId('compte')
  await expect(compte).toContainText(/\(visitées ou avec ma note\)$/)
  await page.getByTestId('avec-osm').uncheck()
  await expect(compte).toContainText(/\(visitées ou avec ma note, plus 1 cachée : cochez OpenStreetMap dans « Plus de filtres »\)$/)
  // Un nom tapé qui écarte la brasserie OSM : la case n'en cache rien de plus (revue adverse S385).
  await page.getByTestId('recherche').fill('caribrew')
  await expect(compte).toContainText(/\(visitées ou avec ma note\)$/)
  await page.getByTestId('recherche').fill('')
  await expect(compte).toContainText(/plus 1 cachée/)
  await page.getByTestId('avec-osm').check()
  await expect(compte).toContainText(/\(visitées ou avec ma note\)$/)
})

test('S561 (CA3) : un favori sans visite ne fait pas dire « votre carnet est vide »', async ({ page }) => {
  await page.locator('button.ligne').first().click()
  await page.getByTestId('bouton-favori').click()
  // L'écran « Mon carnet » en montre une…
  await versLeCarnet(page)
  await expect(page.getByTestId('carnet-entree')).toHaveCount(1)
  // … et la case, qui ne compte que visites et notes, ne le contredit pas.
  await versLaListe(page)
  await ouvrirFiltres(page)
  await expect(page.getByText('Seulement les brasseries visitées ou avec ma note (0)')).toBeVisible()
  await page.getByTestId('carnet-seulement').check()
  await expect(page.getByTestId('compte')).toContainText('Aucune visite ni note pour l’instant')
  await expect(page.getByTestId('compte')).not.toContainText('carnet')
})

test('« Quand ? » sur samedi : le carnet dit samedi, comme la liste (S721, #531)', async ({ page }) => {
  const ligne = page.locator('button.ligne').filter({ hasText: /Ouvert|Fermé/ }).first()
  const nom = (await ligne.getAttribute('data-nom')) ?? ''
  await ligne.click()
  await page.getByTestId('bouton-favori').click()
  await ouvrirFiltres(page)
  await page.getByTestId('moment-sam').check()
  await versLeCarnet(page)
  const entree = page.getByTestId('carnet-entree').filter({ hasText: nom })
  await expect(entree.getByTestId('carnet-etat')).toContainText(/Samedi|Horaires à lire/)
})
