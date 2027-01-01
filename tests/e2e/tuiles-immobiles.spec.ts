import { expect, test } from './position'

/** S816 (#367, reste de S398) : cocher une tuile ne déplace rien. */
for (const largeur of [320, 412, 1280]) {
  test(`favori et visite cochés : les tuiles gardent leur place, à ${String(largeur)} px`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 800 })
    await page.goto('/#fiche=Brasserie%20Georges')
    const favori = page.getByTestId('bouton-favori')
    await expect(favori).toBeVisible()
    const places = () =>
      page.locator('.fiche-actions > .fiche-tuile').evaluateAll((els) =>
        els.map((e) => {
          const r = e.getBoundingClientRect()
          // Par rapport à la rangée : la fiche défile pour montrer le bouton touché.
          const rangee = e.parentElement?.getBoundingClientRect()
          return [Math.round(r.x), Math.round(r.y - (rangee?.y ?? 0)), Math.round(r.width), Math.round(r.height)]
        }),
      )
    const avant = await places()
    await favori.click()
    await expect(favori).toHaveAttribute('data-fait', 'true')
    await page.getByTestId('bouton-visite').click()
    await expect(page.getByTestId('bouton-visite')).toHaveAttribute('data-fait', 'true')
    expect(await places()).toEqual(avant)
  })
}
