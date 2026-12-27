import { readFileSync } from 'node:fs'
import { expect, test } from './position'
import { ORDRE_CATEGORIES } from '../../src/core/categories'
import { rechercher } from '../../src/core/recherche'
import type { Brasserie } from '../../src/core/schema'
import { choisirCommune, sansTuiles, TUILE_OSM, versLaCarte } from './reseau'

const DONNEES = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as Brasserie[]
/** Une position d'essai à Anse : loin de Brignais, proche de brasseries réelles. */
const ANSE = { latitude: 45.9367, longitude: 4.7208 }

const premiere = (origine: { lat: number; lon: number }) =>
  rechercher(DONNEES, { origine, rayonKm: 30, texte: "", categories: [...ORDRE_CATEGORIES] }).at(0)?.brasserie.n

test.describe('« autour de moi » (Léa)', () => {
  test.use({ geolocation: ANSE, permissions: ['geolocation'], depart: 'aucun' })

  test.beforeEach(async ({ page }) => {
    await sansTuiles(page)
  })

  test('rien n’est demandé au chargement ; tout part du toucher du bouton', async ({ page }) => {
    await page.goto('/')
    // Rien de choisi : le bloc propose de commencer (demande de Cédric du 16/10).
    await expect(page.getByTestId('depart').locator('legend')).toHaveText('Par où commencer ?')
    await page.getByTestId('autour-de-moi').click()
    // La commune la plus proche, calculée dans le téléphone (S21).
    await expect(page.getByTestId('depart').locator('legend')).toHaveText(
      'Point de départ : votre position (près de Anse)',
    )
    const attendue = premiere({ lat: ANSE.latitude, lon: ANSE.longitude })
    expect(attendue).toBeDefined()
    await expect(page.getByTestId('liste').getByRole('listitem').first()).toContainText(
      attendue ?? "",
    )
    await expect(page.getByTestId('compte')).toContainText('de votre position')
  })

  /*
    Liste blanche plutôt que recherche des chiffres (revue code S8 : la regex
    sur « 45.93 » ne pouvait voir ni une tuile ni une fuite écrite autrement).
    Tout ce qui part est soit l'application, soit une tuile OSM z/x/y sans
    paramètre, au zoom 14 au plus — ce que dit le texte de confidentialité.
  */
  test('après « autour de moi », rien ne part hors l’application et les tuiles', async ({
    page,
  }) => {
    const urls: string[] = []
    page.on('request', (r) => urls.push(r.url()))
    await page.goto('/')
    await page.getByTestId('autour-de-moi').click()
    await expect(page.getByTestId('compte')).toContainText('de votre position')
    // La carte, chargée à l'approche (S20), demande ses tuiles autour de la
    // position : le test doit l'y voir faire.
    await versLaCarte(page)
    // Attente voulue : les tuiles demandées autour de la position partent dans
    // cette fenêtre ; une requête tierce y serait relevée.
    await page.waitForTimeout(1500)
    const tiers = urls.filter(
      (u) => !u.startsWith('http://localhost:4317/') && !u.startsWith('data:'),
    )
    const horsTuiles = tiers.filter((u) => !TUILE_OSM.test(u))
    expect(horsTuiles).toEqual([])
    const zooms = tiers.map((u) => Number(new URL(u).pathname.split('/')[1]))
    expect(zooms.length).toBeGreaterThan(0)
    expect(Math.max(...zooms)).toBeLessThanOrEqual(14)
  })

  test('l’écran dit ce qui reste dans l’appareil, et ce qui part', async ({ page }) => {
    await page.goto('/')
    const texte = page.getByTestId('confidentialite')
    await expect(texte).toContainText('ce site n’envoie vos coordonnées à personne')
    await expect(texte).toContainText('seul le choix « Autour de moi » est gardé, pas la position')
    // Une commune choisie fait aussi charger les images de sa zone (revue Léa S21).
    await expect(texte).toContainText('votre position ou la commune choisie')
    await expect(texte).toContainText('voit donc cette zone, à quelques kilomètres près')
    // Ce que l'appareil garde se lit avec la liste, une fois un départ choisi (S488).
    await page.getByTestId('partir-de-brignais').click()
    await expect(page.getByTestId('stockage-texte')).not.toContainText('jamais gardé')
    await page.getByTestId('autre-depart').click()
    // Replié, le texte s'annonce par une phrase visible avant le bouton (revue globale S22).
    await expect(page.locator('[data-testid="depart"] .confidentialite summary')).toHaveText(
      'Votre position reste dans cet appareil. Voir ce qui part sur le réseau',
    )
    await expect(texte).toContainText('Le point de départ fait demander à ce site, dès l’ouverture, la liste des communes de sa région')
    // Avec « Autour de moi », le fichier de toute la France : rien ne dit la zone (revue adverse S295).
    await expect(texte).toContainText('celle de toute la France, la même pour tous')
    await expect(texte).toContainText('Le serveur de cette page (GitHub Pages) voit aussi votre adresse IP')
    await expect(texte).toContainText('le service de localisation de son éditeur')
    // Lu avant le geste : le texte précède le bouton dans le document.
    const avant = await page.evaluate(() => {
      const t = document.querySelector('[data-testid="confidentialite"]')
      const b = document.querySelector('[data-testid="autour-de-moi"]')
      return t !== null && b !== null && (t.compareDocumentPosition(b) & 4) !== 0
    })
    expect(avant).toBe(true)
  })

  test('« Effacer ce départ » oublie la position', async ({ page }) => {
    await page.goto('/')
    await page.getByTestId('autour-de-moi').click()
    await expect(page.getByTestId('compte')).toContainText('de votre position')
    await page.getByTestId('autre-depart').click()
    await expect(page.getByTestId('depart').locator('legend')).toHaveText('Par où commencer ?')
    await expect(page.getByTestId('liste')).toHaveCount(0)
  })
})

test.describe('localisation refusée', () => {
  test.use({ permissions: [], depart: 'aucun' })

  test('le dit, et l’application reste utilisable depuis Brignais', async ({ page }) => {
    await sansTuiles(page)
    await page.goto('/')
    await page.getByTestId('autour-de-moi').click()
    await expect(page.getByTestId('localisation-erreur')).toContainText('Rien n’a changé')
    // Comment réautoriser, dit tout de suite (retour de Cédric du 16/10).
    await expect(page.getByTestId('localisation-erreur')).toContainText('réglages du navigateur')
    await expect(page.getByTestId('depart').locator('legend')).toHaveText('Par où commencer ?')
    // Un autre geste reste à portée (S488) : la liste vient.
    await page.getByTestId('partir-de-brignais').click()
    await expect(page.getByTestId('liste').getByRole('listitem').first()).toBeVisible()
    await expect(page.getByTestId('localisation-erreur')).toHaveCount(0)
  })
})

test('partir d’une commune, plus loin que Brignais', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await choisirCommune(page, 'tarare', 'Tarare (69)')
  await expect(page.getByTestId('depart').locator('legend')).toHaveText(
    'Point de départ : Tarare (69)',
  )
  await expect(page.getByTestId('liste').getByRole('listitem').first()).toContainText(
    'Ninkasi Fabriques',
  )
})

// S433 (parcours de la nouvelle venue du 26/12) : sans départ choisi, la
// recherche de commune ne part pas de Brignais. « Nantes » ne proposait que
// « Nantes-en-Ratier (38) », à moins de 100 km du départ par défaut.
test.describe('sans départ choisi (S488)', () => {
  test.use({ depart: 'aucun' })
  test('S433 : première visite, « Nantes » propose Nantes (44) d’abord, et Entrée la choisit', async ({ page }) => {
    await sansTuiles(page)
    await page.goto('/')
    // Le champ est ouvert d'office, sans bouton à toucher (S488).
    const champ = page.getByTestId('commune-depart')
    await champ.pressSequentially('Nantes', { delay: 30 })
    const options = page.getByTestId('depart-commune').getByRole('option')
    await expect(options.first()).toHaveText('Nantes (44)')
    await expect(options.first()).toHaveAttribute('aria-selected', 'true')
    await champ.press('Enter')
    await expect(page.getByTestId('depart').locator('legend')).toHaveText('Point de départ : Nantes (44)')
  })
})
