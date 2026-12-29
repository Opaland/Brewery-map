import { expect, test } from './position'
import { ADRESSE_LOCALE } from '../../outils/port'
import { sansTuiles, versLeCarnet } from './reseau'

/** S482 (#465, P6) — mes favoris en texte : adresses et liens, pour une messagerie. */
test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
  // Sans menu de partage, le texte part au presse-papiers : on garde ce qu'il reçoit.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: (texte: string) => {
          ;(window as unknown as { copie: string }).copie = texte
          return Promise.resolve()
        },
      },
      configurable: true,
    })
  })
  await page.goto('/')
})

test('sans favori, rien à partager', async ({ page }) => {
  await versLeCarnet(page)
  await expect(page.getByTestId('mon-carnet')).toBeVisible()
  await expect(page.getByTestId('favoris-texte')).toHaveCount(0)
})

test('deux favoris : le texte copié porte leurs noms, leurs liens et la mention, et aucune requête ne part', async ({ page }) => {
  const noms: string[] = []
  for (const rang of [0, 1]) {
    const ligne = page.locator('button.ligne').nth(rang)
    noms.push((await ligne.getAttribute('data-nom')) ?? '')
    await ligne.click()
    await page.getByTestId('bouton-favori').click()
    await page.locator('button.ligne').nth(rang).click()
  }
  await versLeCarnet(page)
  const bouton = page.getByTestId('favoris-texte')
  await expect(bouton).toBeVisible()
  const requetes: string[] = []
  page.on('request', (r) => requetes.push(r.url()))
  await bouton.click()
  await expect(page.getByTestId('favoris-texte-etat')).toHaveText('Liste copiée.')
  const copie = await page.evaluate(() => (window as unknown as { copie: string }).copie)
  const lignes = copie.split('\n')
  expect(lignes[0]).toBe('Mes brasseries favorites (Mousse de Poche)')
  expect(lignes.at(-1)).toBe('L’abus d’alcool est dangereux pour la santé, à consommer avec modération.')
  for (const nom of noms) {
    expect(lignes).toContain(nom)
    expect(lignes).toContain(`${ADRESSE_LOCALE}/#fiche=${encodeURIComponent(nom)}`)
  }
  // Rien du départ : ni son nom, ni une distance.
  expect(copie).not.toMatch(/Brignais \(départ|\bkm\b/)
  expect(requetes).toEqual([])
})

test('le menu de partage refuse (autre chose qu’une annulation) : le texte se replie sur la copie, et une seconde copie se redit', async ({ page }) => {
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'share', {
      value: () => Promise.reject(new DOMException('refusé', 'NotAllowedError')),
      configurable: true,
    })
  })
  const ligne = page.locator('button.ligne').first()
  await ligne.click()
  await page.getByTestId('bouton-favori').click()
  await page.locator('button.ligne').first().click()
  await versLeCarnet(page)
  const etat = page.getByTestId('favoris-texte-etat')
  await page.getByTestId('favoris-texte').click()
  await expect(etat).toHaveText('Liste copiée.')
  expect(await page.evaluate(() => (window as unknown as { copie: string }).copie)).toContain('#fiche=')
  // Second geste : un nouveau nœud, que la région vivante redit (S317).
  await etat.evaluate((e) => {
    ;(window as unknown as { redit: number }).redit = 0
    new MutationObserver((m) => {
      ;(window as unknown as { redit: number }).redit += m.length
    }).observe(e, { childList: true })
  })
  await page.getByTestId('favoris-texte').click()
  await expect.poll(() => page.evaluate(() => (window as unknown as { redit: number }).redit)).toBeGreaterThan(0)
  await expect(etat).toHaveText('Liste copiée.')
})

test('le menu de partage refermé : rien n’est dit, rien n’est copié', async ({ page }) => {
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'share', {
      value: () => Promise.reject(new DOMException('annulé', 'AbortError')),
      configurable: true,
    })
  })
  const ligne = page.locator('button.ligne').first()
  await ligne.click()
  await page.getByTestId('bouton-favori').click()
  await page.locator('button.ligne').first().click()
  await versLeCarnet(page)
  await page.getByTestId('favoris-texte').click()
  await expect(page.getByTestId('favoris-texte')).toBeVisible()
  await expect(page.getByTestId('favoris-texte-etat')).toHaveText('')
  expect(await page.evaluate(() => (window as unknown as { copie?: string }).copie)).toBeUndefined()
})

test('S795 : la tournée s’envoie en texte, sans requête, et l’écran le dit avant', async ({ page }) => {
  for (const rang of [0, 1]) {
    await page.locator('button.ligne').nth(rang).click()
    await page.getByTestId('bouton-favori').click()
    await page.locator('button.ligne').nth(rang).click()
  }
  await versLeCarnet(page)
  await expect(page.getByTestId('tournee-texte-aide')).toContainText('ni votre départ, ni l’ordre de la route')
  const requetes: string[] = []
  page.on('request', (r) => requetes.push(r.url()))
  await page.getByTestId('tournee-texte').click()
  await expect(page.getByTestId('tournee-texte-etat')).toHaveText('Liste copiée.')
  const copie = await page.evaluate(() => (window as unknown as { copie: string }).copie)
  expect(copie).toContain('Pensez au retour')
  expect(copie.match(/#fiche=/g)).toHaveLength(2)
  expect(requetes).toEqual([])
})
