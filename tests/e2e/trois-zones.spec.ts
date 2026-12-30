import { type Page } from '@playwright/test'
import { expect, test } from './position'
import { attendreSuite, sansTuiles, versLaCarte } from './reseau'

/** S565 (#346) : sur ordinateur, filtres, liste et carte côte à côte. */
test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false })

test.beforeEach(async ({ page }) => {
  await sansTuiles(page)
  await page.goto('/')
  await attendreSuite(page)
  await expect(page.locator('button.ligne').nth(20)).toBeAttached()
  await expect(page.getByTestId('carte').or(page.getByTestId('carte-absente'))).toBeVisible()
  // Sans WebGL (Firefox en CI), la garde commune saute, avec sa raison (S627).
  if ((await page.getByTestId('carte-absente').count()) > 0) await versLaCarte(page)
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

/** Les noms de brasserie peints là où ils sont : ni cachés, ni sous le compte. */
const nomsPeints = (page: Page) =>
  page.locator('button.ligne .ligne-nom').evaluateAll(
    (noms) =>
      noms.filter((n) => {
        const r = n.getBoundingClientRect()
        if (r.bottom > window.innerHeight) return false
        const vu = document.elementFromPoint(r.left + 4, r.top + r.height / 2)
        return vu !== null && n.contains(vu)
      }).length,
  )

test('CA1 : à l’ouverture, trois brasseries au moins et la carte entière, avec sa légende', async ({ page }) => {
  const z = await zones(page)
  expect(z.trois).toBe(true)
  expect(z.deborde).toBe(false)
  expect(await nomsPeints(page)).toBeGreaterThanOrEqual(3)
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

/** Le début de la zone de la liste, et si `selecteur` est entier dans la fenêtre. */
const etatApres = (page: Page, selecteur: string) =>
  page.evaluate((sel) => {
    const r = document.querySelector(sel)?.getBoundingClientRect()
    return {
      debut: Math.round(document.querySelector('.contenu')?.getBoundingClientRect().top ?? -9999),
      visible: r !== undefined && r.top >= 0 && r.bottom <= window.innerHeight,
    }
  }, selecteur)

// Chacun de ces gestes laissait la page sur le carnet ou le pied (relecture
// de S565) : la réglette et la case sortaient de l'écran sous la main.
const GESTES: Record<string, { fait: (page: Page) => Promise<void>; controle: string }> = {
  'un raccourci, à la souris': {
    fait: (page) => page.getByRole('button', { name: 'Boire sur place', exact: true }).click(),
    controle: '.raccourci-categorie',
  },
  'un raccourci, au clavier': {
    fait: async (page) => {
      await page.getByRole('button', { name: 'Boire sur place', exact: true }).focus()
      await page.keyboard.press('Space')
    },
    controle: '.raccourci-categorie',
  },
  'la réglette, au clavier': {
    fait: async (page) => {
      await page.locator('.filtres input[type="range"]').focus()
      for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowLeft')
    },
    controle: '.filtres input[type="range"]',
  },
  'une recherche tapée': {
    fait: async (page) => {
      await page.getByTestId('recherche').focus()
      await page.keyboard.type('ninkasi b')
    },
    controle: '[data-testid="recherche"]',
  },
  'une liste qui se vide': {
    fait: async (page) => {
      await page.getByTestId('favoris-seulement').focus()
      await page.keyboard.press('Space')
    },
    controle: '[data-testid="favoris-seulement"]',
  },
}
for (const [nom, { fait, controle }] of Object.entries(GESTES)) {
  test(`CA3 : au milieu de la liste, ${nom} la ramène à son début, le réglage sous les yeux`, async ({ page }) => {
    await page.locator('button.ligne').nth(25).evaluate((e) => {
      e.scrollIntoView({ block: 'center' })
    })
    expect((await etatApres(page, controle)).debut).toBeLessThan(-1000)
    await fait(page)
    await expect.poll(async () => (await etatApres(page, controle)).debut).toBeGreaterThanOrEqual(0)
    expect((await etatApres(page, controle)).debut).toBeLessThan(200)
    expect((await etatApres(page, controle)).visible).toBe(true)
  })
}

test('CA3 : un geste dans la liste ne la ramène pas à son début', async ({ page }) => {
  await page.getByTestId('favoris-seulement').scrollIntoViewIfNeeded()
  // Une fiche qui s'ouvre glisse jusqu'à l'écran. Pendant ce glissement,
  // Playwright manque le bouton, remonte la page pour réessayer, et la place
  // lue avant ne vaut plus rien (WebKit, #595) : 0 au lieu de 262.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const noms = page.locator('button.ligne')
  // Deux favoris, eux seuls montrés, puis le second retiré depuis sa fiche.
  for (const i of [0, 1]) {
    await noms.nth(i).click()
    await page.getByTestId('bouton-favori').click()
    await noms.nth(i).click()
  }
  await page.getByTestId('favoris-seulement').check()
  await expect(noms).toHaveCount(2)
  await noms.nth(1).click()
  // Amené à 200 px du haut d'abord : le clic lui-même ne fait alors rien
  // défiler. Un survol ne suffisait pas : il ne défile que si le bouton est
  // hors de l'écran, ce qui dépend de la hauteur de la fiche (rouge en CI le 27/12).
  await page.getByTestId('bouton-favori').evaluate((e) => {
    window.scrollBy({ top: e.getBoundingClientRect().top - 200, behavior: 'instant' })
  })
  // La place au moment de l'appui, pas avant : c'est elle que le geste doit garder.
  await page.evaluate(() => {
    window.addEventListener('pointerdown', () => { document.body.dataset['appui'] = String(window.scrollY) }, { capture: true, once: true })
  })
  await page.getByTestId('bouton-favori').click()
  await expect(noms).toHaveCount(1)
  const avant = Number(await page.evaluate(() => document.body.dataset['appui']))
  // Assez bas pour qu'un retour au début (80 px) se voie.
  expect(avant).toBeGreaterThan(200)
  // Le navigateur garde sa place à quelques lignes près (ancrage) ; le début
  // de la liste, lui, serait à 80 px.
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(avant - 100)
})

/** Deux favoris, eux seuls montrés ; la fiche du `rang`-ième ouverte, son bouton « Favori » à 200 px du haut. */
async function favorisSeulsMontres(page: Page, rang: number) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const noms = page.locator('button.ligne')
  for (const i of [0, 1]) {
    await noms.nth(i).click()
    await page.getByTestId('bouton-favori').click()
    await noms.nth(i).click()
  }
  await page.getByTestId('favoris-seulement').check()
  await expect(noms).toHaveCount(2)
  await noms.nth(rang).click()
  await page.getByTestId('bouton-favori').evaluate((e) => {
    window.scrollBy({ top: e.getBoundingClientRect().top - 200, behavior: 'instant' })
    window.addEventListener('pointerdown', () => { document.body.dataset['appui'] = String(window.scrollY) }, { capture: true, once: true })
  })
}
/** Le compte a le focus, et il est peint. */
const compteSousLesYeux = (page: Page) =>
  page.getByTestId('compte').evaluate((c) => {
    const r = c.getBoundingClientRect()
    return document.activeElement === c && r.top >= 0 && r.bottom <= window.innerHeight && c.contains(document.elementFromPoint(r.left + 20, r.top + r.height / 2))
  })

for (const rang of [0, 1]) {
  test(`S806 (CA1) : le favori n° ${String(rang + 1)} retiré depuis sa fiche, la page ne saute pas`, async ({ page }) => {
    await favorisSeulsMontres(page, rang)
    await page.getByTestId('bouton-favori').click()
    await expect(page.locator('button.ligne')).toHaveCount(1)
    await expect.poll(() => compteSousLesYeux(page)).toBe(true)
    // Le défilement voulu ou non se joue à l'image suivante.
    await page.waitForTimeout(300)
    const [avant, apres] = await page.evaluate(() => [Number(document.body.dataset['appui']), Math.round(window.scrollY)] as const)
    expect(avant).toBeGreaterThan(50)
    expect(Math.abs(apres - avant)).toBeLessThanOrEqual(1)
  })
}

test('S806 (CA2) : le dernier favori retiré, le compte remonte en tête et se lit', async ({ page }) => {
  await favorisSeulsMontres(page, 1)
  await page.getByTestId('bouton-favori').click()
  await page.locator('button.ligne').click()
  // Assez bas pour que la tête de la liste soit hors de l'écran.
  await page.getByTestId('bouton-favori').evaluate((e) => {
    window.scrollBy({ top: e.getBoundingClientRect().top - 20, behavior: 'instant' })
  })
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(150)
  await page.getByTestId('bouton-favori').click()
  await expect(page.locator('button.ligne')).toHaveCount(0)
  await expect.poll(() => compteSousLesYeux(page)).toBe(true)
})

test('CA7 : le compte ne passe ni sur la carte ni sur le carnet ; la molette, au bout des filtres, fait défiler la page', async ({ page }) => {
  const [compte, liste] = await Promise.all([page.locator('.barre-compte').boundingBox(), page.locator('.liste-conteneur').boundingBox()])
  if (compte === null || liste === null) throw new Error('compte ou liste absent')
  expect(compte.x + compte.width).toBeLessThanOrEqual(liste.x + liste.width + 1)
  const boite = await page.locator('.filtres').boundingBox()
  if (boite === null) throw new Error('filtres absents')
  await page.mouse.move(boite.x + 100, boite.y + 300)
  await page.locator('.filtres').evaluate((e) => {
    e.scrollTop = e.scrollHeight
  })
  await page.mouse.wheel(0, 300)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100)
  await page.locator('.carnet').evaluate((e) => {
    e.scrollIntoView({ block: 'start' })
  })
  const chevauche = await page.evaluate(() => {
    const c = document.querySelector('.barre-compte')?.getBoundingClientRect()
    const k = document.querySelector('.carnet')?.getBoundingClientRect()
    return c === undefined || k === undefined ? 'absent' : c.bottom > k.top + 1 && c.top < k.bottom - 1
  })
  expect(chevauche).toBe(false)
})

test('liste vide : la phrase qui le dit est en tête, à côté de la carte', async ({ page }) => {
  await page.getByTestId('recherche').fill('zzzz')
  await expect(page.locator('button.ligne')).toHaveCount(0)
  const [compte, carte] = await Promise.all([page.getByTestId('compte').boundingBox(), page.getByTestId('carte').boundingBox()])
  if (compte === null || carte === null) throw new Error('compte ou carte absent')
  expect(Math.abs(compte.y - carte.y)).toBeLessThan(20)
})

test('CA8 : imprimés, les filtres sont entiers', async ({ page }) => {
  await page.emulateMedia({ media: 'print' })
  const f = await page.locator('.filtres').evaluate((e) => ({ coupe: e.scrollHeight - e.clientHeight, position: getComputedStyle(e).position }))
  expect(f.position).toBe('static')
  expect(f.coupe).toBeLessThanOrEqual(1)
})

/** Le seuil de S741 (#536) : des largeurs qui gardaient la disposition d'avant. */
for (const [largeur, texte] of [
  [900, '100%'],
  // 1280 px moins la barre de défilement de Windows, que ce Chromium n'a pas.
  [1263, '150%'],
] as const) {
  test(`S741 (CA1) : à ${String(largeur)} px et ${texte} de texte, trois zones, des brasseries et la carte à l’ouverture`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 800 })
    await page.evaluate((t) => {
      document.documentElement.style.fontSize = t
    }, texte)
    await expect.poll(async () => (await zones(page)).trois).toBe(true)
    expect((await zones(page)).deborde).toBe(false)
    await expect.poll(() => nomsPeints(page)).toBeGreaterThanOrEqual(3)
    const legende = await page.locator('.legende-carte').boundingBox()
    if (legende === null) throw new Error('légende absente')
    expect(legende.y + legende.height).toBeLessThanOrEqual(800)
  })
}

test('S741 (CA2) : à 900 px, une fiche ouverte et dépliée tient dans la colonne de la liste', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 800 })
  await expect.poll(async () => (await zones(page)).trois).toBe(true)
  await page.locator('button.ligne').first().click()
  await expect(page.getByTestId('fiche-y-aller')).toBeVisible()
  for (const repli of await page.locator('[data-testid="liste"] details:not([open]) > summary').all()) await repli.click()
  const dehors = await page.locator('.liste-conteneur').evaluate((zone) => {
    const r = zone.getBoundingClientRect()
    return [...zone.querySelectorAll('li *')]
      .filter((e) => {
        const b = e.getBoundingClientRect()
        // Ce que la ligne coupe d'une ellipse n'est pas peint dehors.
        return b.width > 1 && (b.left < r.left - 1 || b.right > r.right + 1) && e.closest('.ligne-note, .lecteur-seul') === null
      })
      .map((e) => `${e.tagName}.${e.className}`)
  })
  expect(dehors).toEqual([])
  expect((await zones(page)).deborde).toBe(false)
})

test('CA4 : à 900 px et 125 % de texte, et à 200 %, la disposition d’avant, sans débordement', async ({ page }) => {
  for (const [largeur, texte] of [
    [900, '125%'],
    [1280, '200%'],
  ] as const) {
    await page.setViewportSize({ width: largeur, height: 800 })
    await page.evaluate((t) => {
      document.documentElement.style.fontSize = t
    }, texte)
    await expect.poll(async () => (await zones(page)).trois).toBe(false)
    expect((await zones(page)).deborde).toBe(false)
  }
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

for (const largeur of [1000, 1280]) {
  test(`S671 (CA1) : après deux favoris, aucun bouton du carnet ne reste sous l’annonce, à ${String(largeur)} px`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 800 })
    for (const i of [0, 1]) {
      await page.locator('button.ligne').nth(i).click()
      await page.getByTestId('bouton-favori').click()
    }
    await expect(page.getByTestId('annonce')).toBeVisible()
    const boutons = page.locator('.carnet-conteneur button:visible, .carnet-conteneur a:visible, .carnet-conteneur summary:visible')
    expect(await boutons.count()).toBeGreaterThan(5)
    // Comme qui défile jusqu'à la fin : une position au moins où il est peint.
    const couverts = await boutons.evaluateAll((els) =>
      els
        .filter((e) => {
          for (let part = 0.1; part < 1; part += 0.1) {
            const r = e.getBoundingClientRect()
            window.scrollBy({ top: r.top - window.innerHeight * part, behavior: 'instant' })
            const vu = e.getBoundingClientRect()
            const peint = document.elementFromPoint(vu.left + vu.width / 2, vu.bottom - 4)
            if (peint !== null && e.contains(peint)) return false
          }
          return true
        })
        .map((e) => e.textContent),
    )
    expect(couverts).toEqual([])
  })
}

test('S725 (CA1) : sur une fenêtre basse, les communes proposées tiennent dans le panneau des filtres, sous leur champ', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 560 })
  await page.getByTestId('changer-depart').click()
  const champ = page.getByTestId('recherche')
  // Un début de nom : rien n'est présélectionné, donc rien ne défilait.
  await champ.pressSequentially('vil')
  await expect(page.getByRole('option').nth(7)).toBeAttached()
  await expect
    .poll(() =>
      page.evaluate(() => {
        const p = document.querySelector('.filtres')?.getBoundingClientRect()
        const l = document.querySelector('.ou-quoi-liste')?.getBoundingClientRect()
        const c = document.querySelector('[data-testid="recherche"]')
        if (p === undefined || l === undefined || c === null) return 'absent'
        const r = c.getBoundingClientRect()
        return {
          listeDedans: l.bottom <= Math.min(p.bottom, window.innerHeight) + 1,
          champPeint: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === c,
        }
      }),
    )
    .toEqual({ listeDedans: true, champPeint: true })
  // La dernière commune s'atteint au clavier, peinte.
  await champ.press('ArrowUp')
  await expect
    .poll(() =>
      page.getByRole('option').nth(7).evaluate((e) => {
        const r = e.getBoundingClientRect()
        return e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
      }),
    )
    .toBe(true)
  // La liste qui défile n'est pas un arrêt de tabulation (revue adverse S725).
  await champ.press('Tab')
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe('UL')
})

test('S725 (CA2) : l’en-tête passé, filtres et carte vont jusqu’au bas de la fenêtre ; en haut, ils y finissent aussi', async ({ page }) => {
  const vides = () =>
    page.evaluate(() =>
      ['.filtres', '.carte-cadre'].map((s) => Math.round(window.innerHeight - (document.querySelector(s)?.getBoundingClientRect().bottom ?? -9999))),
    )
  await page.locator('button.ligne').nth(15).evaluate((e) => {
    e.scrollIntoView({ block: 'center' })
  })
  // La marge du bas vaut celle du haut (`--espace-7`, 16 px).
  await expect.poll(vides).toEqual([16, 16])
  await page.evaluate(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  })
  await expect.poll(async () => (await vides()).every((v) => v >= 0)).toBe(true)
})

test.describe('sur un ordinateur', () => {
  test.use({ userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36' })

  test('S725 (CA3) : « Y aller » ne propose pas l’application d’Android', async ({ page }) => {
    await page.locator('button.ligne').first().click()
    const liens = page.getByTestId('fiche-y-aller').locator('.fiche-liens a')
    await expect(liens.first()).toContainText('Google Maps')
    await expect(liens.filter({ hasText: 'Plans (Apple)' })).toHaveCount(1)
    await expect(liens.filter({ hasText: 'Autre application' })).toHaveCount(0)
  })
})
