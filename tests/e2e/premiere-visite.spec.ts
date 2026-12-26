import { expect, test } from './position'
import { lireGarde } from './garde'
import { sansTuiles } from './reseau'

/**
 * S441, Chloé (Lille, géolocalisation refusée) : Brignais n'est que le
 * départ par défaut, et sa commune se choisit là où elle la tape, le champ
 * de recherche.
 */
test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
})

test('sans départ choisi, la barre du compte dit que Brignais est le départ par défaut (CA1)', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('compte')).toContainText('de Brignais (départ par défaut)')
})

test('« Lille » tapé dans la recherche : un geste pour en partir (CA2, CA5)', async ({ page }) => {
  await page.goto('/')
  const demandes: string[] = []
  page.on('request', (r) => demandes.push(r.url()))
  await page.getByTestId('recherche').fill('Lille')
  // Les fiches du Nord arrivent avec la suite (S294) : le bouton les attend.
  const bouton = page.getByTestId('partir-de')
  await expect(bouton).toHaveText('Partir de Lille (59)')
  const avant = demandes.length
  await bouton.click()
  await expect(page.getByTestId('depart').locator('legend')).toContainText('Point de départ : Lille (59)')
  await expect(page.getByTestId('recherche')).toHaveValue('')
  await expect(page.getByTestId('compte')).toContainText('km de Lille (59)')
  await expect(page.getByTestId('compte')).not.toContainText('départ par défaut')
  await expect(page.getByTestId('compter-depuis')).toHaveCount(0)
  // La première brasserie est du Nord, plus à 500 km.
  await expect(page.locator('button.ligne').first()).toContainText('(59)')
  // Le geste n'a demandé que les communes du département nommé, à la page elle-même.
  const origine = new URL(page.url()).origin
  const apres = demandes.slice(avant)
  // Hors de la page, seules les images de la carte, qui se centre sur le
  // départ choisi comme pour toute commune (texte de confidentialité) ; elles
  // peuvent arriver ou non avant la fin du test.
  const ailleurs = apres.filter((u) => new URL(u).origin !== origine)
  expect(ailleurs.filter((u) => new URL(u).origin !== 'https://tile.openstreetmap.org')).toEqual([])
  // À la page : les communes du Nord pour le point, puis celles de sa
  // région, comme pour tout départ choisi (« la liste des communes de sa
  // région », confidentialité). Aucune adresse ne porte le texte tapé.
  const chemins = apres.filter((u) => new URL(u).origin === origine).map((u) => new URL(u).pathname)
  expect(chemins).toContain('/communes/59.json')
  // Le reste vient de la page elle-même (le code de la carte peut arriver à ce moment) : aucune adresse n'a de paramètre.
  expect(apres.filter((u) => new URL(u).search !== '')).toEqual([])
  expect(apres.filter((u) => /lille/i.test(u))).toEqual([])
  // Le point est celui de la liste des communes : le même que par « Une commune ».
  const communes = (await (await page.request.get('/communes/59.json')).json()) as [string, number, number][]
  const lille = communes.find(([nom]) => nom === 'Lille')
  expect(lille).toBeDefined()
  await expect
    .poll(() => lireGarde(page))
    .toMatchObject({ depart: { type: 'commune', cle: 'Lille|59', lat: lille?.[1], lon: lille?.[2] } })
})

test('accents, casse et tirets ignorés : « saint etienne » propose Saint-Étienne (CA2)', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('recherche').fill('saint etienne')
  await expect(page.getByTestId('partir-de')).toHaveText('Partir de Saint-Étienne (42)')
})

test('un préfixe n’est pas un nom exact : « Compter depuis » comme avant (CA3)', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('recherche').fill('lil')
  const aide = page.getByTestId('compter-depuis')
  await expect(aide.getByRole('button', { name: 'Compter depuis « lil »' })).toBeVisible()
  await expect(page.getByTestId('partir-de')).toHaveCount(0)
})

test('le fichier des communes en échec : le départ se prend au milieu des fiches de la commune (CA4)', async ({ page }) => {
  await page.route('**/communes/59.json', (route) => route.abort())
  await page.goto('/')
  await page.getByTestId('recherche').fill('Lille')
  await page.getByTestId('partir-de').click()
  await expect(page.getByTestId('depart').locator('legend')).toContainText('Point de départ : Lille (59)')
  await expect(page.locator('button.ligne').first()).toContainText('(59)')
})

test('l’exemple du champ de recherche n’est plus seulement lyonnais (CA6)', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('recherche')).toHaveAttribute('placeholder', 'ex. Lille, Quimper, Ninkasi…')
})

// Revue adverse S441 : « Partir de » est un geste comme les autres.
test('la réponse tardive du fichier des communes n’écrase pas un geste fait entre-temps (CA8)', async ({ page }) => {
  let lacher: () => void = () => undefined
  const retenue = new Promise<void>((r) => (lacher = r))
  await page.route('**/communes/59.json', async (route) => {
    await retenue
    await route.continue()
  })
  await page.goto('/')
  await page.getByTestId('recherche').fill('Lille')
  await page.getByTestId('partir-de').click()
  // Le départ change au geste, sans attendre le fichier.
  await expect(page.getByTestId('depart').locator('legend')).toContainText('Point de départ : Lille (59)')
  await page.getByTestId('revenir-brignais').click()
  await expect(page.getByTestId('compte')).toContainText('de Brignais')
  const reponse = page.waitForResponse('**/communes/59.json')
  lacher()
  await reponse
  // Laisser à la réponse le temps d'être lue, puis regarder ce qui est gardé et affiché.
  await expect.poll(() => lireGarde(page)).toMatchObject({ depart: { type: 'brignais' } })
  await expect(page.getByTestId('compte')).toContainText('de Brignais')
  await expect(page.getByTestId('depart').locator('legend')).not.toContainText('Lille')
})

test.describe('position refusée', () => {
  test.use({ permissions: [] })

  test('« Partir de Lille » efface le message de refus (CA9)', async ({ page }) => {
    await page.goto('/')
    await page.getByTestId('autour-de-moi').click()
    await expect(page.getByTestId('localisation-erreur')).toBeVisible()
    await page.getByTestId('recherche').fill('Lille')
    await page.getByTestId('partir-de').click()
    await expect(page.getByTestId('depart').locator('legend')).toContainText('Point de départ : Lille (59)')
    await expect(page.getByTestId('localisation-erreur')).toHaveCount(0)
  })
})

test('le département tapé suffit aussi, et une autre commune du même nom reste à un geste (CA10)', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('recherche').fill('Lille 59')
  await expect(page.getByTestId('partir-de')).toHaveText('Partir de Lille (59)')
  await page.getByTestId('recherche').fill('Lille')
  await page.getByTestId('compter-depuis').getByRole('button', { name: 'Une autre commune nommée « Lille »' }).click()
  // La liste des communes s'ouvre sur ce texte, comme « Compter depuis » le faisait.
  await expect(page.getByTestId('depart').getByRole('combobox')).toHaveValue('Lille')
})
