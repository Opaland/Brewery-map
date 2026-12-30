import AxeBuilder from '@axe-core/playwright'
import { attendreGarde } from './garde'
import { expect, test } from './position'
import { attendreSuite, avecTuiles, ouvrirFiltres, ouvrirGardes, sansTuiles, versLaCarte, versLeCarnet } from './reseau'
import type { Locator, Page } from '@playwright/test'

/**
 * S495 (#342, D3) : sur téléphone, une barre du bas Liste · Carte · Mon
 * carnet, un écran à la fois ; le carnet a son écran. « Peint » se demande à
 * `elementFromPoint` (CLAUDE.md §1bis), pas à `toBeVisible`.
 */
test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
  await page.goto('about:blank')
  await page.goto('/')
  await expect(page.locator('button.ligne').first()).toBeVisible()
})

/** L'élément est-il peint en son centre, dans l'écran ? */
const peint = (cible: Locator) =>
  cible.evaluate((e) => {
    const r = e.getBoundingClientRect()
    if (r.width === 0 || r.height === 0) return false
    const x = r.left + r.width / 2
    const y = Math.min(Math.max(r.top + Math.min(r.height / 2, 20), 0), window.innerHeight - 1)
    const vu = document.elementFromPoint(x, y)
    return vu !== null && (e === vu || e.contains(vu))
  })

const ecran = (page: Page) => page.locator('.page').getAttribute('data-ecran')

test('CA1 : trois entrées, celle de l’écran montré porte aria-current, chacune à un geste', async ({ page }) => {
  const barre = page.getByRole('navigation', { name: 'Écrans' })
  await expect(barre.getByRole('button')).toHaveText(['Liste', 'Carte', 'Mon carnet'])
  await expect(page.getByTestId('ecran-liste')).toHaveAttribute('aria-current', 'page')
  // La barre est peinte au bas de l'écran, sans défiler.
  await expect.poll(() => peint(page.getByTestId('ecran-carte'))).toBe(true)
  const bas = await barre.evaluate((b) => Math.round(window.innerHeight - b.getBoundingClientRect().bottom))
  expect(bas).toBe(0)
  for (const nom of ['carte', 'carnet', 'liste'] as const) {
    await page.getByTestId(`ecran-${nom}`).click()
    await expect(page.getByTestId(`ecran-${nom}`)).toHaveAttribute('aria-current', 'page')
    await expect(page.locator('.barre-ecrans [aria-current="page"]')).toHaveCount(1)
    expect(await ecran(page)).toBe(nom)
  }
})

test('CA2 : « Carte » montre la carte seule ; « Liste » ramène la liste où on l’avait laissée', async ({ page }) => {
  // La carte n'est pas chargée tant qu'on n'y va pas.
  await expect(page.getByTestId('carte')).toHaveCount(0)
  await page.locator('button.ligne').nth(6).scrollIntoViewIfNeeded()
  await page.evaluate(() => {
    window.scrollBy(0, 300)
  })
  const avant = await page.evaluate(() => Math.round(window.scrollY))
  expect(avant).toBeGreaterThan(300)
  await versLaCarte(page)
  await expect.poll(() => peint(page.getByTestId('carte'))).toBe(true)
  await expect.poll(() => peint(page.locator('button.ligne').first())).toBe(false)
  await expect.poll(() => peint(page.getByTestId('recherche'))).toBe(false)
  await expect(page.locator('.filtres')).toBeHidden()
  await expect(page.locator('.liste-conteneur')).toBeHidden()
  // La carte tient dans l'écran, au-dessus de la barre : rien à faire défiler pour la voir entière.
  const cadre = await page.getByTestId('carte').evaluate((c) => {
    const r = c.getBoundingClientRect()
    const barre = document.querySelector('.barre-ecrans')?.getBoundingClientRect().top ?? 0
    return { haut: Math.round(r.top), bas: Math.round(r.bottom), barre: Math.round(barre) }
  })
  expect(cadre.haut).toBeGreaterThanOrEqual(0)
  expect(cadre.bas).toBeLessThanOrEqual(cadre.barre)
  await page.getByTestId('ecran-liste').click()
  await expect(page.locator('.carte-conteneur')).toBeHidden()
  await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBe(avant)
})

test('CA3 : le carnet vide dit comment le remplir ; rempli, il dit favori, visite et note en entier', async ({ page }) => {
  await attendreSuite(page)
  await versLeCarnet(page)
  await expect(page.getByTestId('carnet-vide')).toContainText('Votre carnet est vide')
  await expect(page.getByTestId('carnet-entree')).toHaveCount(0)
  await page.getByTestId('ecran-liste').click()
  const lignes = page.locator('button.ligne')
  const a = (await lignes.nth(0).getAttribute('data-nom')) ?? ''
  const b = (await lignes.nth(1).getAttribute('data-nom')) ?? ''
  await lignes.nth(0).click()
  await page.getByTestId('bouton-favori').click()
  await page.getByTestId('bouton-visite').click()
  await page.locator(`button.ligne[data-nom="${b}"]`).click()
  const note = 'La blonde en terrasse, très bien.\nRevenir un samedi : le bar ouvre à 17 h, la boutique ferme plus tôt.'
  await page.getByTestId('ma-note').fill(note)
  await page.getByTestId('ma-note').blur()
  await versLeCarnet(page)
  const entrees = page.getByTestId('carnet-entree')
  await expect(entrees).toHaveCount(2)
  const deA = entrees.filter({ has: page.getByRole('heading', { name: a, exact: true }) })
  await expect(deA.getByTestId('carnet-favori')).toHaveText(/Favori/)
  await expect(deA.getByTestId('carnet-visite')).toHaveText(/Visitée le \d/)
  await expect(deA.getByTestId('carnet-note')).toHaveCount(0)
  const deB = entrees.filter({ has: page.getByRole('heading', { name: b, exact: true }) })
  await expect(deB.getByTestId('carnet-favori')).toHaveCount(0)
  // La note en entier, peinte : ni coupée, ni écrêtée (§1bis).
  const peinte = deB.getByTestId('carnet-note')
  await expect(peinte).toContainText('la boutique ferme plus tôt.')
  expect(await peinte.evaluate((p) => p.scrollHeight <= p.clientHeight + 1 && p.scrollWidth <= p.clientWidth + 1)).toBe(true)
  await expect(page.getByTestId('carnet-vide')).toHaveCount(0)
})

test('CA4 : « Voir la fiche » ouvre la fiche dans la liste, même hors du rayon, même cachée par un filtre', async ({ page }) => {
  await attendreSuite(page)
  // Une brasserie loin de Brignais, mise en favori par la recherche.
  await page.getByTestId('recherche').fill('Quimper')
  const loin = page.locator('button.ligne').first()
  await expect(loin).toContainText('Quimper')
  const nom = (await loin.getAttribute('data-nom')) ?? ''
  await loin.click()
  await page.getByTestId('bouton-favori').click()
  await page.getByTestId('recherche').fill('')
  await expect(page.locator(`button.ligne[data-nom="${nom}"]`)).toHaveCount(0)
  // Un filtre qui la cacherait de toute façon.
  await ouvrirFiltres(page)
  await page.getByTestId('pas-visitees').check()
  await page.locator(`button.ligne`).first().click()
  await page.getByTestId('recherche').fill(nom)
  await page.locator(`button.ligne[data-nom="${nom}"]`).click()
  await page.getByTestId('bouton-visite').click()
  await page.getByTestId('recherche').fill('')
  await versLeCarnet(page)
  await page.getByRole('button', { name: `Voir la fiche de ${nom}` }).click()
  expect(await ecran(page)).toBe('liste')
  const ligne = page.locator(`button.ligne[data-nom="${nom}"]`)
  await expect(ligne).toHaveAttribute('aria-expanded', 'true')
  await expect(ligne).toBeFocused()
  await expect.poll(() => peint(page.getByTestId('fiche'))).toBe(true)
  // La recherche et le filtre n'ont pas changé ; l'écran dit pourquoi la liste est courte (#522).
  await expect(page.getByTestId('pas-visitees')).toBeChecked()
  await expect(page.getByTestId('recherche')).toHaveValue('')
  await expect(page.getByTestId('compte')).toHaveText('Une seule fiche, ouverte depuis votre carnet.')
  // Un « retour » referme la fiche, sur le carnet ; un second mène à la liste, dans l'application.
  await page.goBack()
  await expect(page.getByTestId('fiche')).toHaveCount(0)
  expect(await ecran(page)).toBe('carnet')
  await page.goBack()
  await expect(page.getByTestId('ecran-liste')).toHaveAttribute('aria-current', 'page')
  expect(page.url().startsWith('http://localhost')).toBe(true)
})

test('CA5 : tournée, partage, sauvegarde et effacement sont dans le carnet ; « Plus de filtres » ne garde que des filtres', async ({ page }) => {
  await attendreSuite(page)
  for (const i of [0, 1]) {
    await page.locator('button.ligne').nth(i).click()
    await page.getByTestId('bouton-favori').click()
  }
  await ouvrirFiltres(page)
  const repli = page.getByTestId('plus-de-filtres')
  for (const id of ['tournee', 'favoris-texte', 'stockage-details', 'tout-effacer', 'sauvegarde']) await expect(repli.getByTestId(id)).toHaveCount(0)
  // Rien d'autre que des cases, des boutons radio, une liste et leurs aides.
  expect(await repli.locator('a[href], input[type="file"]').count()).toBe(0)
  for (const id of ['favoris-seulement', 'pas-visitees', 'carnet-seulement']) await expect(repli.getByTestId(id)).toHaveCount(1)
  await versLeCarnet(page)
  const carnet = page.getByTestId('mon-carnet')
  await carnet.getByTestId('tournee-lien').scrollIntoViewIfNeeded()
  await expect.poll(() => peint(carnet.getByTestId('tournee-lien'))).toBe(true)
  await expect(carnet.getByTestId('favoris-texte')).toBeVisible()
  await carnet.getByTestId('stockage-details').locator('summary').click()
  await expect(carnet.getByTestId('tout-effacer')).toBeVisible()
  await expect(carnet.getByTestId('sauvegarde')).toBeVisible()
  // L'effacement vide le carnet sous les yeux.
  await carnet.getByTestId('tout-effacer').click()
  await carnet.getByTestId('confirmer-effacer').click()
  await expect(page.getByTestId('carnet-entree')).toHaveCount(0)
  // Le départ part aussi : « Par où commencer ? » (S488), et ce qu'on choisit ouvre la liste, pas le carnet.
  await page.getByTestId('partir-de-brignais').click()
  expect(await ecran(page)).toBe('liste')
  await versLeCarnet(page)
  await expect(page.getByTestId('carnet-vide')).toBeVisible()
})

test('CA6 : « Voir la fiche » sur la carte ramène à la liste, fiche ouverte, et un seul « retour » la referme', async ({ page }) => {
  await page.getByTestId('recherche').fill('oullins')
  await versLaCarte(page)
  await page.getByTestId('carte').locator('.marqueur:not(.marqueur-groupe)').click()
  await page.getByTestId('apercu-voir-fiche').click()
  expect(await ecran(page)).toBe('liste')
  const ligne = page.locator('button.ligne[data-nom="Bulles d\'Orge"]')
  await expect(ligne).toHaveAttribute('aria-expanded', 'true')
  await expect(ligne).toBeFocused()
  await expect.poll(() => peint(page.getByTestId('fiche'))).toBe(true)
  await page.goBack()
  await expect(page.getByTestId('fiche')).toHaveCount(0)
  expect(await ecran(page)).toBe('liste')
  expect(page.url().startsWith('http://localhost')).toBe(true)
})

test('CA7 : « retour » depuis la carte ou le carnet ramène à la liste sans quitter l’application', async ({ page }) => {
  await page.getByTestId('ecran-carte').click()
  expect(await ecran(page)).toBe('carte')
  await page.goBack()
  await expect(page.getByTestId('ecran-liste')).toHaveAttribute('aria-current', 'page')
  expect(page.url().startsWith('http://localhost')).toBe(true)
  // De la carte au carnet, puis un seul « retour » : la liste, pas la carte.
  await page.getByTestId('ecran-carte').click()
  await page.getByTestId('ecran-carnet').click()
  await page.goBack()
  await expect(page.getByTestId('ecran-liste')).toHaveAttribute('aria-current', 'page')
  expect(page.url().startsWith('http://localhost')).toBe(true)
  // Revenir à la liste par la barre ne laisse pas d'entrée derrière : « retour » quitte alors.
  await page.getByTestId('ecran-carnet').click()
  await page.getByTestId('ecran-liste').click()
  await expect(page.getByTestId('ecran-liste')).toHaveAttribute('aria-current', 'page')
  await page.goBack()
  await expect.poll(() => page.url()).toBe('about:blank')
})

test('CA7 : rechargée sur le carnet, la page y revient ; « retour » ramène à la liste, puis quitte', async ({ page }) => {
  await page.getByTestId('ecran-carnet').click()
  await page.reload()
  await expect(page.getByTestId('ecran-carnet')).toHaveAttribute('aria-current', 'page')
  await expect.poll(() => peint(page.locator('#titre-carnet'))).toBe(true)
  await page.goBack()
  await expect(page.getByTestId('ecran-liste')).toHaveAttribute('aria-current', 'page')
  await expect.poll(() => peint(page.locator('button.ligne').first())).toBe(true)
  await page.goBack()
  await expect.poll(() => page.url()).toBe('about:blank')
})

test('CA8 : sur ordinateur, pas de barre ; liste, carte et carnet sont dans la page', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(page.getByTestId('barre-ecrans')).toHaveCount(0)
  expect(await ecran(page)).toBeNull()
  await expect(page.locator('.liste-conteneur')).toBeVisible()
  await expect(page.locator('.carte-conteneur')).toBeVisible()
  await expect(page.getByTestId('mon-carnet')).toBeVisible()
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--hauteur-ecrans'))).toBe('0px')
  // Revenu sous 900 px (tablette tournée), la barre revient sur la liste.
  await page.setViewportSize({ width: 412, height: 839 })
  await expect(page.getByTestId('ecran-liste')).toHaveAttribute('aria-current', 'page')
})

test('CA9 : changer d’écran porte le focus sur son titre ; au clavier, la barre vient après l’en-tête', async ({ page }) => {
  await page.getByTestId('ecran-carnet').focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('#titre-carnet')).toBeFocused()
  await page.getByTestId('ecran-carte').focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('#titre-carte')).toBeFocused()
  await page.getByTestId('ecran-liste').focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('#titre-liste')).toBeFocused()
  // Dans l'ordre du document, la barre précède le contenu : on l'atteint sans traverser la liste.
  expect(
    await page.evaluate(() => {
      const barre = document.querySelector('.barre-ecrans')
      const main = document.querySelector('main')
      return barre !== null && main !== null && (barre.compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
    }),
  ).toBe(true)
})

test('CA9 : rien ne passe sous la barre : la dernière ligne et le pied se lisent au-dessus', async ({ page }) => {
  // La suite des fiches allonge la page : arrivée après le défilement, le pied n'y est plus.
  await attendreSuite(page)
  await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight)
  })
  const mesure = await page.evaluate(() => {
    const barre = document.querySelector('.barre-ecrans')?.getBoundingClientRect().top ?? 0
    const pied = document.querySelector('.pied')?.getBoundingClientRect().bottom ?? 0
    return { barre: Math.round(barre), pied: Math.round(pied) }
  })
  expect(mesure.pied).toBeLessThanOrEqual(mesure.barre)
  // Le compte collé reste au-dessus de la barre, pas dessous.
  await page.evaluate(() => {
    window.scrollTo(0, 400)
  })
  await expect.poll(() => peint(page.getByTestId('compte'))).toBe(true)
  const compte = await page.evaluate(() => {
    const c = document.querySelector('.barre-compte')?.getBoundingClientRect().bottom ?? 0
    const b = document.querySelector('.barre-ecrans')?.getBoundingClientRect().top ?? 0
    return Math.round(c) <= Math.round(b)
  })
  expect(compte).toBe(true)
})

for (const nom of ['carte', 'carnet'] as const) {
  test(`CA9 : axe ne trouve rien sur l’écran « ${nom} »`, async ({ page }) => {
    await attendreSuite(page)
    await page.locator('button.ligne').first().click()
    await page.getByTestId('bouton-favori').click()
    if (nom === 'carte') await versLaCarte(page)
    else await versLeCarnet(page)
    const resultat = await new AxeBuilder({ page }).analyze()
    expect(resultat.violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
  })
}

test('CA1 : à 320 px et texte à 200 %, les trois libellés restent peints en entier, sans débordement', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
  })
  for (const nom of ['liste', 'carte', 'carnet'] as const) {
    const bouton = page.getByTestId(`ecran-${nom}`)
    await expect.poll(() => peint(bouton)).toBe(true)
    expect(await bouton.evaluate((b) => b.scrollWidth <= b.clientWidth + 1 && b.scrollHeight <= b.clientHeight + 1)).toBe(true)
  }
  // Comparée à la largeur posée, pas à `innerWidth`, qui s'élargit au contenu (§1bis).
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  // La barre ne mange pas l'écran : elle reste sous le quart.
  const part = await page.getByTestId('barre-ecrans').evaluate((b) => b.getBoundingClientRect().height / window.innerHeight)
  expect(part).toBeLessThan(0.25)
})

// Revue des tests S495 : à 320 px et 200 % de texte, le compte (145 px) et la
// barre des écrans (111 px) couvraient 40 % de l'écran, et la carte passait à
// moitié sous le compte : le seuil de décollement ne comptait que le compte.
test('CA9 : à 320 px et 200 % de texte, le compte se décolle et la carte se voit au-dessus de la barre', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
  await versLaCarte(page)
  await expect(page.locator('.barre-compte')).toHaveAttribute('data-decollee', '')
  await page.getByTestId('carte').evaluate((c) => {
    c.scrollIntoView({ block: 'start' })
  })
  // Le milieu de la carte est peint par la carte, pas par une barre.
  await expect.poll(() => peint(page.getByTestId('carte'))).toBe(true)
  const libre = await page.evaluate(() => {
    const c = document.querySelector('[data-testid="carte"]')?.getBoundingClientRect()
    const b = document.querySelector('.barre-ecrans')?.getBoundingClientRect()
    if (c === undefined || b === undefined) return 0
    return Math.round(Math.min(c.bottom, b.top) - Math.max(c.top, 0))
  })
  // Au moins la hauteur minimale de la carte sur cet écran (200 px), au-dessus de la barre des écrans.
  expect(libre).toBeGreaterThanOrEqual(200)
})

// ── Revue adverse et revue de design de S495 ─────────────────────────────

test('CA6 : une fiche déjà ouverte, rouverte depuis la carte, se referme au premier « retour »', async ({ page }) => {
  await page.getByTestId('recherche').fill('oullins')
  const ligne = page.locator('button.ligne[data-nom="Bulles d\'Orge"]')
  await ligne.click()
  await expect(page.getByTestId('fiche')).toBeVisible()
  await versLaCarte(page)
  await page.getByTestId('carte').locator('.marqueur:not(.marqueur-groupe)').click()
  await page.getByTestId('apercu-voir-fiche').click()
  await expect(ligne).toHaveAttribute('aria-expanded', 'true')
  await page.goBack()
  await expect(page.getByTestId('fiche')).toHaveCount(0)
  expect(await ecran(page)).toBe('liste')
  expect(page.url().startsWith('http://localhost')).toBe(true)
  // Et il ne reste pas d'entrée derrière : le suivant quitte.
  await page.goBack()
  await expect.poll(() => page.url()).toBe('about:blank')
})

test('CA7 : fiche ouverte, la carte puis « Liste » la retrouvent ouverte, et un seul « retour » la referme', async ({ page }) => {
  const ligne = page.locator('button.ligne').first()
  await ligne.click()
  await expect(page.getByTestId('fiche')).toBeVisible()
  await versLaCarte(page)
  await page.getByTestId('ecran-liste').click()
  await expect(ligne).toHaveAttribute('aria-expanded', 'true')
  await page.goBack()
  await expect(page.getByTestId('fiche')).toHaveCount(0)
  expect(await ecran(page)).toBe('liste')
  expect(page.url().startsWith('http://localhost')).toBe(true)
})

test('CA7 : Échap sur la carte referme la fiche restée dans la liste, sans quitter la carte ni la rouvrir au retour', async ({ page }) => {
  await page.locator('button.ligne').first().click()
  await expect(page.getByTestId('fiche')).toBeVisible()
  await versLaCarte(page)
  await expect.poll(() => page.evaluate(() => JSON.stringify(window.history.state))).toContain('"fiche"')
  // Le focus hors de tout champ, comme après un toucher dans le vide.
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  })
  await page.keyboard.press('Escape')
  await expect.poll(() => page.evaluate(() => JSON.stringify(window.history.state))).toBe('{"ecran":"carte"}')
  expect(await ecran(page)).toBe('carte')
  await page.goBack()
  await expect(page.getByTestId('ecran-liste')).toHaveAttribute('aria-current', 'page')
  await expect(page.getByTestId('fiche')).toHaveCount(0)
})

test('CA2 : d’un écran à l’autre par la barre, chacun retrouve son défilement', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 480 })
  await attendreSuite(page)
  for (const i of [0, 1, 2]) {
    await page.locator('button.ligne').nth(i).click()
    await page.getByTestId('bouton-favori').click()
  }
  await versLeCarnet(page)
  await page.evaluate(() => {
    window.scrollTo(0, 240)
  })
  await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBe(240)
  // Du carnet à la carte, l'entrée d'historique est remplacée : le
  // navigateur ne rend rien de lui-même, c'est l'application qui le fait.
  await page.getByTestId('ecran-carte').click()
  await expect(page.getByTestId('ecran-carte')).toHaveAttribute('aria-current', 'page')
  await page.getByTestId('ecran-carnet').click()
  await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBe(240)
})

test('CA2 : défiler aussitôt l’écran changé n’est pas défait à l’image suivante (S734)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 480 })
  await attendreSuite(page)
  for (const i of [0, 1, 2]) {
    await page.locator('button.ligne').nth(i).click()
    await page.getByTestId('bouton-favori').click()
  }
  // Carte puis carnet : l'écran change pendant le geste, sans recul d'historique.
  await page.getByTestId('ecran-carte').click()
  await expect(page.getByTestId('ecran-carte')).toHaveAttribute('aria-current', 'page')
  const y = await page.evaluate(async () => {
    document.querySelector<HTMLElement>('[data-testid="ecran-carnet"]')?.click()
    // L'écran se pose dans la microtâche qui suit ; le défilement vient après, avant toute image.
    await Promise.resolve()
    window.scrollTo(0, 240)
    return new Promise<number>((fini) => {
      requestAnimationFrame(() => requestAnimationFrame(() => { fini(Math.round(window.scrollY)) }))
    })
  })
  expect(y).toBe(240)
})

test('CA5 : sur le carnet, l’effacement est dit à l’écran et la région d’annonce reste dans l’arbre', async ({ page }) => {
  await page.locator('button.ligne').first().click()
  await page.getByTestId('bouton-favori').click()
  await versLeCarnet(page)
  // Sans annonce, le compte de la liste ne se montre pas, mais sa région existe pour les lecteurs d'écran.
  const region = page.getByTestId('compte')
  await expect.poll(() => region.evaluate((c) => getComputedStyle(c.parentElement ?? c).display)).not.toBe('none')
  await expect.poll(() => page.locator('.compte-nombre').evaluate((c) => c.getBoundingClientRect().height)).toBe(0)
  await page.evaluate(() => {
    window.scrollTo(0, 0)
  })
  await page.getByTestId('stockage-details').locator('summary').click()
  await page.getByTestId('tout-effacer').click()
  await page.getByTestId('confirmer-effacer').click()
  const annonce = page.getByTestId('annonce')
  await expect(annonce).toContainText('effacés de cet appareil')
  // L'effacement ramène à « Par où commencer ? » (S488) ; la confirmation s'y lit sans défiler.
  await expect.poll(() => peint(page.getByTestId('annonce-accueil'))).toBe(true)
})

for (const largeur of [390, 320]) {
  test(`CA2 : à ${String(largeur)} px, la légende de la carte se lit en entier au-dessus du compte`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: largeur === 390 ? 844 : 568 })
    await avecTuiles(page)
    await versLaCarte(page)
    await expect(page.getByTestId('legende-carte')).toBeVisible()
    await expect
      .poll(() =>
        page.evaluate(() => {
          const l = document.querySelector('[data-testid="legende-carte"]')?.getBoundingClientRect()
          const c = document.querySelector('.barre-compte')?.getBoundingClientRect()
          const carte = document.querySelector('[data-testid="carte"]')?.getBoundingClientRect()
          if (l === undefined || c === undefined || carte === undefined) return 'absent'
          if (carte.height < 200) return `carte de ${String(Math.round(carte.height))} px`
          // 4 px de marge : WebKit pose la légende 4 px plus bas que Chromium (470 et 466, S789).
          return l.top >= 0 && Math.round(l.bottom) + 4 <= Math.round(c.top) ? 'lue' : `légende à ${String(Math.round(l.bottom))}, compte à ${String(Math.round(c.top))}`
        }),
      )
      .toBe('lue')
  })
}

test('CA8 : sur ordinateur, « Voir mon carnet » des filtres mène au carnet, focus sur son titre', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.getByTestId('vers-carnet').click()
  await expect(page.locator('#titre-carnet')).toBeFocused()
  await expect.poll(() => peint(page.locator('#titre-carnet'))).toBe(true)
  // Sur téléphone, la barre y mène : pas de second chemin.
  await page.setViewportSize({ width: 412, height: 839 })
  await expect(page.getByTestId('vers-carnet')).toHaveCount(0)
})

test('CA3 : le carnet vide mène à la liste par un bouton', async ({ page }) => {
  await attendreSuite(page)
  await versLeCarnet(page)
  await page.getByTestId('carnet-vers-liste').click()
  await expect(page.getByTestId('ecran-liste')).toHaveAttribute('aria-current', 'page')
  await expect(page.locator('#titre-liste')).toBeFocused()
})

for (const [geste, refermer] of [
  ['le geste « retour »', async (page: Page) => { await page.goBack() }],
  ['sa ligne touchée', async (page: Page) => { await page.locator('li.ouverte > .ligne').click() }],
  ['Échap', async (page: Page) => { await page.keyboard.press('Escape') }],
] as const) {
  for (const largeur of [412, 1280]) {
    test(`CA4 : une fiche du carnet refermée par ${geste} ramène au carnet, à ${String(largeur)} px`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: 839 })
      await attendreSuite(page)
      const ligne = page.locator('button.ligne').nth(9)
      await ligne.click()
      await page.getByTestId('bouton-favori').click()
      await ligne.click()
      // La liste laissée loin en bas.
      await page.evaluate(() => {
        window.scrollTo(0, document.documentElement.scrollHeight)
      })
      if (largeur < 900) await versLeCarnet(page)
      await page.getByTestId('carnet-voir').click()
      await expect(page.getByTestId('fiche')).toBeVisible()
      await refermer(page)
      await expect(page.getByTestId('fiche')).toHaveCount(0)
      await expect(page.getByTestId('revenir-carnet')).toHaveCount(0)
      await expect(page.locator('#titre-carnet')).toBeFocused()
      // Le navigateur rend un défilement après `popstate`, pas tout de suite.
      await page.waitForTimeout(500)
      // Rouge deux fois en CI, jamais ici (29/12) : le message dit où est le titre.
      const place = await page.locator('#titre-carnet').evaluate((e) => `titre à ${String(Math.round(e.getBoundingClientRect().top))} px, défilement ${String(Math.round(window.scrollY))}, page de ${String(document.documentElement.scrollHeight)}`)
      expect(await peint(page.locator('#titre-carnet')), place).toBe(true)
    })
  }
}

test('CA7 : le geste « retour » porte le focus sur le titre de la liste', async ({ page }) => {
  await page.getByTestId('ecran-carnet').click()
  await expect(page.locator('#titre-carnet')).toBeFocused()
  await page.goBack()
  await expect(page.locator('#titre-liste')).toBeFocused()
})

test('CA3 : chaque entrée du carnet dit ce que la fiche établit de l’accueil', async ({ page }) => {
  await attendreSuite(page)
  const ligne = page.locator('button.ligne').first()
  const accueil = (await ligne.locator('.badge').first().innerText()).trim()
  await ligne.click()
  await page.getByTestId('bouton-favori').click()
  await versLeCarnet(page)
  expect(accueil).toMatch(/\S/)
  await expect(page.getByTestId('carnet-accueil')).toContainText(accueil.split('\n')[0] ?? '')
  await expect.poll(() => peint(page.getByTestId('carnet-accueil'))).toBe(true)
})

// #522 (personas Cédric et Inès) : voir une fiche défaisait la liste, et rien
// ne ramenait au carnet. Puis la revue adverse : rendre les filtres après coup
// rendait un état faux. La fiche est une vue ; les filtres ne bougent pas.

/** Une brasserie visitée, cachée par « pas encore visitées », et « lyon » cherché ; rend le nombre de lignes. */
async function listeFiltree(page: Page): Promise<number> {
  await attendreSuite(page)
  await page.locator('button.ligne').nth(3).click()
  await page.getByTestId('bouton-favori').click()
  await page.getByTestId('bouton-visite').click()
  await page.locator('button.ligne').nth(3).click()
  await page.getByTestId('recherche').fill('lyon')
  await ouvrirFiltres(page)
  await page.getByTestId('pas-visitees').check()
  const lignes = await page.locator('button.ligne').count()
  expect(lignes).toBeGreaterThan(1)
  return lignes
}
async function listeInchangee(page: Page, lignes: number): Promise<void> {
  await expect(page.getByTestId('fiche')).toHaveCount(0)
  await expect(page.getByTestId('recherche')).toHaveValue('lyon')
  await expect(page.getByTestId('pas-visitees')).toBeChecked()
  await expect(page.locator('button.ligne')).toHaveCount(lignes)
  await expect(page.getByTestId('revenir-carnet')).toHaveCount(0)
}

/**
 * Défile loin dans la liste, puis va au carnet, et rend la position quittée,
 * lue au moment du geste : celle que l'application doit rendre. Sur la CI du
 * 27/12, elle revient parfois 9 ou 18 px plus haut ; cause non trouvée, voir
 * le BACKLOG (« Position rendue au retour du carnet »).
 */
async function quitterLoin(page: Page): Promise<number> {
  await page.evaluate(() => {
    window.scrollTo(0, 700)
  })
  let y = -1
  await expect
    .poll(async () => {
      const avant = y
      y = await page.evaluate(() => new Promise<number>((r) => requestAnimationFrame(() => requestAnimationFrame(() => { r(Math.round(window.scrollY)) }))))
      return y > 600 && y === avant
    })
    .toBe(true)
  await page.evaluate(() => {
    document.addEventListener('click', () => { document.documentElement.dataset['quittee'] = String(Math.round(window.scrollY)) }, { capture: true, once: true })
  })
  await versLeCarnet(page)
  const quittee = Number(await page.evaluate(() => document.documentElement.dataset['quittee']))
  expect(quittee).toBeGreaterThan(600)
  return quittee
}

test('CA4 : une fiche ouverte depuis le carnet arrive sans animation, qui durait encore au retour', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 839 })
  await attendreSuite(page)
  const ligne = page.locator('button.ligne').nth(9)
  await ligne.click()
  await page.getByTestId('bouton-favori').click()
  await ligne.click()
  await page.evaluate(() => {
    const vus: string[] = []
    Object.assign(window, { arrivees: vus })
    const { scrollIntoView: defiler } = Element.prototype as unknown as { scrollIntoView: (o?: boolean | ScrollIntoViewOptions) => void }
    Element.prototype.scrollIntoView = new Proxy(defiler, {
      apply(avant, cible: Element, args: [(boolean | ScrollIntoViewOptions)?]) {
        const [o] = args
        if (cible.matches('li.ouverte')) vus.push(typeof o === 'object' ? (o.behavior ?? 'auto') : 'auto')
        Reflect.apply(avant, cible, args)
      },
    })
  })
  await page.getByTestId('carnet-voir').click()
  await expect(page.getByTestId('fiche')).toBeVisible()
  await expect.poll(() => page.evaluate(() => (window as unknown as { arrivees: string[] }).arrivees)).toEqual(['auto'])
})

// Le 29/12, la CI a vu le titre hors de l'écran : l'arrivée animée de la fiche,
// encore en cours, ajoutait son défilement au retour. Le délai est posé dans la
// page : 130 ms après le clic, l'animation dure encore (287 px d'écart mesurés).
test('CA4 : sur ordinateur, « retour » pendant l’arrivée de la fiche ramène quand même au titre du carnet', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 839 })
  await attendreSuite(page)
  const ligne = page.locator('button.ligne').nth(9)
  await ligne.click()
  await page.getByTestId('bouton-favori').click()
  await ligne.click()
  await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight)
    document.querySelector<HTMLElement>('[data-testid="carnet-voir"]')?.click()
    setTimeout(() => { history.back() }, 130)
  })
  await expect(page.locator('#titre-carnet')).toBeFocused()
  // L'animation finie, le titre est en haut de l'écran.
  await page.waitForTimeout(1000)
  expect(Math.abs(await page.locator('#titre-carnet').evaluate((e) => e.getBoundingClientRect().top))).toBeLessThan(5)
})

test('CA4 : « Revenir au carnet » ramène au carnet, et la liste est restée telle quelle', async ({ page }) => {
  const lignes = await listeFiltree(page)
  const quittee = await quitterLoin(page)
  await page.getByTestId('carnet-voir').click()
  await expect(page.getByTestId('fiche')).toBeVisible()
  await expect(page.locator('button.ligne')).toHaveCount(1)
  await page.getByTestId('revenir-carnet').click()
  expect(await ecran(page)).toBe('carnet')
  await expect(page.locator('#titre-carnet')).toBeFocused()
  await page.goBack()
  await expect(page.getByTestId('ecran-liste')).toHaveAttribute('aria-current', 'page')
  await listeInchangee(page, lignes)
  await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBe(quittee)
  // Et aucune entrée ne reste derrière.
  await page.goBack()
  await expect.poll(() => page.url()).toBe('about:blank')
})

test('CA4 : un pas de défilement en retard ne déplace pas la liste rendue (S733)', async ({ page }) => {
  await listeFiltree(page)
  const quittee = await quitterLoin(page)
  await page.getByTestId('carnet-voir').click()
  await expect(page.getByTestId('fiche')).toBeVisible()
  await page.getByTestId('revenir-carnet').click()
  await expect(page.locator('#titre-carnet')).toBeFocused()
  // Le pas vu sur la CI (682 au lieu de 700), rejoué à coup sûr : juste après la
  // pose, comme le reste d'un défilement animé, la page remonte de 18 px.
  await page.evaluate((y) => {
    const vrai = window.scrollTo.bind(window)
    let fait = false
    window.scrollTo = ((x: number, haut: number) => {
      vrai(x, haut)
      if (fait || haut !== y) return
      fait = true
      queueMicrotask(() => { vrai(0, y - 18) })
    }) as typeof window.scrollTo
  }, quittee)
  await page.goBack()
  await expect(page.getByTestId('ecran-liste')).toHaveAttribute('aria-current', 'page')
  await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBe(quittee)
})

for (const filtree of [false, true]) {
  test(`CA4 : « avance » vers une fiche du carnet ${filtree ? 'cachée par les filtres la rouvre' : 'la montre, sans reprendre la position de la liste'} (S733)`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await listeFiltree(page)
    if (!filtree) {
      await page.getByTestId('recherche').fill('')
      await page.getByTestId('pas-visitees').uncheck()
    }
    await quitterLoin(page)
    await page.getByTestId('carnet-voir').click()
    await expect(page.getByTestId('revenir-carnet')).toBeVisible()
    await page.goBack()
    await expect(page.locator('#titre-carnet')).toBeFocused()
    await page.goForward()
    // Un recul fautif, ou la position reposée, arrivent après la fiche : rien à attendre qui les annonce.
    await page.waitForTimeout(400)
    await expect(page.getByTestId('revenir-carnet')).toBeAttached()
    await expect
      .poll(() =>
        page.evaluate(() => {
          const r = document.querySelector('li.ouverte > .ligne')?.getBoundingClientRect()
          if (r === undefined) return false
          return document.elementFromPoint(r.x + r.width / 2, r.y + 8)?.closest('li.ouverte') != null
        }),
      )
      .toBe(true)
  })
}

for (const [geste, id] of [
  ['« Voir toute la liste »', 'rendre-la-liste'],
  ['« Liste » dans la barre', 'ecran-liste'],
] as const) {
  test(`CA4 : ${geste} rend la liste, ses filtres et son défilement`, async ({ page }) => {
    const lignes = await listeFiltree(page)
    const quittee = await quitterLoin(page)
    await page.getByTestId('carnet-voir').click()
    await expect(page.getByTestId('fiche')).toBeVisible()
    await page.getByTestId(id).click()
    await listeInchangee(page, lignes)
    await expect(page.locator('#titre-liste')).toBeFocused()
    // Le navigateur, ou une arrivée animée, peut encore déplacer la page après `popstate`.
    await page.waitForTimeout(400)
    expect(await page.evaluate(() => Math.round(window.scrollY))).toBe(quittee)
  })
}

test('CA4 : « Carte » depuis une fiche du carnet montre toute la carte ; la liste revient ensuite', async ({ page }) => {
  const lignes = await listeFiltree(page)
  await versLeCarnet(page)
  await page.getByTestId('carnet-voir').click()
  await expect(page.getByTestId('fiche')).toBeVisible()
  await page.getByTestId('ecran-carte').click()
  // Reculer est asynchrone : un écran posé trop tôt serait défait juste après.
  await page.waitForTimeout(400)
  expect(await ecran(page)).toBe('carte')
  await page.getByTestId('ecran-liste').click()
  expect(await ecran(page)).toBe('liste')
  await listeInchangee(page, lignes)
})

test('CA4 : une fiche du carnet, puis un rechargement : les filtres sont encore là', async ({ page }) => {
  await listeFiltree(page)
  await versLeCarnet(page)
  await page.getByTestId('carnet-voir').click()
  await expect(page.getByTestId('fiche')).toBeVisible()
  await page.reload()
  await attendreSuite(page)
  await expect(page.getByTestId('pas-visitees')).toBeChecked()
})

test('CA4 : tout effacer pendant qu’on lit une fiche du carnet ne laisse rien à rendre (ordinateur)', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await listeFiltree(page)
  await page.getByTestId('carnet-voir').click()
  await expect(page.getByTestId('revenir-carnet')).toBeVisible()
  await ouvrirGardes(page)
  await page.getByTestId('tout-effacer').click()
  await page.getByTestId('confirmer-effacer').click()
  await expect(page.getByTestId('annonce')).toContainText('effacés de cet appareil')
  await expect(page.getByTestId('revenir-carnet')).toHaveCount(0)
  // Et rien ne s'est réécrit derrière.
  await page.reload()
  await attendreSuite(page)
  await page.getByTestId('partir-de-brignais').click()
  await ouvrirFiltres(page)
  await expect(page.getByTestId('pas-visitees')).not.toBeChecked()
})

for (const [largeur, hauteur, texte] of [
  [320, 568, '100%'],
  [360, 640, '100%'],
  [375, 667, '100%'],
  [412, 839, '200%'],
] as const) {
  test(`CA4 : à ${String(largeur)} × ${String(hauteur)} et ${texte} de texte, « Revenir au carnet » se voit, fiche ouverte ou lue plus bas`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await attendreSuite(page)
    await page.addStyleTag({ content: `html { font-size: ${texte} }` })
    await page.locator('button.ligne').first().click()
    await page.getByTestId('bouton-favori').click()
    await versLeCarnet(page)
    await page.getByTestId('carnet-voir').click()
    await expect.poll(() => peint(page.getByTestId('revenir-carnet'))).toBe(true)
    // La ligne n'est pas cachée sous lui.
    await expect.poll(() => peint(page.locator('li.ouverte .ligne-nom'))).toBe(true)
    await page.evaluate(() => {
      window.scrollBy(0, 300)
    })
    await expect.poll(() => peint(page.getByTestId('revenir-carnet'))).toBe(true)
  })
}

test('CA4 : à 900 px, « Revenir au carnet » amène son titre à l’écran, sans l’aide de l’ancrage du navigateur', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 1200 })
  await attendreSuite(page)
  await page.addStyleTag({ content: '* { overflow-anchor: none !important }' })
  await page.locator('button.ligne').first().click()
  await page.getByTestId('bouton-favori').click()
  await page.getByTestId('carnet-voir').click()
  await page.getByTestId('revenir-carnet').click()
  await expect(page.locator('#titre-carnet')).toBeFocused()
  await expect(page.locator('#titre-carnet')).toBeInViewport()
})

for (const [largeur, hauteur] of [
  [320, 568],
  [1280, 800],
] as const) {
  test(`CA4 : à ${String(largeur)} px, « Voir la fiche » amène à l’écran une fiche déjà ouverte dans la liste`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await attendreSuite(page)
    const ligne = page.locator('button.ligne').nth(2)
    const nom = (await ligne.getAttribute('data-nom')) ?? ''
    await ligne.click()
    await page.getByTestId('bouton-favori').click()
    if (largeur < 900) await versLeCarnet(page)
    await page.getByTestId('carnet-voir').click()
    const ouverte = page.locator(`button.ligne[data-nom="${nom}"]`)
    await expect(ouverte).toBeFocused()
    await expect.poll(() => peint(ouverte)).toBe(true)
    await expect(ouverte).toBeInViewport({ ratio: 0.9 })
  })
}

// Revue adverse de la vue : une fiche déjà ouverte dans la liste, un lien dans
// l'adresse, plusieurs fiches de suite, la fenêtre réduite.
for (const [geste, faire, arrivee] of [
  ['« Revenir au carnet »', (page: Page) => page.getByTestId('revenir-carnet').click(), 'carnet'],
  ['« retour »', (page: Page) => page.goBack(), 'carnet'],
  ['« Carte »', (page: Page) => page.getByTestId('ecran-carte').click(), 'carte'],
] as const) {
  test(`CA4 : une autre fiche restée ouverte dans la liste, puis ${geste} : on arrive à l’écran « ${arrivee} »`, async ({ page }) => {
    await attendreSuite(page)
    const ligne = page.locator('button.ligne').nth(1)
    await ligne.click()
    await page.getByTestId('bouton-favori').click()
    // Une autre fiche, laissée ouverte.
    await page.locator('button.ligne').nth(4).click()
    await expect(page.getByTestId('fiche')).toHaveCount(1)
    await versLeCarnet(page)
    await page.getByTestId('carnet-voir').click()
    await expect(page.locator('button.ligne')).toHaveCount(1)
    await faire(page)
    // Reculer est asynchrone : un recul de trop ne se verrait qu'après coup.
    await page.waitForTimeout(500)
    expect(await ecran(page)).toBe(arrivee)
  })
}

test('CA4 : arrivé par un lien partagé, voir une fiche du carnet ne remet pas le lien dans la recherche', async ({ page }) => {
  await attendreSuite(page)
  const noms = await page.locator('button.ligne').evaluateAll((l) => l.slice(0, 2).map((b) => (b as HTMLElement).dataset.nom ?? ''))
  await page.locator('button.ligne').first().click()
  await page.getByTestId('bouton-favori').click()
  await attendreGarde(page, { favoris: [noms[0]] })
  await page.goto(`/#fiche=${encodeURIComponent(noms[1] ?? '')}`)
  await page.reload()
  await attendreSuite(page)
  await page.getByTestId('recherche').fill('lyon')
  await versLeCarnet(page)
  await page.getByTestId('carnet-voir').click()
  await expect(page.locator('button.ligne')).toHaveCount(1)
  await page.getByTestId('revenir-carnet').click()
  await expect(page.getByTestId('revenir-carnet')).toHaveCount(0)
  expect(await ecran(page)).toBe('carnet')
  await page.getByTestId('ecran-liste').click()
  await expect(page.getByTestId('recherche')).toHaveValue('lyon')
  await expect(page.getByTestId('fiche')).toHaveCount(0)
})

test('CA4 : sur ordinateur, trois fiches du carnet l’une après l’autre, puis un seul retour', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await attendreSuite(page)
  for (const i of [0, 1, 2]) {
    await page.locator('button.ligne').nth(i).click()
    await page.getByTestId('bouton-favori').click()
  }
  await page.locator('button.ligne').nth(2).click()
  await expect(page.getByTestId('fiche')).toHaveCount(0)
  for (const i of [0, 1, 2]) {
    await page.getByTestId('carnet-voir').nth(i).click()
    await expect(page.locator('button.ligne')).toHaveCount(1)
  }
  await page.getByTestId('revenir-carnet').click()
  await expect(page.getByTestId('revenir-carnet')).toHaveCount(0)
  await expect(page.getByTestId('fiche')).toHaveCount(0)
  await expect(page.locator('#titre-carnet')).toBeFocused()
})

test('CA4 : fenêtre réduite sous 900 px pendant la vue : « Revenir au carnet » mène à son écran', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 800 })
  await attendreSuite(page)
  await page.locator('button.ligne').first().click()
  await page.getByTestId('bouton-favori').click()
  await page.getByTestId('carnet-voir').click()
  await page.setViewportSize({ width: 899, height: 800 })
  // La page suit sa largeur d'abord : le geste venait parfois avant, sous Safari (S629).
  await expect(page.getByTestId('barre-ecrans')).toBeVisible()
  await page.getByTestId('revenir-carnet').click()
  await expect(page.getByTestId('ecran-carnet')).toHaveAttribute('aria-current', 'page')
  await expect(page.locator('#titre-carnet')).toBeFocused()
})
