import { type Page } from '@playwright/test'
import { expect, test } from './position'
import { ouvrirRepliFinal, sansTuiles, versLaCarte } from './reseau'

/**
 * S50 — l'interface en anglais, pour une visiteuse étrangère (epic E10).
 * Les fiches restent des citations françaises de leurs sources ; tout le
 * reste parle la langue du navigateur.
 */

/** Ce qui est peint, sans les notes citées (françaises par nature). */
async function texteSansCitations(page: Page, testId: string): Promise<string> {
  return page.getByTestId(testId).evaluate((el) => {
    const copie = el.cloneNode(true) as HTMLElement
    copie.querySelectorAll('.ligne-note, .fiche-source-dit [lang="fr"]').forEach((n) => {
      n.remove()
    })
    return copie.innerText
  })
}

/** Des mots français d'interface, qui ne doivent pas rester en anglais. */
const FRANCAIS = /\b(vous|votre|vos|les|des|une|pas|avec|sans|pour|sur|dans|brasseries?|fiche|carte)\b|[éèàùç]/i

test('S559 : un navigateur en français ne demande pas le dictionnaire anglais ; coupé, l’anglais part en français', async ({ browser }) => {
  for (const [locale, coupe, demande, lang] of [
    ['fr-FR', false, false, 'fr'],
    ['en-US', false, true, 'en'],
    ['en-US', true, true, 'fr'],
  ] as const) {
    const contexte = await browser.newContext({ locale, serviceWorkers: 'block' })
    const page = await contexte.newPage()
    await sansTuiles(page)
    let demandes = 0
    await page.route(/\/assets\/en-[^/]+\.js$/, (route) => {
      demandes++
      return coupe ? route.abort() : route.continue()
    })
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', lang)
    expect(demandes > 0, `${locale}, dictionnaire demandé`).toBe(demande)
    await contexte.close()
  }
})

test.describe('navigateur en anglais', () => {
  test.use({ locale: 'en-US' })

  test.beforeEach(async ({ page }) => {
    await sansTuiles(page)
    await page.goto('/')
  })

  test('l’écran principal parle anglais', async ({ page }) => {
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page).toHaveTitle('Mousse de Poche — craft breweries')
    await expect(page.getByTestId('autour-de-moi')).toHaveText(/Around me/)
    await expect(page.getByTestId('compte')).toContainText(/breweries? /)
  })

  test('une fiche parle anglais, hors citations de la source', async ({ page }) => {
    await page.locator('button.ligne').first().click()
    const fiche = page.getByTestId('fiche')
    await expect(fiche).toContainText('Get there')
    // La confiance dite en phrase anglaise (S320), une des quatre.
    await expect(fiche.getByTestId('fiche-confiance')).toHaveText(
      /^(The source describes precisely what you can do there.|The source mentions sales or visits, with caveats or gaps.|What you can do there is likely, not established by the source: .* before you go.|What you can do there is still to be confirmed: the source is not enough to establish it.)$/,
    )
    // Le repli final aussi parle anglais : ouvert pour être lu (revue adverse S399).
    await ouvrirRepliFinal(page)
    const texte = await texteSansCitations(page, 'fiche')
    // Le nom de la brasserie et sa commune sont des noms propres.
    const nom = (await page.locator('button.ligne').first().getAttribute('data-nom')) ?? ''
    const reste = texte.split(nom).join('').replace(/\b(Brignais|Mousse de Poche)\b/g, '')
    expect(reste.match(FRANCAIS)).toBeNull()
  })

  test('S480 (#496) : la note d’un point OpenStreetMap est traduite, donc pas dite « (in French) » ; une citation l’est', async ({ page }) => {
    const osm = page.locator('button.ligne', { hasText: 'Found on OpenStreetMap' }).first()
    await expect(osm.locator('.ligne-note')).toContainText('Found on OpenStreetMap')
    await expect(osm.locator('.ligne-note')).not.toContainText('(in French)')
    await expect(osm.locator('.ligne-note [lang="fr"]')).toHaveCount(0)
    await osm.click()
    const bloc = page.getByTestId('fiche-note-osm-bloc')
    await expect(bloc).toContainText('Found on OpenStreetMap (a collaborative map)')
    await expect(bloc).not.toContainText('(in French)')
    await expect(bloc.locator('[lang="fr"]')).toHaveCount(0)
    // Garde : la note d'une fiche du fichier reste une citation, en français.
    // S486 (#472) : cette citation se lit dans la fiche, plus sur la ligne.
    await page.locator('button.ligne:not(.cat-0)').first().click()
    const citee = page.getByTestId('fiche-source-dit')
    await expect(citee).toContainText('(in French)')
    await expect(citee.locator('[lang="fr"]')).toHaveCount(1)
  })

  test('S480 : l’affichette d’un point OpenStreetMap reste en français, raison comprise (S49)', async ({ page }) => {
    // La boîte d'impression ne s'ouvre pas en test.
    await page.addInitScript(() => {
      window.print = () => undefined
    })
    await page.goto('/')
    await page.locator('button.ligne', { hasText: 'Found on OpenStreetMap' }).first().click()
    await ouvrirRepliFinal(page)
    await page.getByTestId('imprimer-affichette').click()
    await page.emulateMedia({ media: 'print' })
    const affichette = page.getByTestId('affichette')
    await expect(affichette).toBeVisible()
    await expect(affichette).toHaveAttribute('lang', 'fr')
    const note = affichette.locator('.affichette-note')
    await expect(note).toContainText('Pourquoi : Repérée sur OpenStreetMap ; rien d’autre n’est vérifié.')
    await expect(note).not.toContainText('Found on')
  })

  test('une fiche OpenStreetMap dit en anglais ce qui n’est pas vérifié', async ({ page }) => {
    const ligne = page.locator('button.ligne', { hasText: 'Found on OpenStreetMap' }).first()
    await ligne.click()
    await expect(page.getByTestId('fiche-note-osm')).toContainText('Found on OpenStreetMap (a collaborative map)')
  })

  test('l’attribution de la carte suit la langue (revue adverse S50)', async ({ page }) => {
    // Sans WebGL (Firefox en CI), versLaCarte saute le test (S380, #250).
    await versLaCarte(page)
    await expect(page.locator('.maplibregl-ctrl-attrib')).toContainText('OpenStreetMap contributors')
  })
})

test.describe('navigateur dans une autre langue', () => {
  test.use({ locale: 'de-DE' })

  test('une langue qu’on ne parle pas donne le français', async ({ page }) => {
    await sansTuiles(page)
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
    await expect(page.getByTestId('autour-de-moi')).toHaveText(/Autour de moi/)
  })

  test('S480 (garde) : en français, aucune note ne porte de mention ni d’attribut de langue', async ({ page }) => {
    await sansTuiles(page)
    await page.goto('/')
    await expect(page.locator('button.ligne', { hasText: 'Repérée sur OpenStreetMap' }).first()).toBeVisible()
    await expect(page.locator('.ligne-note [lang]')).toHaveCount(0)
    await expect(page.locator('.en-francais')).toHaveCount(0)
  })
})
