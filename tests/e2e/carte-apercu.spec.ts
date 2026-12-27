import { expect, test } from './position'
import { sansTuiles, versLaCarte, versLaListe } from './reseau'

/** S32 — sur téléphone, un marqueur touché montre un aperçu dans la carte. */
test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await page.getByTestId('recherche').fill('oullins')
  await versLaCarte(page)
})

test('l’aperçu est peint dans la carte, sans quitter la carte', async ({ page }) => {
  const point = page.getByTestId('carte').locator('.marqueur:not(.marqueur-groupe)')
  await expect(point).toHaveCount(1)
  await point.click()
  const apercu = page.getByTestId('apercu-carte')
  await expect(apercu).toContainText("Bulles d'Orge")
  await expect(apercu).toContainText('Oullins (69)')
  await expect(apercu).toContainText(/km/)
  // Peint dans le cadre de la carte (§1bis) : le point au centre de l'aperçu
  // est l'aperçu, et la carte reste à l'écran : avant S32, la page remontait
  // à la ligne de la liste, des milliers de pixels plus haut.
  await expect
    .poll(() =>
      apercu.evaluate((a) => {
        const r = a.getBoundingClientRect()
        const vu = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
        return vu !== null && a.contains(vu)
      }),
    )
    .toBe(true)
  const carte = await page.getByTestId('carte').evaluate((c) => {
    const r = c.getBoundingClientRect()
    return { haut: r.top, bas: r.bottom, ecran: window.innerHeight }
  })
  expect(carte.bas).toBeGreaterThan(0)
  expect(carte.haut).toBeLessThan(carte.ecran)
  await expect(page.locator('button.ligne[aria-expanded="true"]')).toHaveCount(0)
})

test('« Fermer » retire l’aperçu et rend le focus au marqueur', async ({ page }) => {
  const point = page.getByTestId('carte').locator('.marqueur:not(.marqueur-groupe)')
  await point.click()
  await page.getByTestId('apercu-fermer').click()
  await expect(page.getByTestId('apercu-carte')).toHaveCount(0)
  await expect(point).toBeFocused()
})

test('« Voir la fiche » ouvre la fiche dans la liste, focus sur sa ligne', async ({ page }) => {
  await page.getByTestId('carte').locator('.marqueur:not(.marqueur-groupe)').click()
  await page.getByTestId('apercu-voir-fiche').click()
  const ligne = page.locator('button.ligne[data-nom="Bulles d\'Orge"]')
  await expect(ligne).toHaveAttribute('aria-expanded', 'true')
  await expect(ligne).toBeFocused()
  await expect(page.getByTestId('apercu-carte')).toHaveCount(0)
})

// S303 (A5) : la fiche, plus haute que l'écran, arrivait par son bas. Le
// défaut ne se voit qu'avec le défilement animé : sous « mouvement réduit »,
// Chromium l'alignait déjà par son haut (sonde du 20/10, 390 et 412 px).
test('« Voir la fiche » montre le haut de la fiche : son nom est peint à l’écran', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.getByTestId('carte').locator('.marqueur:not(.marqueur-groupe)').click()
  await page.getByTestId('apercu-voir-fiche').click()
  const ligne = page.locator('button.ligne[data-nom="Bulles d\'Orge"]')
  await expect(ligne).toHaveAttribute('aria-expanded', 'true')
  // La fiche est bien plus haute que l'écran : sans quoi le test ne dit rien.
  expect(await page.locator('li.ouverte').evaluate((li) => li.getBoundingClientRect().height > window.innerHeight)).toBe(true)
  await expect
    .poll(() =>
      ligne.evaluate((b) => {
        const r = b.getBoundingClientRect()
        const vu = document.elementFromPoint(r.left + 20, r.top + Math.min(r.height / 2, 20))
        // À un pixel près : le défilement s'arrête sur une fraction de pixel.
        return r.top >= -1 && vu !== null && b.contains(vu)
      }),
    )
    .toBe(true)
})

test('à 320 px et 200 % de texte, l’aperçu reste dans la carte (revue adverse S32)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
  await versLaCarte(page)
  // À 200 %, la barre collée du bas peut couvrir le marqueur : on le choisit
  // par son événement, ce qui est mesuré ici est l'aperçu.
  await page.getByTestId('carte').locator('.marqueur:not(.marqueur-groupe)').dispatchEvent('click')
  const apercu = page.getByTestId('apercu-carte')
  await expect(apercu).toBeVisible()
  await expect
    .poll(async () => {
      const a = await apercu.boundingBox()
      const c = await page.getByTestId('carte').boundingBox()
      return a !== null && c !== null && a.y >= c.y && a.y + a.height <= c.y + c.height
    })
    .toBe(true)
})

test('une recherche qui ne la garde plus retire l’aperçu, qui ne revient pas seul', async ({ page }) => {
  await page.getByTestId('carte').locator('.marqueur:not(.marqueur-groupe)').click()
  await expect(page.getByTestId('apercu-carte')).toBeVisible()
  // S495 : la recherche est dans l'écran de la liste ; on y va, puis on revient voir la carte.
  await versLaListe(page)
  await page.getByTestId('recherche').fill('zzzz')
  await versLaCarte(page)
  await expect(page.getByTestId('apercu-carte')).toHaveCount(0)
  await versLaListe(page)
  await page.getByTestId('recherche').fill('oullins')
  await versLaCarte(page)
  await expect(page.locator('.marqueur:not(.marqueur-groupe)')).toHaveCount(1)
  await expect(page.getByTestId('apercu-carte')).toHaveCount(0)
})

// S461 (#469) : l'aperçu ne disait ni l'état du moment, ni « Y aller ».
test('S461 (CA1) : l’aperçu dit l’état du moment, mot pour mot celui de la ligne', async ({ page }) => {
  // Heure figée (S349) : un vendredi à 18 h, loin d'une ouverture ou d'une fermeture.
  await page.clock.setFixedTime(new Date('2026-10-16T18:00:00'))
  await page.reload()
  // La page rechargée garde son écran (S495) : la recherche est dans celui de la liste.
  await versLaListe(page)
  await page.getByTestId('recherche').fill('Ninkasi Brignais')
  const etat = await page.locator('button.ligne[data-nom="Ninkasi Brignais"]').getByTestId('ligne-ouvert').textContent()
  await versLaCarte(page)
  // Sans état lu sur la ligne, le test ne dirait rien.
  expect(etat).toMatch(/\S/)
  const point = page.getByTestId('carte').locator('.marqueur:not(.marqueur-groupe)')
  await expect(point).toHaveCount(1)
  await point.click()
  await expect(page.getByTestId('apercu-etat')).toHaveText(etat ?? '')
})

test('S461 (CA2) : sans horaires connus, l’aperçu ne dit aucun état', async ({ page }) => {
  await expect(page.locator('button.ligne[data-nom="Bulles d\'Orge"]').getByTestId('ligne-ouvert')).toHaveCount(0)
  await page.getByTestId('carte').locator('.marqueur:not(.marqueur-groupe)').click()
  await expect(page.getByTestId('apercu-carte')).toContainText("Bulles d'Orge")
  await expect(page.getByTestId('apercu-etat')).toHaveCount(0)
})

test('S461 (CA3) : « Y aller » ouvre la fiche sur sa partie « Y aller », focus compris', async ({ page }) => {
  await page.getByTestId('carte').locator('.marqueur:not(.marqueur-groupe)').click()
  await page.getByTestId('apercu-y-aller').click()
  await expect(page.locator('button.ligne[data-nom="Bulles d\'Orge"]')).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByTestId('apercu-carte')).toHaveCount(0)
  const titre = page.getByTestId('fiche-y-aller-titre')
  await expect(titre).toBeFocused()
  // Peint à l'écran (§1bis), et les liens d'itinéraire avec lui.
  await expect
    .poll(() =>
      titre.evaluate((h) => {
        const r = h.getBoundingClientRect()
        const vu = document.elementFromPoint(r.left + 10, r.top + r.height / 2)
        return r.top >= -1 && r.bottom <= window.innerHeight && vu !== null && h.contains(vu)
      }),
    )
    .toBe(true)
  await expect(page.getByTestId('y-aller-confidentialite')).toBeInViewport()
})

// S461 (CA4, revue adverse) : avec les marges de la fiche, le troisième bouton
// passait à la ligne et l'aperçu couvrait 250 px d'une carte de 288 (360 px).
// À 320 px, « Fermer » passe à côté du nom (S563, `restes-de-la-barre.spec.ts`).
for (const largeur of [360, 412]) {
  test(`S461 (CA4) : à ${String(largeur)} px, les boutons de l’aperçu tiennent sur une ligne, dans la carte`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 640 })
    await page.clock.setFixedTime(new Date('2026-10-16T18:00:00'))
    await page.reload()
    // La page rechargée garde son écran (S495) : la recherche est dans celui de la liste.
    await versLaListe(page)
    await page.getByTestId('recherche').fill('Ninkasi Brignais')
    await versLaCarte(page)
    await page.getByTestId('carte').locator('.marqueur:not(.marqueur-groupe)').click()
    const apercu = page.getByTestId('apercu-carte')
    await expect(page.getByTestId('apercu-etat')).toHaveText(/\S/)
    await expect
      .poll(() => apercu.evaluate((a) => new Set([...a.querySelectorAll('.depart-actions:not(.apercu-fermer) button')].map((b) => Math.round(b.getBoundingClientRect().top))).size))
      .toBe(1)
    expect(await apercu.locator('.depart-actions:not(.apercu-fermer) button').count()).toBe(2)
    // Tout l'aperçu tient dans la carte, sans défiler en lui-même.
    expect(await apercu.evaluate((a) => a.scrollHeight <= a.clientHeight)).toBe(true)
  })
}
