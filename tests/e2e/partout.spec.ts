import { readFileSync } from 'node:fs'
import { DONNEES, NOUVEAUTES } from '../../src/core/nouveautes'
import { attendreGarde } from './garde'
import { expect, test } from './position'
import { choisirCommune, communeSeulementOsm, ouvrirDepart, ouvrirFiltres, ouvrirRepliFinal, sansTuiles, versLaCarte, toucherDepart } from './reseau'

/**
 * S21 — retours de Cédric du 16/10 : « Je veux pouvoir chercher partout »,
 * plus de liste déroulante, chercher d'abord à 100 km, l'installation.
 */
test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
})

test.describe('chercher une commune de départ, partout en France', () => {
  test('près du départ : réponse sans charger toute la France', async ({ page }) => {
    const demandes: string[] = []
    page.on('request', (r) => demandes.push(new URL(r.url()).pathname))
    await page.goto('/')
    // Un départ choisi d'abord : sans lui, la recherche part de toute la
    // France (S433). Le fichier de toute la France se compte à partir de ce
    // choix ; celui du Rhône peut être demandé dès le choix de Lyon.
    await choisirCommune(page, 'lyon', 'Lyon (69)')
    const depuisLeChoix = demandes.length
    // Lettre par lettre, comme une personne : chaque préfixe compte (revue
    // adverse S26, le remplissage d'un coup ne voyait pas les préfixes).
    await ouvrirDepart(page)
    await page.getByTestId('commune-depart').pressSequentially('brign', { delay: 40 })
    await expect(page.getByRole('option').first()).toHaveText('Brignais (69)')
    await expect(page.getByTestId('commune-statut')).toContainText('à moins de 100 km')
    expect(demandes.slice(depuisLeChoix).some((p) => p.endsWith('/communes-france.json'))).toBe(false)
    expect(demandes.some((p) => p.endsWith('/communes/69.json'))).toBe(true)
  })

  test('toute la France : loin de toute fiche, des brasseries, à confirmer (S25)', async ({ page }) => {
    // Le cas de Cédric du 16/10 : « Aucune brasserie à moins de 30 km de
    // Porcelette ». Depuis S25, la couche OpenStreetMap répond. La commune
    // est calculée sur les données (`communeSeulementOsm`) : Porcelette puis
    // Perpignan ont reçu des fiches, et le test rougissait à chaque fois.
    const { texte, libelle } = communeSeulementOsm()
    await page.goto('/')
    await choisirCommune(page, texte, libelle)
    await expect(page.getByTestId('compte')).toContainText(`brasseries à moins de 30 km de ${libelle}`)
    await page.locator('button.ligne').first().click()
    const fiche = page.getByTestId('fiche')
    await ouvrirRepliFinal(page)
    await expect(fiche.getByTestId('fiche-source').getByRole('link')).toHaveText('openstreetmap.org (nouvel onglet)')
    await expect(page.locator('button.ligne').first()).toContainText('Repérée sur OpenStreetMap')
    // Distincte sans ouvrir la fiche ; la fiche dit où corriger, et où mène « Y aller ».
    await expect(page.locator('button.ligne').first().getByTestId('badge-osm')).toHaveText('· OpenStreetMap')
    await expect(fiche.getByTestId('corriger-osm')).toContainText('corriger à la source')
    await expect(fiche.getByTestId('fiche-precision')).toHaveText('L’itinéraire mène au point placé sur OpenStreetMap, non vérifié sur place.')
    await expect(fiche.getByTestId('fiche-note-osm')).toContainText('rien d’autre n’est vérifié')
  })

  test('décocher la couche OpenStreetMap la retire, et le choix est gardé (revue persona S25)', async ({
    page,
  }) => {
    const { texte, libelle } = communeSeulementOsm()
    await page.goto('/')
    await choisirCommune(page, texte, libelle)
    await expect(page.getByTestId('badge-osm').first()).toBeVisible()
    await ouvrirFiltres(page)
    await page.getByTestId('avec-osm').uncheck()
    await expect(page.getByTestId('badge-osm')).toHaveCount(0)
    await expect(page.getByTestId('compte')).toHaveText(`Aucune brasserie à moins de 30 km de ${libelle}.`)
    await attendreGarde(page, { avecOsm: false })
    await page.reload()
    await expect(page.getByTestId('avec-osm')).not.toBeChecked()
  })

  test('rien dans le rayon (Montluçon, 10 km) : la plus proche, et d’où viennent les fiches', async ({ page }) => {
    await page.goto('/')
    await choisirCommune(page, 'montluçon', 'Montluçon (03)')
    await page.getByTestId('rayon').fill('10')
    await expect(page.getByTestId('compte')).toHaveText('Aucune brasserie à moins de 10 km de Montluçon (03).')
    const ailleurs = page.getByTestId('plus-proche')
    await expect(ailleurs).toContainText('La plus proche :')
    // La liste vient des données : écrite en dur, elle mentait à chaque lot accepté (§4ter, 21/10).
    const departements = [
      ...new Set((JSON.parse(readFileSync('data/breweries.json', 'utf8')) as { d: string }[]).map((b) => b.d)),
    ].sort()
    await expect(ailleurs).toContainText(`Les fiches vérifiées couvrent ${String(departements.length)} départements ; ailleurs,`)
    await expect(ailleurs).toContainText('brasseries repérées sur OpenStreetMap, à confirmer.')
    // S394 (#337) : plus de mur de codes (« 01, 03, 04… »), mais un geste.
    await expect(ailleurs).not.toContainText(/\b\d[\dAB], \d[\dAB], \d[\dAB]\b/)
    const elargir = page.getByTestId('elargir')
    // S737 (CA2) : peint sur un téléphone bas, sans défiler. `toBeVisible`
    // acceptait un bouton passé sous la barre du compte.
    for (const [width, height] of [[390, 640], [360, 640]] as const) {
      await page.setViewportSize({ width, height })
      await expect
        .poll(() =>
          elargir.evaluate((e) => {
            window.scrollTo(0, 0)
            const r = e.getBoundingClientRect()
            return [r.top + 2, r.bottom - 2].every((y) => document.elementFromPoint(r.left + r.width / 2, y) === e)
          }),
        )
        .toBe(true)
    }
    await expect(elargir).toHaveText(/^Élargir à \d+ km$/)
    const km = (await elargir.textContent())?.match(/\d+/)?.[0] ?? ''
    await elargir.click()
    await expect(page.locator('button.ligne').first()).toBeVisible()
    await expect(page.getByTestId('rayon')).toHaveValue(km)
    await expect(page.getByTestId('compte')).toBeFocused()
  })

  test('« Chercher dans toute la France » élargit sur demande', async ({ page }) => {
    await page.goto('/')
    // Le bouton n'existe qu'avec un départ choisi (S433).
    await choisirCommune(page, 'lyon', 'Lyon (69)')
    await ouvrirDepart(page)
    await page.getByTestId('commune-depart').fill('saint-etienne')
    await expect(page.getByRole('option').first()).toBeVisible()
    await page.getByTestId('chercher-partout').click()
    await expect(page.getByTestId('commune-statut')).toContainText('en France')
  })

  test('le texte tapé ne quitte pas le téléphone ; rien ne part chez un tiers', async ({ page }) => {
    const urls: string[] = []
    page.on('request', (r) => urls.push(r.url()))
    await page.goto('/')
    await choisirCommune(page, 'lille', 'Lille (59)')
    // Rien d'autre que l'application elle-même, et aucune requête qui porte
    // le texte tapé (CLAUDE.md §0 : la commune vaut une position).
    const tiers = urls.filter((u) => !u.startsWith('http://localhost:4317/') && !u.startsWith('data:'))
    expect(tiers).toEqual([])
    expect(urls.filter((u) => /lille/i.test(u))).toEqual([])
  })

  test('au clavier : flèches puis Entrée', async ({ page }) => {
    await page.goto('/')
    await ouvrirDepart(page)
    const champ = page.getByTestId('commune-depart')
    await champ.fill('bri')
    const options = page.getByRole('option')
    await expect(options.nth(1)).toBeVisible()
    await expect(champ).toHaveAttribute('aria-expanded', 'true')
    // S390 : « bri » n'est le nom exact d'aucune commune, rien n'est présélectionné.
    await expect(champ).not.toHaveAttribute('aria-activedescendant')
    // La flèche déplace l'option active, annoncée par aria-activedescendant.
    await champ.press('ArrowDown')
    await expect(options.nth(0)).toHaveAttribute('aria-selected', 'true')
    await champ.press('ArrowDown')
    const deuxieme = (await options.nth(1).getAttribute('id')) ?? ''
    await expect(champ).toHaveAttribute('aria-activedescendant', deuxieme)
    await expect(options.nth(1)).toHaveAttribute('aria-selected', 'true')
    await champ.press('ArrowUp')
    await expect(options.nth(0)).toHaveAttribute('aria-selected', 'true')
    const nom = (await options.nth(0).textContent()) ?? ''
    await champ.press('Enter')
    await expect(page.getByTestId('depart').locator('.groupe-titre')).toHaveText(`Point de départ : ${nom}`)
  })
})

test('un nom de brasserie tapé la trouve à toute distance', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('rayon').fill('5')
  await page.getByTestId('recherche').fill('tom')
  await expect(page.locator('button.ligne[data-nom="Tom & Co"]')).toBeVisible()
  await expect(page.getByTestId('compte')).toContainText('toutes distances')
})

test.describe('installer l’application', () => {
  test('Android, Chrome : un bouton déclenche l’installation proposée par le navigateur', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', '« beforeinstallprompt » n’existe que dans Chrome (S234)')
    await page.goto('/')
    await expect(page.getByTestId('liste').getByRole('listitem').first()).toBeVisible()
    // L'événement du navigateur, simulé : Chromium headless ne le donne pas.
    await page.evaluate(() => {
      const e = new Event('beforeinstallprompt') as Event & Record<string, unknown>
      e.prompt = () => {
        ;(window as unknown as Record<string, boolean>).__invite = true
        return Promise.resolve()
      }
      e.userChoice = Promise.resolve({ outcome: 'accepted' })
      window.dispatchEvent(e)
    })
    await page.getByTestId('bouton-installer').click()
    expect(await page.evaluate(() => (window as unknown as Record<string, boolean>).__invite)).toBe(true)
    await expect(page.getByTestId('bouton-installer')).toHaveCount(0)
  })

  test.describe('iPhone', () => {
    test.use({
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    })

    test('l’écran dit le geste de Safari', async ({ page }) => {
      await page.goto('/')
      await expect(page.getByTestId('installer-geste')).toHaveText(
        'Pour l’installer sur iPhone : bouton Partager du navigateur (Safari, ou Chrome et Firefox récents), puis « Sur l’écran d’accueil ».',
      )
    })
  })
})

test.describe('« Autour de moi » ne demande rien qui dépende de la position (revues S21)', () => {
  const BREST = { latitude: 48.39, longitude: -4.486 }
  test.use({ geolocation: BREST, permissions: ['geolocation'] })

  test('ni fichier de département, ni texte : seulement le fichier commun à tous', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByTestId('liste').getByRole('listitem').first()).toBeVisible()
    // Les fichiers du départ par défaut (Brignais), les mêmes pour tous,
    // partent à l'ouverture : on attend qu'ils soient passés, pour ne compter
    // que ce que la localisation déclenche.
    await page.waitForLoadState('networkidle')
    const apres: string[] = []
    page.on('request', (r) => apres.push(new URL(r.url()).pathname))
    await toucherDepart(page, 'autour-de-moi')
    await expect(page.getByTestId('depart').locator('.groupe-titre')).toHaveText(
      'Point de départ : votre position (près de Brest)',
    )
    await ouvrirDepart(page)
    await page.getByTestId('commune-depart').fill('quimper')
    await expect(page.getByRole('option').first()).toHaveText('Quimper (29)')
    // Les fichiers par département désigneraient la zone de la personne au
    // serveur de la page ; le fichier entier est le même pour tout le monde.
    expect(apres.filter((p) => /\/communes\/[^/]+\.json$/.test(p))).toEqual([])
  })
})

test.describe('une localisation tardive n’écrase pas une commune choisie (revue code S21)', () => {
  test.use({ geolocation: { latitude: 45.9367, longitude: 4.7208 }, permissions: ['geolocation'] })

  test('le dernier geste l’emporte', async ({ page }) => {
    // Le GPS répond en 3 s, comme celui d'un vieux téléphone.
    await page.addInitScript(() => {
      const vrai = navigator.geolocation.getCurrentPosition.bind(navigator.geolocation)
      navigator.geolocation.getCurrentPosition = (ok, ko, o) => {
        setTimeout(() => {
          vrai(ok, ko, o)
        }, 3000)
      }
    })
    await page.goto('/')
    await toucherDepart(page, 'autour-de-moi')
    await choisirCommune(page, 'tarare', 'Tarare (69)')
    // Attente voulue : le GPS simulé répond en 3 s ; sa réponse, arrivée après
    // le choix de Tarare, ne doit pas l'écraser.
    await page.waitForTimeout(4500)
    await expect(page.getByTestId('depart').locator('.groupe-titre')).toHaveText(
      'Point de départ : Tarare (69)',
    )
  })
})

test('une nouvelle version s’annonce, avec un bouton pour recharger (revue globale S22)', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('liste').getByRole('listitem').first()).toBeVisible()
  await expect(page.getByTestId('mise-a-jour')).toHaveCount(0)
  // Ce que fait `surveillerMiseAJour` quand une version attend (le service
  // worker est bloqué dans ces tests ; sa partie est testée en unitaire).
  await page.evaluate(() => window.dispatchEvent(new Event('mousse:nouvelle-version')))
  await expect(page.getByTestId('mise-a-jour')).toContainText('nouvelle version')
  await expect(page.getByTestId('recharger-version')).toBeVisible()
})

test('aucune erreur JavaScript au chargement ni en allant à la carte', async ({ page }) => {
  // La sonde de la page publiée l'a vue avant la suite locale (main, 16/10) :
  // ici, avec le service worker bloqué, `register()` rend `undefined`.
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  await page.goto('/')
  await page.waitForLoadState('load')
  await expect(page.getByTestId('liste').getByRole('listitem').first()).toBeVisible()
  await versLaCarte(page)
  expect(erreurs).toEqual([])
})

test.describe('sans la couche OpenStreetMap (revue adverse S25)', () => {
  test('refusée : l’écran le dit, les fiches vérifiées restent', async ({ page }) => {
    await page.route(/brasseries-osm-.*\.js$/, (r) => r.abort())
    await page.goto('/')
    await expect(page.getByTestId('liste').getByRole('listitem').first()).toBeVisible()
    await expect(page.getByTestId('osm-absente')).toContainText('n’ont pas pu se charger')
    await expect(page.getByTestId('avec-osm')).toHaveCount(0)
  })

  test('jamais servie : pas de page blanche, l’écran part sans elle, dit qu’elle arrive, puis qu’elle manque', async ({ page }) => {
    // La requête reste pendante : aucune réponse, jamais.
    await page.route(/brasseries-osm-.*\.js$/, () => undefined)
    await page.clock.install()
    // Le chargement de la page attend aussi la requête pendante sous WebKit :
    // on attend le document, puis l'écran, comme la personne (S234).
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.clock.runFor(3500)
    await expect(page.getByTestId('liste').getByRole('listitem').first()).toBeVisible({ timeout: 6000 })
    await expect(page.getByTestId('osm-attente')).toBeVisible()
    // Au-delà de 20 s, tenue pour absente (S333).
    await page.clock.runFor(20_000)
    await expect(page.getByTestId('osm-absente')).toBeVisible()
    await expect(page.getByTestId('osm-attente')).toHaveCount(0)
  })
})

test('« Quoi de neuf ? » dit ce qui a changé, fiches comprises (S44, S266)', async ({ page }) => {
  await page.goto('/')
  const bloc = page.getByTestId('quoi-de-neuf')
  await bloc.locator('summary').click()
  // La phrase elle-même, lue dans le cœur : un lot de plus ne fait pas
  // réécrire ce test (S297).
  await expect(bloc).toContainText(DONNEES.phrase)
  await expect(bloc.locator('li').first()).toBeVisible()
  await expect(bloc.locator('li').first()).toContainText(
    new Date(`${NOUVEAUTES[0]?.date ?? ''}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }),
  )
})

test('S390 (#334) : « paris » puis Entrée ne part pas de Paris-l’Hôpital, Paris arrive en tête', async ({ page }) => {
  await page.goto('/')
  // Un départ choisi : sans lui, « paris » trouve Paris d'emblée (S433).
  await choisirCommune(page, 'lyon', 'Lyon (69)')
  await ouvrirDepart(page)
  const champ = page.getByTestId('commune-depart')
  await champ.fill('paris')
  const options = page.getByRole('option')
  await expect(options.first()).toBeVisible()
  // Près de Lyon, seul un nom voisin répond : rien n'est présélectionné, et l'écran le dit.
  await expect(champ).not.toHaveAttribute('aria-activedescendant')
  await expect(page.getByTestId('commune-statut')).toContainText('Aucune ne s’appelle exactement « paris » près du départ : Entrée cherche dans toute la France.')
  // Une option active : Entrée la choisirait, la phrase serait fausse (S623).
  await champ.press('ArrowDown')
  await expect(champ).toHaveAttribute('aria-activedescendant', /./)
  await expect(page.getByTestId('commune-statut')).not.toContainText('Entrée cherche')
  await champ.fill('')
  await champ.fill('paris')
  await expect(page.getByTestId('commune-statut')).toContainText('Entrée cherche')
  await champ.press('Enter')
  await expect(page.getByTestId('depart').locator('.groupe-titre')).not.toContainText('Paris-l’Hôpital')
  // Entrée a lancé la recherche dans toute la France : Paris (75) en tête, présélectionnée.
  await expect(options.first()).toHaveText('Paris (75)')
  await expect(options.first()).toHaveAttribute('aria-selected', 'true')
  await champ.press('Enter')
  await expect(page.getByTestId('depart').locator('.groupe-titre')).toHaveText('Point de départ : Paris (75)')
})
