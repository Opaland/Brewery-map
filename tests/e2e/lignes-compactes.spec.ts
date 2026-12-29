import { readFileSync } from 'node:fs'
import { type Locator } from '@playwright/test'
import { expect, test } from './position'
import { ouvrirFiltres, sansTuiles } from './reseau'

/**
 * S486 (#472, choix de Cédric du 26/12 : « Raison courte seule ») : la
 * citation quitte la ligne pour la fiche ; la raison d'un « À confirmer »
 * reste sur la ligne, peinte sur deux lignes de texte (S798, #622) ; un filtre touché amène
 * la première ligne à l'écran.
 */
test.beforeEach(async ({ page }) => {
  // Un jeudi à 19 h à Paris : sans horloge, la ligne de Caribrew (ouverte le
  // jeudi soir) ne disait son état que certains jours, et la porte rougissait
  // la nuit du samedi (vu le 26/12 à 0 h 26, comme S349).
  await page.clock.setFixedTime(new Date('2026-10-22T17:00:00Z'))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await sansTuiles(page)
  // Samedi 17/10, 17 h à Paris : Caribrew accueille. Sans heure figée, le test
  // de la ligne « avec grille » rougissait du dimanche au mercredi, jours que
  // sa source ne dit pas (vu le 27/12 à 0 h 15, porte locale ; S349).
  await page.clock.setFixedTime(new Date('2026-10-17T15:00:00Z'))
  await page.goto('/')
  await expect(page.locator('button.ligne').first()).toBeVisible()
})

/** Ce qui est peint de la raison : son nombre de lignes de texte, et si elle est coupée. */
const lire = (ligne: Locator) =>
  ligne.locator('.ligne-note').evaluate((note) => ({
    lignes: Math.round(note.getBoundingClientRect().height / parseFloat(getComputedStyle(note).lineHeight)),
    coupee: note.scrollWidth > note.clientWidth + 1 || note.scrollHeight > note.clientHeight + 1,
  }))

/** Le point au milieu de l'élément est-il peint par lui, dans l'écran (§1bis) ? */
const peint = (cible: Locator) =>
  cible.evaluate((e) => {
    const r = e.getBoundingClientRect()
    const x = r.left + r.width / 2
    const y = r.top + r.height / 2
    if (y < 0 || y > window.innerHeight) return false
    const dessus = document.elementFromPoint(x, y)
    return dessus !== null && e.contains(dessus)
  })

test('CA1, CA2 : la citation n’est plus sur la ligne ; la fiche la dit en entier', async ({ page }) => {
  await page.getByTestId('recherche').fill('caribrew')
  const ligne = page.locator('button.ligne', { hasText: 'Caribrew' })
  await expect(ligne).toBeVisible()
  await expect(ligne.locator('.ligne-note')).toHaveCount(0)
  await expect(ligne).not.toContainText('Vente directe')
  await ligne.click()
  const dit = page.getByTestId('fiche-source-dit')
  await expect(dit.getByRole('heading', { name: 'Ce que dit la source' })).toBeVisible()
  // Entière : la note du fichier, du premier au dernier mot.
  const fichier = JSON.parse(readFileSync('data/breweries.json', 'utf8')) as { n: string; note: string }[]
  const note = fichier.find((b) => b.n === 'Caribrew')?.note ?? ''
  expect(note.length).toBeGreaterThan(60)
  const texte = page.getByTestId('fiche-source-texte')
  await expect(texte).toHaveText(note)
  await texte.scrollIntoViewIfNeeded()
  await expect.poll(() => peint(texte)).toBe(true)
  const coupee = await texte.evaluate((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1)
  expect(coupee).toBe(false)
  // Après les actions, avant « Y aller » et les mots du métier qu'elle explique.
  const ordre = await page.getByTestId('fiche').evaluate((f) => {
    const tous = [...f.querySelectorAll('*')]
    const rang = (e: Element | null) => (e === null ? undefined : tous.indexOf(e))
    return {
      dit: rang(f.querySelector('[data-testid="fiche-source-dit"]')),
      lexique: rang(f.querySelector('[data-testid="fiche-lexique"]')),
      yAller: rang(f.querySelector('[data-testid="fiche-y-aller-titre"]')),
    }
  })
  expect(ordre.dit).toBeLessThan(ordre.yAller ?? -1)
  if (ordre.lexique !== undefined) expect(ordre.dit).toBeLessThan(ordre.lexique)
})

test('une ligne sans grille dont la citation dit des heures renvoie à la fiche (Hugo)', async ({ page }) => {
  // Un samedi à 16 h à Paris : la grille de Caribrew ne dit rien du dimanche
  // au mercredi, et la ligne n'a alors aucun état à dire ; à l'heure réelle,
  // ce test rougissait ces jours-là (vu le dimanche 27/12 à 0 h 15).
  await page.clock.setFixedTime(new Date('2026-10-24T14:00:00Z'))
  await page.reload()
  await expect(page.locator('button.ligne').first()).toBeVisible()
  await page.getByTestId('recherche').fill('bière des loups')
  const loups = page.locator('button.ligne', { hasText: 'La Bière des Loups' })
  await expect(loups.getByTestId('ligne-horaires-en-fiche')).toHaveText('Horaires à lire dans la fiche')
  await expect(loups).toHaveAccessibleName(/, Horaires à lire dans la fiche ?, /)
  // Avec une grille, la ligne dit l'état : pas de renvoi.
  await page.getByTestId('recherche').fill('caribrew')
  const caribrew = page.locator('button.ligne', { hasText: 'Caribrew' })
  await expect(caribrew.getByTestId('ligne-ouvert')).toBeVisible()
  await expect(caribrew.getByTestId('ligne-horaires-en-fiche')).toHaveCount(0)
})

test('CA3 : la raison d’un « À confirmer » tient sur deux lignes de texte, entière dans le nom lu, puis ouverte et à l’impression', async ({ page }) => {
  // Une raison assez longue pour dépasser deux lignes sur un téléphone.
  const lignes = page.locator('button.ligne.cat-0')
  await expect(lignes.first()).toBeVisible()
  const n = await lignes.count()
  let longue: Locator | undefined
  for (let i = 0; i < n && longue === undefined; i += 1) {
    if (((await lignes.nth(i).locator('.ligne-note').textContent()) ?? '').length > 150) longue = lignes.nth(i)
  }
  if (longue === undefined) throw new Error('aucune raison longue dans cette liste')
  await expect.poll(() => lire(longue)).toEqual({ lignes: 2, coupee: true })
  const entiere = ((await longue.locator('.ligne-note').textContent()) ?? '').replace(/\s+/g, ' ').trim()
  await expect(longue).toHaveAccessibleName(new RegExp(entiere.slice(-40).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
  await page.emulateMedia({ media: 'print' })
  await expect.poll(async () => (await lire(longue)).coupee).toBe(false)
  await page.emulateMedia({ media: 'screen', reducedMotion: 'reduce' })
  await expect.poll(async () => (await lire(longue)).coupee).toBe(true)
  await longue.click()
  await expect(longue).toHaveAttribute('aria-expanded', 'true')
  await expect.poll(() => lire(longue)).toMatchObject({ coupee: false })
  expect((await lire(longue)).lignes).toBeGreaterThan(2)
})

test('S798 (#622) : à 320 px et 200 % de texte, la raison dit plus qu’un mot, sans déborder', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
  const note = page.locator('button.ligne.cat-0 .ligne-note').first()
  await expect.poll(() => lire(page.locator('button.ligne.cat-0').first())).toMatchObject({ lignes: 2 })
  expect(await note.evaluate((e) => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().right <= 320)).toBe(true)
})

test.describe('un filtre touché amène la première ligne à l’écran', () => {
  test.beforeEach(async ({ page }) => {
    await ouvrirFiltres(page)
    // Sans cela, le test ne prouverait rien : la liste est sous l'écran.
    const haut = await page.locator('button.ligne').first().evaluate((e) => e.getBoundingClientRect().top)
    expect(haut).toBeGreaterThan(page.viewportSize()?.height ?? 0)
  })

  test('CA4 : une case touchée, un raccourci, une liste déroulante', async ({ page }) => {
    const premiere = page.locator('button.ligne').first()
    const gestes: [string, () => Promise<unknown>][] = [
      ['case', () => page.getByTestId('categorie-0').tap()],
      ['raccourci', () => page.getByTestId('raccourci-acheter').tap()],
      // Touchée d'abord, comme le fait une personne : sans cela le champ n'a
      // pas le focus, et le test passait par un chemin que nul n'emprunte
      // (revue adverse S486).
      [
        'liste déroulante',
        async () => {
          await page.getByTestId('type').tap()
          await page.getByTestId('type').selectOption({ index: 1 })
        },
      ],
    ]
    for (const [nom, geste] of gestes) {
      await page.evaluate(() => {
        window.scrollTo(0, 0)
      })
      await expect.poll(() => peint(premiere), nom).toBe(false)
      await geste()
      await expect.poll(() => peint(premiere), nom).toBe(true)
      // Peinte en entier au-dessus de la barre du compte, qui colle en bas.
      const dessous = await page.evaluate(() => {
        const l = document.querySelector('button.ligne')?.getBoundingClientRect()
        const b = document.querySelector('.barre-compte')?.getBoundingClientRect()
        return l !== undefined && b !== undefined && l.bottom <= b.top + 1 && l.top >= 0
      })
      expect(dessous, nom).toBe(true)
    }
    // Le focus n'a pas été porté sur la liste.
    expect(await page.evaluate(() => document.activeElement?.closest('[data-testid="liste"]') === null)).toBe(true)
  })

  test('CA5 : au clavier, à la recherche et au rayon, rien ne défile', async ({ page }) => {
    // Pas le défilement au pixel : une aide qui paraît décale la page de quelques
    // pixels, et WebKit ne l'ancre pas (CI du 26/12). Ce qui compte : la liste
    // n'est pas venue à l'écran, et le contrôle qui a le focus y est resté.
    const premiere = page.locator('button.ligne .ligne-nom').first()
    const caseA = page.getByTestId('categorie-0')
    await caseA.scrollIntoViewIfNeeded()
    await caseA.focus()
    // Une touche d'abord : le navigateur sait que le clavier conduit.
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    await expect(caseA).toBeFocused()
    const cochee = await caseA.isChecked()
    await page.keyboard.press('Space')
    await expect(caseA).toBeChecked({ checked: !cochee })
    // Attente fixe : on prouve une absence (aucun défilement), rien à guetter ; le défilement fautif suivrait le rendu.
    await page.waitForTimeout(300)
    expect(await peint(premiere)).toBe(false)
    await expect.poll(() => peint(caseA)).toBe(true)

    // Une liste déroulante et un raccourci, au clavier aussi.
    const type = page.getByTestId('type')
    await type.focus()
    await page.keyboard.press('ArrowDown')
    await expect(type).not.toHaveValue('')
    // Attente fixe : on prouve une absence (aucun défilement), rien à guetter ; le défilement fautif suivrait le rendu.
    await page.waitForTimeout(300)
    expect(await peint(premiere)).toBe(false)
    const racc = page.getByTestId('raccourci-acheter')
    await racc.focus()
    await page.keyboard.press('Enter')
    await expect(racc).toHaveAttribute('aria-pressed', 'true')
    // Attente fixe : on prouve une absence (aucun défilement), rien à guetter ; le défilement fautif suivrait le rendu.
    await page.waitForTimeout(300)
    expect(await peint(premiere)).toBe(false)

    await page.getByTestId('recherche').fill('bra')
    // Attente fixe : on prouve une absence (aucun défilement), rien à guetter ; le défilement fautif suivrait le rendu.
    await page.waitForTimeout(300)
    // La recherche vidée, la réglette revient (S671).
    await page.getByTestId('recherche').fill('')
    await page.getByTestId('rayon').fill('80')
    // Attente fixe : on prouve une absence (aucun défilement), rien à guetter ; le défilement fautif suivrait le rendu.
    await page.waitForTimeout(300)
    expect(await peint(premiere)).toBe(false)
    expect(await peint(page.locator('button.ligne').first())).toBe(false)
  })
})

test('CA7 : un filtre touché qui laisse la liste telle quelle ne fait rien défiler', async ({ page }) => {
  await ouvrirFiltres(page)
  const noms = () => page.locator('button.ligne').evaluateAll((l) => l.map((x) => x.getAttribute('data-nom')).join('|'))
  const avant = await noms()
  // Autour de Brignais, aucune fiche « sur place seulement » : la case ne change rien à la liste.
  const caseSansEffet = page.getByTestId('categorie-4')
  await caseSansEffet.scrollIntoViewIfNeeded()
  // Où est la case à l'écran, pas le défilement en pixels : le résumé des
  // filtres, plus haut que l'écran depuis que « Quand ? » précède les cases
  // (S487), prend une ligne (« 1 filtre actif »), et le navigateur ancre la
  // page pour que la case reste sous le doigt. Un défilement vers la liste
  // la déplacerait de centaines de pixels.
  const haut = () => caseSansEffet.evaluate((c) => Math.round(c.getBoundingClientRect().top))
  const defile = await haut()
  await caseSansEffet.tap()
  await expect(caseSansEffet).not.toBeChecked()
  // Attente fixe : on prouve une absence (aucun défilement), rien à guetter ; le défilement fautif suivrait le rendu.
  await page.waitForTimeout(300)
  // Sans cela, le test ne prouverait rien : la liste est bien la même.
  expect(await noms()).toBe(avant)
  expect(await haut()).toBe(defile)
})

test('CA6 : la liste déjà à l’écran ne bouge pas', async ({ page }) => {
  // Un écran assez haut pour montrer ensemble un filtre et la première ligne :
  // sur celui de l'iPhone du projet WebKit, aucun ne tenait (CI du 26/12).
  await page.setViewportSize({ width: page.viewportSize()?.width ?? 412, height: 1100 })
  await ouvrirFiltres(page)
  const premiere = page.locator('button.ligne').first()
  // La première ligne juste au-dessus de la barre du compte : le bas des filtres est encore à l'écran.
  await page.evaluate(() => {
    const l = document.querySelector('button.ligne')?.getBoundingClientRect()
    const b = document.querySelector('.barre-compte')?.getBoundingClientRect()
    if (l !== undefined && b !== undefined) window.scrollBy(0, l.bottom - b.top + 8)
  })
  await expect.poll(() => peint(premiere)).toBe(true)
  // Un filtre encore peint, qui change la liste.
  let filtre: Locator | undefined
  // Pas un choix de « Quand ? » : il ajoute un titre de groupe au-dessus de la
  // première ligne, qui passerait sous la barre ; la liste ne serait plus
  // « déjà à l'écran », et l'amener serait le comportement voulu (S487).
  for (const id of ['case-osm', 'categorie-0', 'categorie-3', 'categorie-2']) {
    if (filtre === undefined && (await peint(page.getByTestId(id)))) filtre = page.getByTestId(id)
  }
  if (filtre === undefined) throw new Error('aucun filtre à l’écran avec la première ligne')
  const compte = await page.getByTestId('compte').textContent()
  await filtre.tap()
  await expect(page.getByTestId('compte')).not.toHaveText(compte ?? '')
  // Attente fixe : on prouve une absence (aucun défilement), rien à guetter ; le défilement fautif suivrait le rendu.
  await page.waitForTimeout(300)
  // Pas le défilement en pixels : une aide qui paraît sous la case décale la
  // page, et le navigateur l'ancre. Ce qui compte : le filtre touché est
  // resté sous le doigt, et la liste se lit toujours.
  expect(await peint(filtre)).toBe(true)
  expect(await peint(page.locator('button.ligne .ligne-nom').first())).toBe(true)
})
