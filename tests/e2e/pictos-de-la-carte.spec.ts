import { expect, test } from './position'
import { attendreSuite, choisirCommune, sansTuiles, versLaCarte, versLaListe } from './reseau'

/** S564 (#364, #471) : sur la carte, la forme dit la catégorie, pas la seule couleur. */
// Sur l'écran plus court d'un iPhone 13, la carte est plus dézoomée et des
// brasseries entrent dans un groupe : la même taille pour tous (S625, S628).
test.use({ viewport: { width: 412, height: 839 } })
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

test('CA6 : au centre de la commune de départ, le repère entoure le marqueur sans cacher son dessin', async ({ page }) => {
  await versLaListe(page)
  await choisirCommune(page, 'La Palme', 'La Palme (11)')
  await versLaCarte(page)
  const repere = page.getByTestId('repere-depart')
  const marqueur = page.locator('.marqueur[data-nom="Brasserie du 5 bis"]')
  await expect(marqueur).toBeVisible()
  const [r, m] = await Promise.all([repere.boundingBox(), marqueur.boundingBox()])
  if (r === null || m === null) throw new Error('repère ou marqueur absent')
  // Superposés, sinon le test ne prouve rien.
  expect(Math.hypot(r.x + r.width / 2 - m.x - m.width / 2, r.y + r.height / 2 - m.y - m.height / 2)).toBeLessThan(8)
  // Le marqueur est peint au-dessus, en son centre.
  expect(await marqueur.evaluate((e) => {
    const b = e.getBoundingClientRect()
    return document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.closest('.marqueur') === e
  })).toBe(true)
  const style = await repere.evaluate((e) => {
    const s = getComputedStyle(e)
    return { z: Number(s.zIndex), dedans: e.clientWidth }
  })
  expect(style.z).toBeLessThan(await marqueur.evaluate((e) => Number(getComputedStyle(e).zIndex)))
  expect(style.dedans).toBeGreaterThanOrEqual(26)
})
