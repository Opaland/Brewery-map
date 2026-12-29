import { readFileSync } from 'node:fs'
import { ADRESSE_LOCALE } from '../../outils/port'
import { expect, test } from './position'
import { ORDRE_CATEGORIES } from '../../src/core/categories'
import { rechercher } from '../../src/core/recherche'
import type { Brasserie } from '../../src/core/schema'
import { choisirCommune, sansTuiles, TUILE_OSM, versLaCarte, toucherDepart, ouvrirDepart } from './reseau'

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
    await expect(page.getByTestId('depart').locator('.groupe-titre')).toHaveText('Par où commencer ?')
    await toucherDepart(page, 'autour-de-moi')
    // La commune la plus proche, calculée dans le téléphone (S21).
    await expect(page.getByTestId('depart').locator('.groupe-titre')).toHaveText(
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
    await toucherDepart(page, 'autour-de-moi')
    await expect(page.getByTestId('compte')).toContainText('de votre position')
    // La carte, chargée à l'approche (S20), demande ses tuiles autour de la
    // position : le test doit l'y voir faire.
    await versLaCarte(page)
    // Attente voulue : les tuiles demandées autour de la position partent dans
    // cette fenêtre ; une requête tierce y serait relevée.
    await page.waitForTimeout(1500)
    const tiers = urls.filter(
      (u) => !u.startsWith(`${ADRESSE_LOCALE}/`) && !u.startsWith('data:'),
    )
    const horsTuiles = tiers.filter((u) => !TUILE_OSM.test(u))
    expect(horsTuiles).toEqual([])
    const zooms = tiers.map((u) => Number(new URL(u).pathname.split('/')[1]))
    expect(zooms.length).toBeGreaterThan(0)
    expect(Math.max(...zooms)).toBeLessThanOrEqual(14)
  })

  test('l’écran dit ce qui reste dans l’appareil, et ce qui part', async ({ page }) => {
    await page.goto('/')
    // Lue avant le geste : la phrase précède le bouton dans le document.
    await expect(page.getByTestId('depart-vie-privee')).toHaveText('Votre position reste dans cet appareil. Voir ce qui part sur le réseau')
    const avant = await page.evaluate(() => {
      const t = document.querySelector('[data-testid="depart-vie-privee"]')
      const b = document.querySelector('[data-testid="autour-de-moi"]')
      return t !== null && b !== null && (t.compareDocumentPosition(b) & 4) !== 0
    })
    // Le détail est dans l'aide (S640).
    await ouvrirDepart(page)
    await page.getByTestId('voir-vie-privee').click()
    const texte = page.getByTestId('confidentialite')
    await expect(texte).toBeVisible()
    await expect(texte).toContainText('ce site n’envoie vos coordonnées à personne')
    await expect(texte).toContainText('seul ce choix est gardé, jamais la position')
    // Une commune choisie fait aussi charger les images de sa zone (revue Léa S21).
    await expect(texte).toContainText('votre position ou la commune choisie')
    await expect(texte).toContainText('voit donc cette zone, à quelques kilomètres près')
    await expect(texte).toContainText('Le point de départ fait demander à ce site, dès l’ouverture, la liste des communes de sa région')
    // Avec « Autour de moi », le fichier de toute la France : rien ne dit la zone (revue adverse S295).
    await expect(texte).toContainText('celle de toute la France, la même pour tous')
    await expect(texte).toContainText('Le serveur de cette page (GitHub Pages) voit aussi votre adresse IP')
    await expect(texte).toContainText('le service de localisation de son éditeur')
    await expect(texte).toContainText('vos visites (le nom et le jour, rien d’autre)')
    expect(avant).toBe(true)
  })

  test('« Effacer ce départ » oublie la position', async ({ page }) => {
    await page.goto('/')
    await toucherDepart(page, 'autour-de-moi')
    await expect(page.getByTestId('compte')).toContainText('de votre position')
    await toucherDepart(page, 'autre-depart')
    await expect(page.getByTestId('depart').locator('.groupe-titre')).toHaveText('Par où commencer ?')
    await expect(page.getByTestId('liste')).toHaveCount(0)
  })
})

test.describe('localisation refusée', () => {
  test.use({ permissions: [], depart: 'aucun' })

  test('le dit, et l’application reste utilisable depuis Brignais', async ({ page }) => {
    await sansTuiles(page)
    await page.goto('/')
    await toucherDepart(page, 'autour-de-moi')
    await expect(page.getByTestId('localisation-erreur')).toContainText('Rien n’a changé')
    // Comment réautoriser, dit tout de suite (retour de Cédric du 16/10).
    await expect(page.getByTestId('localisation-erreur')).toContainText('réglages du navigateur')
    await expect(page.getByTestId('depart').locator('.groupe-titre')).toHaveText('Par où commencer ?')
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
  await expect(page.getByTestId('depart').locator('.groupe-titre')).toHaveText(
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
  test('S433 : première visite, « Nantes » propose Nantes (44) d’abord, et se choisit au clavier', async ({ page }) => {
    await sansTuiles(page)
    await page.goto('/')
    // Le champ est ouvert d'office, sans bouton à toucher (S488).
    const champ = page.getByTestId('recherche')
    await champ.pressSequentially('Nantes', { delay: 30 })
    const options = page.getByRole('option')
    await expect(options.first()).toHaveText('Nantes (44)')
    // S765 : sans départ, tant que la liste montre des brasseries, rien n'est
    // présélectionné ; Entrée propose sans partir (S727). La flèche choisit.
    await expect(champ).not.toHaveAttribute('aria-activedescendant')
    await champ.press('ArrowDown')
    await champ.press('Enter')
    await expect(page.getByTestId('depart').locator('.groupe-titre')).toHaveText('Point de départ : Nantes (44)')
  })
})
