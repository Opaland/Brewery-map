import { readFileSync } from 'node:fs'
import { type Locator, type Page } from '@playwright/test'
import { expect, test } from './position'
import { sansTuiles } from './reseau'

/**
 * S399 (#343, D4) : la fiche commence par ses actions. Sur le trottoir, Hugo
 * trouve « Y aller », « Appeler » et le reste sans faire défiler.
 */
const NOM = 'Brasserie Georges' // un téléphone vérifié et un site (data/breweries.json)

async function ouvrir(page: Page, recherche: string, nom: string) {
  await sansTuiles(page)
  await page.goto('/')
  await page.getByTestId('recherche').fill(recherche)
  await page.locator(`button.ligne[data-nom="${nom}"]`).click()
  await expect(page.getByTestId('fiche')).toBeVisible()
}

/** Pour chaque élément : son centre est-il dans l'écran, et peint par lui ? */
const peints = (l: Locator) =>
  l.evaluateAll((els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect()
      const x = r.left + r.width / 2
      const y = r.top + r.height / 2
      if (y <= 0 || y >= window.innerHeight || x <= 0 || x >= window.innerWidth) return false
      const p = document.elementFromPoint(x, y)
      return p !== null && e.contains(p)
    }),
  )

test.describe('à 390 × 844', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('S399 : six actions en tête de fiche, dans l’ordre, peintes dans le premier écran', async ({ page }) => {
    await ouvrir(page, 'georges', NOM)
    const rangee = page.getByTestId('fiche-actions')
    await expect(rangee).toHaveAttribute('role', 'group')
    await expect(rangee).toHaveAccessibleName(`Actions pour ${NOM}`)
    const actions = rangee.locator(':scope > a, :scope > button')
    await expect(actions).toHaveText([
      /^Y aller/,
      /^Appeler le /,
      /^Site/,
      /^Ajouter à mes favoris/,
      /^J’y suis allé·e/,
      /^Partager/,
    ])
    // La rangée vient avant tout le reste de la fiche.
    expect(await page.getByTestId('fiche').evaluate((f) => f.querySelector('[data-testid="fiche-actions"]') === f.querySelector(':scope > :not(h3)'))).toBe(true)
    await expect.poll(() => peints(actions)).toEqual([true, true, true, true, true, true])
    // Et l'état du moment reste dans ce premier écran, sous les actions (revue Hugo S399).
    await expect.poll(() => peints(page.getByTestId('en-bref-maintenant'))).toEqual([true])
  })

  test('S399 : la catégorie n’est dite qu’une fois dans le premier écran de la fiche', async ({ page }) => {
    await ouvrir(page, 'georges', NOM)
    await expect(page.getByTestId('fiche-en-bref').getByTestId('en-bref-categorie')).toHaveCount(0)
    const ouverte = page.locator('li.ouverte')
    await expect(ouverte.getByText('Acheter et consommer sur place', { exact: false })).toHaveCount(1)
  })
})

test('S399 : « Y aller » mène à la partie Y aller, qui garde le choix de l’application', async ({ page }) => {
  await ouvrir(page, 'georges', NOM)
  const avant = await page.getByTestId('fiche-y-aller').locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('href')))
  await page.getByTestId('fiche-actions').getByRole('link', { name: /^Y aller/ }).click()
  await expect(page.getByTestId('fiche-y-aller-titre')).toBeFocused()
  // Focalisé, et peint dans l'écran (§1bis, revue adverse S399).
  await expect.poll(() => peints(page.getByTestId('fiche-y-aller-titre'))).toEqual([true])
  await expect(page.getByTestId('y-aller-confidentialite')).toBeVisible()
  // S410 (#379) : penser au retour, peint avant les liens d'itinéraire.
  const retour = page.getByTestId('y-aller-retour')
  await expect(retour).toHaveText('Pensez au retour : prévoyez qui conduit, ou prenez les transports.')
  await expect(retour).toBeInViewport()
  // Les deux positions dans la même image : lues l'une après l'autre pendant le
  // défilement animé, elles se croisaient (6 échecs sur 8, vu le 27/12).
  const ecart = await page.getByTestId('fiche-y-aller').evaluate((partie) => {
    const haut = (e: Element | null | undefined) => e?.getBoundingClientRect().top ?? NaN
    return haut(partie.querySelector('a')) - haut(document.querySelector('[data-testid="y-aller-retour"]'))
  })
  expect(ecart).toBeGreaterThan(0)
  const apres = await page.getByTestId('fiche-y-aller').locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('href')))
  expect(apres).toEqual(avant)
  expect(apres.length).toBeGreaterThan(1)
})

test('S405 (#374) : « En transports » change les liens, et rien d’autre que la destination ne part', async ({ page }) => {
  await ouvrir(page, 'georges', NOM)
  const partie = page.getByTestId('fiche-y-aller')
  const choix = partie.getByRole('combobox', { name: 'Trajet' })
  await choix.focus()
  await choix.selectOption({ label: 'En transports' })
  await expect(choix).toBeFocused()
  const google = partie.getByRole('link', { name: /^Google Maps/ })
  await expect(google).toHaveAttribute('href', /&travelmode=transit$/)
  expect([...new URL((await google.getAttribute('href')) ?? '').searchParams.keys()]).toEqual(['api', 'destination', 'travelmode'])
  await expect(partie.getByRole('link', { name: /^Waze/ })).toHaveCount(0)
  await expect(page.getByTestId('y-aller-confidentialite')).toHaveText('Le lien ne contient que la destination et le trajet choisi, pas votre position.')
})

test('S399 : rien en double, et la provenance dans un repli final', async ({ page }) => {
  await ouvrir(page, 'georges', NOM)
  const fiche = page.getByTestId('fiche')
  await expect(fiche.getByTestId('bouton-favori')).toHaveCount(1)
  await expect(fiche.getByTestId('bouton-visite')).toHaveCount(1)
  await expect(fiche.getByTestId('bouton-partager')).toHaveCount(1)
  await expect(fiche.locator('a[href^="tel:"]')).toHaveCount(1)
  await expect(fiche.getByRole('link', { name: /^Site de la brasserie/ })).toHaveCount(1)
  const repli = page.getByTestId('fiche-repli-final')
  await expect(repli.locator('summary')).toHaveText('D’où vient cette fiche, la signaler, l’imprimer')
  await expect(repli).not.toHaveAttribute('open')
  // La confiance reste à la vue, hors du repli fermé (revue adverse S399).
  // Amenée dans l'écran d'abord : sa hauteur dépend de l'heure (« Maintenant »,
  // horaires du jour), le premier écran n'est pas ce qu'on prouve ici.
  const confiance = fiche.getByTestId('fiche-confiance')
  await confiance.evaluate((e) => {
    e.scrollIntoView({ block: 'center' })
  })
  await expect.poll(() => peints(confiance)).toEqual([true])
  await expect(repli.getByTestId('fiche-confiance')).toHaveCount(0)
  for (const id of ['fiche-provenance', 'fiche-signaler', 'imprimer-affichette']) {
    await expect(repli.getByTestId(id)).toHaveCount(1)
  }
})

test('S399 : sans téléphone ni site, ni « Appeler » ni « Site »', async ({ page }) => {
  await ouvrir(page, 'oullins', "Bulles d'Orge")
  const actions = page.getByTestId('fiche-actions').locator(':scope > a, :scope > button')
  await expect(actions).toHaveText([/^Y aller/, /^Ajouter à mes favoris/, /^J’y suis allé·e/, /^Partager/])
})

test.describe('en anglais', () => {
  test.use({ locale: 'en-US' })
  test('S399 : the same actions', async ({ page }) => {
    await ouvrir(page, 'georges', NOM)
    await expect(page.getByTestId('fiche-actions')).toHaveAccessibleName(`Actions for ${NOM}`)
    await expect(page.getByTestId('fiche-actions').locator(':scope > a, :scope > button')).toHaveText([
      /^Get there/,
      /^Call /,
      /^Website/,
      /^Add to my favourites/,
      /^I’ve been/,
      /^Share/,
    ])
    // S410 (revue adverse) : la phrase du retour est affichée traduite, pas seulement traduisible.
    await expect(page.getByTestId('y-aller-retour')).toHaveText('Plan your way back: decide who drives, or go by public transport.')
  })
})

test('S500 (#412) : une fiche « À confirmer » invite la brasserie à la compléter, sans rien déplier', async ({ page }) => {
  const fiches = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as { n: string; cat: number; d: string; fermee?: unknown }[]
  const aConfirmer = fiches.find((b) => b.cat === 0 && b.fermee === undefined && b.d === '69')
  expect(aConfirmer).toBeDefined()
  if (aConfirmer === undefined) return
  await ouvrir(page, aConfirmer.n, aConfirmer.n)
  // Le repli final reste fermé : l'invitation est dehors.
  await expect(page.getByTestId('fiche-repli-final')).not.toHaveAttribute('open', '')
  const lien = page.getByTestId('fiche-inviter')
  await lien.scrollIntoViewIfNeeded()
  await expect.poll(async () => (await peints(lien))[0]).toBe(true)
  await expect(page.getByTestId('fiche-invitation')).toContainText('Vous êtes cette brasserie ?')
  const url = new URL((await lien.getAttribute('href')) ?? '')
  expect(url.origin + url.pathname).toBe('https://github.com/Opaland/Brewery-map/issues/new')
  expect(url.searchParams.get('title')).toContain(aConfirmer.n)
  expect(url.searchParams.get('body')).toContain('- Bières : ')
  expect(url.searchParams.get('body')).toContain('- Téléphone : ')
})

test('S500 : une fiche établie n’a pas d’invitation', async ({ page }) => {
  await ouvrir(page, 'georges', NOM)
  await expect(page.getByTestId('fiche-confiance')).toBeVisible()
  await expect(page.getByTestId('fiche-invitation')).toHaveCount(0)
})
