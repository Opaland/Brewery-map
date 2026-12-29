import { expect, test } from './position'
import { ouvrirFiltres, sansTuiles } from './reseau'

/**
 * S400 (#347, D8) : « Boire sur place » et « Acheter » cochent en un geste
 * les catégories que leur nom désigne ; une case cochée a le bord à l'encre depuis
 * S454 (« L'étiquette »), sa pastille dit la catégorie, et la case elle-même
 * reste visible.
 */
const coches = async (page: import('@playwright/test').Page) => {
  const r: number[] = []
  for (const c of [0, 1, 2, 3, 4]) if (await page.getByTestId(`categorie-${String(c)}`).isChecked()) r.push(c)
  return r
}

test('S400 : « Boire sur place » puis « Acheter » cochent exactement leurs catégories', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await expect(page.locator('button.ligne').first()).toBeVisible()
  await ouvrirFiltres(page)
  const surPlace = page.getByTestId('raccourci-surPlace')
  const acheter = page.getByTestId('raccourci-acheter')
  await expect(surPlace).toHaveText('Boire sur place')
  await expect(surPlace).toHaveAttribute('aria-pressed', 'false')

  await surPlace.click()
  await expect.poll(() => coches(page)).toEqual([1, 4])
  await expect(surPlace).toHaveAttribute('aria-pressed', 'true')
  await expect(acheter).toHaveAttribute('aria-pressed', 'false')
  // La liste suit : aucune ligne d'une autre catégorie.
  await expect(page.locator('button.ligne .badge.cat-2, button.ligne .badge.cat-3, button.ligne .badge.cat-0')).toHaveCount(0)
  // Ce qui est laissé de côté se dit (persona Cédric) : les « À confirmer ».
  await expect(page.getByTestId('categories-sans-a-confirmer')).toBeVisible()

  await acheter.click()
  await expect.poll(() => coches(page)).toEqual([1, 2])
  await expect(acheter).toHaveAttribute('aria-pressed', 'true')
  await expect(surPlace).toHaveAttribute('aria-pressed', 'false')

  // Une case décochée à la main : plus aucun raccourci n'est actif.
  await page.getByTestId('categorie-2').uncheck()
  await expect(acheter).toHaveAttribute('aria-pressed', 'false')

  // Un second appui sur un raccourci actif rend toutes les catégories.
  await surPlace.click()
  await expect.poll(() => coches(page)).toEqual([1, 4])
  await surPlace.click()
  await expect.poll(() => coches(page)).toEqual([0, 1, 2, 3, 4])
  await expect(surPlace).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByTestId('categories-sans-a-confirmer')).toHaveCount(0)
})

test('S400, S454 : une case cochée a le bord à l’encre, sa pastille dit la catégorie, et sa case reste visible', async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await ouvrirFiltres(page)
  for (const c of [1, 4, 2, 3, 0]) {
    const caseCat = page.getByTestId(`categorie-${String(c)}`)
    await expect(caseCat).toBeChecked()
    const [bord, encre, peinte, jeton, defini] = await caseCat.evaluate((input, n) => {
      const label = input.closest('label') as HTMLElement
      const couleur = (valeur: string) => {
        const sonde = document.createElement('span')
        sonde.style.color = valeur
        label.appendChild(sonde)
        const lue = getComputedStyle(sonde).color
        sonde.remove()
        return lue
      }
      const pastille = getComputedStyle(label.querySelector('.pastille') as HTMLElement)
      // « À confirmer » est un anneau creux : sa couleur est celle de son trait.
      const peinte = n === 0 ? pastille.borderTopColor : pastille.backgroundColor
      const racine = getComputedStyle(document.documentElement).getPropertyValue(`--cat-${String(n)}`).trim()
      return [getComputedStyle(label).borderTopColor, couleur('var(--encre)'), peinte, couleur(`var(--cat-${String(n)})`), racine]
    }, c)
    // Un jeton absent ferait retomber la sonde sur la couleur du texte : le
    // jeton doit exister et différer de l'encre (revue adverse S400).
    expect(defini, `--cat-${String(c)} défini`).not.toBe('')
    expect(jeton, `catégorie ${String(c)}`).not.toBe(encre)
    // S454 : la sélection se dit à l'encre ; la pastille dit laquelle.
    expect(bord, `catégorie ${String(c)}`).toBe(encre)
    expect(peinte, `catégorie ${String(c)}`).toBe(jeton)
    // L'état coché se voit par la case elle-même, pas seulement par la couleur.
    expect(await caseCat.evaluate((e) => getComputedStyle(e).opacity !== '0' && e.getBoundingClientRect().width >= 16)).toBe(true)
  }
})

test.describe('en anglais', () => {
  test.use({ locale: 'en-US', langue: 'en' })
  test('S400 : « Drink on site » et « Buy »', async ({ page }) => {
    await sansTuiles(page)
    await page.goto('/')
    await ouvrirFiltres(page)
    await expect(page.getByTestId('raccourci-surPlace')).toHaveText('Drink on site')
    await expect(page.getByTestId('raccourci-acheter')).toHaveText('Buy')
  })
})
