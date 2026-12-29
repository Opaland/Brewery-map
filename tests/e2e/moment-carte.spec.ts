import { type Locator, type Page } from '@playwright/test'
import { expect, test } from './position'
import { ouvrirFiltres, sansTuiles, versLaCarte, versLaListe, versLeCarnet } from './reseau'

/**
 * S779 (#525, choix de Cédric du 29/12) : au téléphone, « Quand ? » se choisit
 * sur l'écran de la carte. C'est le même choix que dans les filtres de la liste.
 */

// Lundi 19/10/2026, midi à Paris : samedi est le 24 octobre.
const LUNDI_MIDI = new Date('2026-10-19T10:00:00Z')

/** Peint sans défiler : ce qui est en son centre lui appartient (AGENTS.md §1bis). */
const peint = (cible: Locator) =>
  cible.evaluate((e) => {
    const r = e.getBoundingClientRect()
    const dessus = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return r.width > 0 && r.height > 0 && dessus !== null && (e === dessus || e.contains(dessus))
  })

async function ouvrir(page: Page): Promise<void> {
  await sansTuiles(page)
  await page.clock.setFixedTime(LUNDI_MIDI)
  await page.goto('/')
  await expect(page.locator('button.ligne').first()).toBeVisible()
}

test('CA1 : une rangée « Quand ? », peinte au-dessus de la carte, avec les cinq moments', async ({ page }) => {
  await ouvrir(page)
  await versLaCarte(page)
  const choix = page.getByRole('combobox', { name: 'Quand ?' })
  await expect(choix).toHaveValue('tout')
  await expect(choix.locator('option')).toHaveText(['Peu importe', 'Maintenant', 'Ce soir', 'Samedi', 'Dimanche'])
  await expect.poll(() => peint(choix)).toBe(true)
  const c = await choix.boundingBox()
  const carte = await page.getByTestId('carte').boundingBox()
  expect(c?.height).toBeGreaterThanOrEqual(44)
  expect((c?.y ?? 0) + (c?.height ?? 0)).toBeLessThanOrEqual(carte?.y ?? 0)
  // Le libellé et le choix sur la même rangée : la carte perd le moins possible.
  const ligne = await page.locator('.moment-carte').boundingBox()
  expect(ligne?.height).toBeLessThan(60)
})

test('CA2 : « Samedi » retire de la carte la brasserie dite fermée ce jour-là, sans quitter la carte', async ({ page }) => {
  await ouvrir(page)
  // Brasserie de Chanaz : vente dite fermée le samedi (`data/`).
  await page.getByTestId('recherche').fill('brasserie de chanaz')
  await expect(page.locator('button.ligne')).toHaveCount(1)
  await versLaCarte(page)
  const marqueurs = page.locator('.maplibregl-marker.marqueur')
  await expect(marqueurs).toHaveCount(1)
  await page.getByTestId('moment-carte').selectOption('sam')
  await expect(marqueurs).toHaveCount(0)
  await expect(page.locator('.page')).toHaveAttribute('data-ecran', 'carte')
  await expect(page.getByTestId('compte')).toContainText('samedi')
  await page.getByTestId('moment-carte').selectOption('tout')
  await expect(marqueurs).toHaveCount(1)
})

test('CA3 : un seul choix, sur la carte comme dans les filtres de la liste', async ({ page }) => {
  await ouvrir(page)
  await versLaCarte(page)
  await page.getByTestId('moment-carte').selectOption('sam')
  await expect(page.getByTestId('compte-moment')).toContainText('samedi')
  await versLaListe(page)
  await ouvrirFiltres(page)
  await expect(page.getByTestId('moment-sam')).toBeChecked()
  await page.getByTestId('moment-dim').check()
  await versLaCarte(page)
  await expect(page.getByTestId('moment-carte')).toHaveValue('dim')
})

test('CA4 : la rangée n’est que sur l’écran de la carte du téléphone', async ({ page }) => {
  await ouvrir(page)
  const choix = page.getByTestId('moment-carte')
  await expect(choix).toHaveCount(0)
  await versLaCarte(page)
  await expect(choix).toHaveCount(1)
  await versLeCarnet(page)
  await expect(choix).toHaveCount(0)
  await versLaCarte(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(choix).toHaveCount(0)
})

test('CA5 : à 320 px et 200 % de texte, la page ne défile pas de côté et la rangée se lit', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await ouvrir(page)
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
  await versLaCarte(page)
  const choix = page.getByTestId('moment-carte')
  await choix.evaluate((e) => {
    e.scrollIntoView({ block: 'center', behavior: 'instant' })
  })
  await expect.poll(() => peint(choix)).toBe(true)
  // Comparé à la largeur posée, 320, et non à celle que le contenu élargit (§1bis).
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})

test('CA6 : choisir un moment sur la carte ne déplace pas la carte', async ({ page }) => {
  await ouvrir(page)
  // Un département : la carte se cadre sur ses brasseries, et l'une d'elles,
  // Chanaz, est dite fermée le samedi.
  await ouvrirFiltres(page)
  await page.getByTestId('departement').selectOption('73')
  await versLaCarte(page)
  // La place de chaque marqueur depuis le milieu de la carte : la légende et le
  // compte, plus longs avec un moment (S782), lui prennent un peu de hauteur.
  const place = () =>
    page.evaluate(() => {
      const c = document.querySelector('[data-testid="carte"]')?.getBoundingClientRect()
      if (c === undefined) return []
      return [...document.querySelectorAll('.maplibregl-marker.marqueur')]
        .map((m) => {
          const r = m.getBoundingClientRect()
          return `${String(Math.round((r.left + r.width / 2 - c.left - c.width / 2) / 4))};${String(Math.round((r.top + r.height / 2 - c.top - c.height / 2) / 4))}`
        })
        .sort()
    })
  /** Les places, une fois les marqueurs immobiles. */
  const immobiles = async (sauf = '') => {
    let avant: string[] = []
    await expect
      .poll(async () => {
        const lu = await place()
        const stable = lu.length > 0 && lu.join() === avant.join() && lu.join() !== sauf
        avant = lu
        return stable ? 'immobile' : `${String(lu.length)} marqueurs, ${lu.slice(0, 3).join(' ')}`
      }, { intervals: [500] })
      .toBe('immobile')
    return avant
  }
  // Zoomer pendant que la carte se cadre arrête ce cadrage en route, et le
  // cadre dépendait de la vitesse de la machine (rouge sur `main` le 29/12).
  const cadre = await immobiles()
  // Le bouton « Zoomer » : la personne regarde de plus près.
  await page.getByRole('button', { name: /^(Zoom|Agrandir)/ }).first().click()
  const avant = await immobiles(cadre.join())
  await page.getByTestId('moment-carte').selectOption('sam')
  await expect(page.getByTestId('compte-moment')).toContainText('samedi')
  // Un recadrage dure 300 ms : lu avant, son départ passerait pour l'immobilité.
  await page.waitForTimeout(800)
  const communs = (await place()).filter((m) => avant.includes(m))
  expect(communs.length).toBeGreaterThan(0)
  await page.getByTestId('moment-carte').selectOption('tout')
  await expect.poll(place).toEqual(avant)
})

// ── Revue adverse et Hugo, 29/12 ─────────────────────────────────────────

/** Le texte ne trouve que la Brasserie de Chanaz, dite fermée le samedi. */
async function chercherChanaz(page: Page): Promise<void> {
  await page.getByTestId('recherche').fill('brasserie de chanaz')
  await expect(page.locator('button.ligne')).toHaveCount(1)
}

test('CA2 : une fiche restée ouverte dans la liste, que le moment écarte, ne fait pas quitter la carte', async ({ page }) => {
  await ouvrir(page)
  await chercherChanaz(page)
  await page.locator('button.ligne').click()
  await expect(page.getByTestId('fiche')).toBeVisible()
  await versLaCarte(page)
  await page.getByTestId('moment-carte').selectOption('sam')
  await expect(page.locator('.maplibregl-marker.marqueur')).toHaveCount(0)
  // L'historique répond après coup : l'écran se lit une fois tout posé.
  await page.waitForTimeout(500)
  await expect(page.locator('.page')).toHaveAttribute('data-ecran', 'carte')
  // Un seul « retour » ramène à la liste, sans quitter l'application.
  await page.goBack()
  await expect(page.locator('.page')).toHaveAttribute('data-ecran', 'liste')
  await expect(page.getByTestId('fiche')).toHaveCount(0)
})

test('CA6 : après un choix qui ne laissait rien, la brasserie retrouvée est à l’écran', async ({ page }) => {
  await ouvrir(page)
  await chercherChanaz(page)
  await ouvrirFiltres(page)
  await page.getByTestId('moment-sam').check()
  await expect(page.locator('button.ligne')).toHaveCount(0)
  await versLaCarte(page)
  await page.getByTestId('moment-carte').selectOption('tout')
  await expect.poll(() => peint(page.locator('.maplibregl-marker.marqueur').first())).toBe(true)
})

test('CA6 : un choix fait avant que la carte soit prête ne retient pas son premier cadre', async ({ page }) => {
  await ouvrir(page)
  await chercherChanaz(page)
  // Le fond de carte est retenu : la carte n'est prête qu'une fois lâché. Un
  // délai fixe par tuile dépassait l'attente sous Firefox (CI du 29/12).
  let lacher: () => void = () => undefined
  const lache = new Promise<void>((r) => {
    lacher = r
  })
  await page.route(/tile\.openstreetmap\.org/, async (route) => {
    await lache
    await route.abort()
  })
  await page.getByTestId('ecran-carte').click()
  await page.getByTestId('moment-carte').selectOption('dim')
  await page.getByTestId('moment-carte').selectOption('tout')
  expect(await page.locator('.maplibregl-marker.marqueur').count()).toBe(0)
  lacher()
  await expect.poll(() => page.locator('.maplibregl-marker.marqueur').count(), { timeout: 10_000 }).toBe(1)
  await expect.poll(() => peint(page.locator('.maplibregl-marker.marqueur').first())).toBe(true)
})

test('CA8 : l’aperçu d’une brasserie dit ses heures au moment choisi, comme la liste', async ({ page }) => {
  await ouvrir(page)
  await page.getByTestId('recherche').fill('caribrew')
  await versLaCarte(page)
  await page.getByTestId('moment-carte').selectOption('sam')
  await page.locator('.maplibregl-marker.marqueur').first().click()
  await expect(page.getByTestId('apercu-etat')).toHaveText('Samedi : 15 h – 22 h 30')
})

test.describe('en anglais', () => {
  test.use({ locale: 'en-US', langue: 'en' })
  test('CA7 : la rangée est traduite', async ({ page }) => {
    await ouvrir(page)
    await versLaCarte(page)
    const choix = page.getByRole('combobox', { name: 'When?' })
    await expect(choix.locator('option')).toHaveText(['Any time', 'Now', 'Tonight', 'Saturday', 'Sunday'])
  })
})
