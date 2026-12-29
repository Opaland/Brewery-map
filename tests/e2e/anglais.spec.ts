import { type Page } from '@playwright/test'
import { CLE_LANGUE_DES_TESTS, expect, test } from './position'
import { ouvrirRepliFinal, sansTuiles, versLaCarte } from './reseau'

/**
 * S50 — l'interface en anglais, pour une visiteuse étrangère (epic E10).
 * Les fiches restent des citations françaises de leurs sources ; tout le
 * reste parle la langue choisie, le français d'abord (S777).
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

test('S559, S777 : sans choix, tout navigateur reçoit le français et ne demande pas le dictionnaire anglais ; choisi mais coupé, l’anglais part en français', async ({ browser }) => {
  for (const [locale, choisi, coupe, demande, lang] of [
    ['fr-FR', false, false, false, 'fr'],
    ['en-US', false, false, false, 'fr'],
    ['en-US', true, false, true, 'en'],
    ['en-US', true, true, true, 'fr'],
  ] as const) {
    const contexte = await browser.newContext({ locale, serviceWorkers: 'block' })
    const page = await contexte.newPage()
    await sansTuiles(page)
    if (choisi) {
      await page.addInitScript((cle) => {
        localStorage.setItem(cle, 'en')
      }, CLE_LANGUE_DES_TESTS)
    }
    let demandes = 0
    await page.route(/\/assets\/en-[^/]+\.js$/, (route) => {
      demandes++
      return coupe ? route.abort() : route.continue()
    })
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', lang)
    expect(demandes > 0, `${locale}, ${choisi ? 'choisi' : 'sans choix'}, dictionnaire demandé`).toBe(demande)
    await contexte.close()
  }
})

test.describe('S777 (#466) : « English » dans l’en-tête', () => {
  test.use({ locale: 'en-US' })

  test('un toucher passe en anglais, le choix reste, « Français » en revient', async ({ page }) => {
    await sansTuiles(page)
    await page.goto('/')
    const bouton = page.getByTestId('changer-langue')
    await expect(bouton).toHaveAccessibleName('English')
    await expect(bouton).toHaveAttribute('lang', 'en')
    await bouton.click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.getByTestId('autour-de-moi')).toHaveText(/Around me/)
    // Le départ choisi est revenu avec la page.
    await expect(page.getByTestId('compte')).toContainText('Brignais')
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(bouton).toHaveAccessibleName('Français')
    await expect(bouton).toHaveAttribute('lang', 'fr')
    await bouton.click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
    await expect(page.getByTestId('autour-de-moi')).toHaveText(/Autour de moi/)
  })

  test('changer de langue garde la recherche et la fiche ouverte', async ({ page }) => {
    await sansTuiles(page)
    await page.goto('/')
    await page.getByTestId('recherche').fill('Ninkasi')
    await page.locator('button.ligne').first().click()
    await expect(page.getByTestId('fiche')).toContainText('Y aller')
    await page.getByTestId('changer-langue').click()
    await expect(page.getByTestId('fiche')).toContainText('Get there')
    await expect(page.getByTestId('recherche')).toHaveValue('Ninkasi')
    await expect(page).toHaveTitle('Mousse de Poche — craft breweries')
  })

  test('un lien partagé vers une fiche y propose l’anglais, peint à l’arrivée', async ({ page }) => {
    await sansTuiles(page)
    await page.goto('/#fiche=Ninkasi%20Brignais')
    const bouton = page.getByTestId('fiche-en-anglais')
    await expect
      .poll(() =>
        bouton.evaluate((e) => {
          const r = e.getBoundingClientRect()
          return r.height >= 24 && e.contains(document.elementFromPoint(r.left + 10, r.top + r.height / 2))
        }),
      )
      .toBe(true)
    await bouton.click()
    await expect(page.getByTestId('fiche')).toContainText('Get there')
    await expect(bouton).toHaveCount(0)
  })

  test('S788 (#606) : au clavier, « Read this in English » passe le focus au titre de la fiche et efface l’annonce', async ({ page }) => {
    await sansTuiles(page)
    await page.goto('/#fiche=Ninkasi%20Brignais')
    await page.getByTestId('bouton-favori').click()
    await expect(page.getByTestId('annonce')).toContainText('ajoutée à vos favoris')
    const bouton = page.getByTestId('fiche-en-anglais')
    await bouton.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('fiche')).toContainText('Get there')
    await expect(bouton).toHaveCount(0)
    const titre = page.getByRole('heading', { name: 'Page of Ninkasi Brignais' })
    await expect(titre).toBeFocused()
    await expect(page.getByTestId('annonce')).toHaveCount(0)
    // La lecture reprend dans la fiche : la tabulation suivante est « Y aller ».
    await page.keyboard.press('Tab')
    await expect(page.getByTestId('fiche-actions').getByRole('link').first()).toBeFocused()
  })

  test('S788 (#606) : l’anglais qui ne vient pas se dit dans la fiche, une fois, et le focus reste au bouton', async ({ browser }) => {
    const contexte = await browser.newContext({ locale: 'en-US', serviceWorkers: 'block' })
    const page = await contexte.newPage()
    await sansTuiles(page)
    await page.route(/\/assets\/en-[^/]+\.js$/, (route) => route.abort())
    await page.goto('/#fiche=Ninkasi%20Brignais')
    const bouton = page.getByTestId('fiche-en-anglais')
    await bouton.focus()
    await page.keyboard.press('Enter')
    const echec = page.getByTestId('fiche').getByTestId('anglais-absent')
    await expect(echec).toHaveText(/English could not be loaded/)
    await expect(page.getByTestId('anglais-absent')).toHaveCount(1)
    await expect
      .poll(() =>
        echec.evaluate((e) => {
          const r = e.getBoundingClientRect()
          return e.contains(document.elementFromPoint(r.left + 10, r.top + r.height / 2))
        }),
      )
      .toBe(true)
    await expect(bouton).toBeFocused()
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
    await contexte.close()
  })

  test('« Tout effacer » oublie la langue', async ({ page }) => {
    await sansTuiles(page)
    await page.goto('/')
    await page.getByTestId('changer-langue').click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await page.getByTestId('ecran-carnet').click()
    await page.getByTestId('stockage-details').locator('summary').click()
    await page.getByTestId('tout-effacer').click()
    await page.getByTestId('confirmer-effacer').click()
    await expect.poll(() => page.evaluate((cle) => localStorage.getItem(cle), CLE_LANGUE_DES_TESTS)).toBeNull()
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
  })

  test('l’anglais qui ne vient pas se dit, et rien ne bouge', async ({ browser }) => {
    const contexte = await browser.newContext({ locale: 'en-US', serviceWorkers: 'block' })
    const page = await contexte.newPage()
    await sansTuiles(page)
    await page.route(/\/assets\/en-[^/]+\.js$/, (route) => route.abort())
    await page.goto('/')
    await page.getByTestId('changer-langue').click()
    await expect(page.getByTestId('anglais-absent')).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
    await contexte.close()
  })

  for (const depart of ['brignais', 'aucun'] as const) {
    for (const largeur of [320, 360, 390]) {
      test.describe(`départ ${depart}, ${String(largeur)} px`, () => {
        test.use({ depart, viewport: { width: largeur, height: 844 } })
        for (const langue of ['fr', 'en'] as const) {
          test.describe(langue, () => {
            test.use({ langue })
            test('le bouton est peint, assez grand, sans déborder', async ({ page }) => {
              await sansTuiles(page)
              await page.goto('/')
              const bouton = page.getByTestId('changer-langue')
              await expect(bouton).toHaveAccessibleName(langue === 'fr' ? 'English' : 'Français')
              await expect
                .poll(() =>
                  bouton.evaluate((e) => {
                    const r = e.getBoundingClientRect()
                    const vu = [r.left + 4, r.left + r.width / 2, r.right - 4].every((x) => e.contains(document.elementFromPoint(x, r.top + r.height / 2)))
                    return vu && r.height >= 24 && r.width >= 24
                  }),
                )
                .toBe(true)
              expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largeur)
              if (depart === 'brignais' && largeur >= 360) {
                expect(await page.locator('.entete').evaluate((e) => e.getBoundingClientRect().height)).toBeLessThanOrEqual(72)
              }
            })
          })
        }
      })
    }
  }
})

test.describe('navigateur en anglais', () => {
  test.use({ locale: 'en-US', langue: 'en' })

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
