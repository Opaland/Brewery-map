import { expect, test } from './position'
import { attendreSuite, sansTuiles, versLaCarte } from './reseau'

/** S564 (#364, #471) : sur la carte, la forme dit la catégorie, pas la seule couleur. */
test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await attendreSuite(page)
  await versLaCarte(page)
  await expect(page.locator('.marqueur:not(.marqueur-groupe)').first()).toBeVisible()
})

test('CA2 : un marqueur porte le pictogramme de sa catégorie, celui de la légende, muet', async ({ page }) => {
  const traces = (sel: string) =>
    page.locator(sel).evaluateAll((l) =>
      l.map((e) => ({
        cat: /cat-\d/.exec(e.classList.value)?.[0] ?? '',
        d: [...e.querySelectorAll('svg.picto path')].map((p) => p.getAttribute('d')).join('|'),
        muet: e.querySelector('svg.picto')?.getAttribute('aria-hidden'),
      })),
    )
  const legende = new Map((await traces('.legende-carte li[class^="cat-"]')).map((x) => [x.cat, x.d]))
  expect(legende.size).toBe(5)
  const marqueurs = await traces('.marqueur:not(.marqueur-groupe)')
  // Plusieurs catégories à l'écran, sinon le test ne compare rien.
  expect(new Set(marqueurs.map((m) => m.cat)).size).toBeGreaterThan(1)
  for (const m of marqueurs) {
    expect(m.d).not.toBe('')
    expect(m.d, m.cat).toBe(legende.get(m.cat))
    expect(m.muet).toBe('true')
  }
  await expect(page.locator('.marqueur:not(.marqueur-groupe)').first()).toHaveAccessibleName(/ — (Acheter|Consommer|Pas de vente|À confirmer)/)
})

test('CA3 : un groupe est un carré arrondi, une brasserie un rond, dans la légende aussi', async ({ page }) => {
  // La part du bord qui est arrondie : 1 pour un rond.
  const rondeur = (sel: string) => page.locator(sel).first().evaluate((e) => {
    const r = getComputedStyle(e).borderTopLeftRadius
    return r.endsWith('%') ? parseFloat(r) / 50 : (2 * parseFloat(r)) / e.getBoundingClientRect().width
  })
  expect(await rondeur('.marqueur:not(.marqueur-groupe)')).toBe(1)
  expect(await rondeur('.marqueur-groupe')).toBeLessThan(0.7)
  expect(await rondeur('.legende-carte .cat-1 .pastille')).toBe(1)
  expect(await rondeur('.legende-carte .pastille-groupe')).toBeLessThan(0.7)
})

test('CA5 : toucher le pictogramme choisit la brasserie ; la cible fait 26 px', async ({ page }) => {
  const marqueur = page.locator('.marqueur:not(.marqueur-groupe)').first()
  const boite = await marqueur.boundingBox()
  expect(Math.round(boite?.width ?? 0)).toBe(26)
  const nom = await marqueur.getAttribute('data-nom')
  await marqueur.click()
  await expect(page.locator('#apercu-titre')).toHaveText(nom ?? '')
})
