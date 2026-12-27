import { type Page } from '@playwright/test'
import { expect, test } from './position'
import { attendreSuite, sansTuiles } from './reseau'

/** S565 (#346) : sur ordinateur, filtres, liste et carte côte à côte. */
test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false })

test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await attendreSuite(page)
  await expect(page.locator('button.ligne').nth(20)).toBeAttached()
  await expect(page.getByTestId('carte')).toBeVisible()
})

/** Les zones, et si elles sont côte à côte, dans l'ordre. */
const zones = (page: Page) =>
  page.evaluate(() => {
    const [f, l, c] = ['.filtres', '.liste-conteneur', '.carte-cadre'].map((s) => {
      const r = document.querySelector(s)?.getBoundingClientRect()
      return r === undefined ? null : { gauche: r.left, droite: r.right, haut: r.top, bas: r.bottom }
    })
    return {
      f,
      l,
      c,
      trois: f != null && l != null && c != null && f.droite <= l.gauche + 1 && l.droite <= c.gauche + 1,
      deborde: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    }
  })

test('CA1 : à l’ouverture, trois brasseries au moins et la carte entière, avec sa légende', async ({ page }) => {
  const z = await zones(page)
  expect(z.trois).toBe(true)
  expect(z.deborde).toBe(false)
  // Le nom de chaque ligne, peint là où il est : ni caché, ni sous le compte.
  const peints = await page.locator('button.ligne .ligne-nom').evaluateAll(
    (noms) =>
      noms.filter((n) => {
        const r = n.getBoundingClientRect()
        if (r.bottom > window.innerHeight) return false
        const vu = document.elementFromPoint(r.left + 4, r.top + r.height / 2)
        return vu !== null && n.contains(vu)
      }).length,
  )
  expect(peints).toBeGreaterThanOrEqual(3)
  const [carte, legende] = await Promise.all([page.getByTestId('carte').boundingBox(), page.locator('.legende-carte').boundingBox()])
  if (carte === null || legende === null) throw new Error('carte ou légende absente')
  expect(carte.height).toBeGreaterThan(400)
  expect(legende.y).toBeGreaterThanOrEqual(carte.y + carte.height)
  expect(legende.y + legende.height).toBeLessThanOrEqual(800)
})

test('CA2 : la liste défile, les filtres et la carte restent ; les filtres défilent seuls', async ({ page }) => {
  await page.locator('button.ligne').nth(15).evaluate((e) => {
    e.scrollIntoView({ block: 'center' })
  })
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(800)
  const z = await zones(page)
  for (const zone of [z.f, z.c]) {
    expect(zone?.haut).toBeGreaterThanOrEqual(0)
    expect(zone?.bas).toBeLessThanOrEqual(800)
  }
  const avant = await page.evaluate(() => window.scrollY)
  const boite = await page.locator('.filtres').boundingBox()
  if (boite === null) throw new Error('filtres absents')
  await page.mouse.move(boite.x + 100, boite.y + 300)
  await page.mouse.wheel(0, 400)
  await expect.poll(() => page.locator('.filtres').evaluate((e) => e.scrollTop)).toBeGreaterThan(100)
  expect(await page.evaluate(() => window.scrollY)).toBe(avant)
})

test('CA3 : un filtre changé au milieu de la liste la ramène à son début', async ({ page }) => {
  await page.locator('button.ligne').nth(15).evaluate((e) => {
    e.scrollIntoView({ block: 'center' })
  })
  await page.getByRole('button', { name: 'Boire sur place', exact: true }).click()
  await expect.poll(() => page.locator('button.ligne').first().evaluate((e) => Math.round(e.getBoundingClientRect().top))).toBeGreaterThanOrEqual(0)
  expect(await page.locator('button.ligne').first().evaluate((e) => e.getBoundingClientRect().top)).toBeLessThan(200)
})

test('CA4 : à 900 px, et à 200 % de texte, la disposition d’avant, sans débordement', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 800 })
  await expect.poll(async () => (await zones(page)).trois).toBe(false)
  expect((await zones(page)).deborde).toBe(false)
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect.poll(async () => (await zones(page)).trois).toBe(true)
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
  })
  await expect.poll(async () => (await zones(page)).trois).toBe(false)
  expect((await zones(page)).deborde).toBe(false)
})

test('CA5 : la lecture va des filtres à la liste, puis à la carte, puis au compte', async ({ page }) => {
  const ordre = await page.evaluate(() => {
    const e = ['.filtres', '.liste-conteneur', '.carte-conteneur', '.carnet', '.barre-compte'].map((s) => document.querySelector(s))
    return e.slice(1).every((x, i) => {
      const y = e[i]
      return x !== null && y != null && (y.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
    })
  })
  expect(ordre).toBe(true)
})
